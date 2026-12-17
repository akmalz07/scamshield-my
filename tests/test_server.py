"""Server integration & DOM wiring tests for ScamShield MY."""

from __future__ import annotations

import json
from pathlib import Path
import re
import threading
import unittest
import urllib.request
from http.server import ThreadingHTTPServer

from app import ScamShieldHandler

WEB_DIR = Path(__file__).resolve().parents[1] / "web"


class TestScamShieldServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), ScamShieldHandler)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def _get(self, path: str) -> tuple[int, str, bytes]:
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}")
        with self.opener.open(req, timeout=5) as resp:
            return resp.status, resp.headers.get("Content-Type", ""), resp.read()

    def _post(self, path: str, payload: dict) -> tuple[int, dict]:
        raw = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=raw,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.opener.open(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def test_static_assets_and_js_mime(self) -> None:
        for path, mime_part in [
            ("/", "text/html"),
            ("/styles.css", "text/css"),
            ("/js/main.js", "javascript"),
            ("/js/dataset.js", "javascript"),
            ("/js/radar-ui.js", "javascript"),
            ("/js/benford-roc-ui.js", "javascript"),
            ("/js/agent-ui.js", "javascript"),
            ("/js/sql-ui.js", "javascript"),
        ]:
            status, ctype, body = self._get(path)
            self.assertEqual(status, 200, msg=f"Failed GET {path}")
            self.assertIn(mime_part, ctype.lower(), msg=f"Bad MIME for {path}: {ctype}")
            self.assertGreater(len(body), 50)

    def test_all_dom_ids_exist_in_index_html(self) -> None:
        html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
        html_ids = set(re.findall(r'id="([^"]+)"', html))
        for js_file in (WEB_DIR / "js").glob("*.js"):
            src = js_file.read_text(encoding="utf-8")
            for ref_id in re.findall(r'getElementById\("([^"]+)"\)', src):
                self.assertIn(ref_id, html_ids, msg=f"Missing id='{ref_id}' referenced in {js_file.name}")

    def test_api_endpoints(self) -> None:
        status, _, body = self._get("/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body.decode())["status"], "ok")

        status, _, ov = self._get("/api/overview")
        self.assertEqual(status, 200)
        ov_data = json.loads(ov.decode())
        self.assertEqual(len(ov_data["rows"]), 180)

        status, th = self._post("/api/threshold", {"threshold": 60, "fp_review_cost_rm": 450})
        self.assertEqual(status, 200)
        self.assertGreater(th["net_rm_saved"], 150000)

        status, sc = self._post("/api/score", {"amount_rm": 9900, "tx_velocity_1h": 6, "new_device": True})
        self.assertEqual(status, 200)
        self.assertGreaterEqual(sc["risk_score"], 75)

        status, ag = self._post("/api/agent", {"prompt": "Siasat MULE-8841"})
        self.assertEqual(status, 200)
        self.assertEqual(ag["intent"], "account_investigation")

        status, sql_res = self._post(
            "/api/sql",
            {"sql": "SELECT receiver_acct, COUNT(*) AS cnt FROM malaysia_fpx_transactions GROUP BY receiver_acct HAVING cnt >= 3;"},
        )
        self.assertEqual(status, 200)
        self.assertGreaterEqual(sql_res["row_count"], 5)


if __name__ == "__main__":
    unittest.main()

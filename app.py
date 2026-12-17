"""Zero-dependency HTTP, SQLite Fraud Analytics & Agentic AI API server for ScamShield MY.

Run:
    python app.py
Then open http://127.0.0.1:8087 in your browser.
"""

from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import urllib.parse

from scam_lab.analytics import (
    build_roc_pr_curves,
    compute_benford_analysis,
    detect_mule_network,
    evaluate_threshold,
    load_transactions,
    run_agent_investigator,
    run_sql_query,
    score_single_transaction,
)

WEB_DIR = Path(__file__).resolve().parent / "web"


class ScamShieldHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)

    def _send_json(self, payload: dict, status: int = 200) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json({"status": "ok", "engine": "sqlite-agentic-scamshield-my"})
            return
        if parsed.path == "/api/overview":
            rows = load_transactions()
            self._send_json({
                "rows": rows,
                "benford": compute_benford_analysis(rows),
                "curves": build_roc_pr_curves(rows),
                "mules": detect_mule_network(rows),
            })
            return
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(body.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json({"error": "Invalid JSON body"}, status=400)
            return

        try:
            if parsed.path == "/api/threshold":
                res = evaluate_threshold(
                    threshold=float(data.get("threshold", 55.0)),
                    fp_review_cost_rm=float(data.get("fp_review_cost_rm", 180.0)),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/score":
                res = score_single_transaction(
                    amount_rm=float(data.get("amount_rm", 9850.0)),
                    tx_velocity_1h=int(data.get("tx_velocity_1h", 5)),
                    new_device=bool(data.get("new_device", True)),
                    ip_geo_mismatch=bool(data.get("ip_geo_mismatch", True)),
                    receiver_fan_in=int(data.get("receiver_fan_in", 6)),
                    hour_of_day=int(data.get("hour_of_day", 2)),
                    account_age_days=int(data.get("account_age_days", 14)),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/agent":
                res = run_agent_investigator(str(data.get("prompt", "")))
                self._send_json(res)
                return

            if parsed.path == "/api/sql":
                self._send_json(run_sql_query(str(data.get("sql", ""))))
                return

            self._send_json({"error": "Not found"}, status=404)
        except Exception as exc:
            self._send_json({"error": str(exc)}, status=400)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run ScamShield MY web server.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address")
    parser.add_argument("--port", type=int, default=8087, help="Port number")
    args = parser.parse_args()

    os.chdir(str(Path(__file__).resolve().parent))
    server = ThreadingHTTPServer((args.host, args.port), ScamShieldHandler)
    print(f"ScamShield MY running at http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down ScamShield MY.")
        server.server_close()


if __name__ == "__main__":
    main()

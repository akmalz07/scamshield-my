"""Unit tests for ScamShield MY dataset, Benford audit, ROC/PR ROI, SQL & Agentic Investigator."""

from __future__ import annotations

from pathlib import Path
import re
import unittest

from scam_lab.analytics import (
    build_roc_pr_curves,
    build_sqlite_db,
    compute_benford_analysis,
    detect_mule_network,
    evaluate_threshold,
    load_transactions,
    run_agent_investigator,
    run_sql_query,
    score_single_transaction,
)

SQL_FILE = Path(__file__).resolve().parents[1] / "sql" / "fraud_queries.sql"


class TestScamShieldLab(unittest.TestCase):
    def test_dataset_and_mule_rings(self) -> None:
        rows = load_transactions()
        self.assertEqual(len(rows), 180)
        frauds = [r for r in rows if r["is_fraud"] == 1]
        self.assertEqual(len(frauds), 34)
        net = detect_mule_network(rows)
        self.assertEqual(net["ring_count"], 5)
        self.assertGreater(net["total_ring_exposure_rm"], 250000.0)

    def test_benford_fraud_anomaly_exceeds_legit(self) -> None:
        ben = compute_benford_analysis()
        self.assertLess(ben["legit"]["mad"], 0.012)
        self.assertEqual(ben["legit"]["conformity"], "Close Conformity")
        self.assertGreater(ben["fraud"]["mad"], 0.05)
        self.assertGreater(ben["fraud"]["chi_square"], 50.0)

    def test_roc_auc_and_threshold_roi(self) -> None:
        curves = build_roc_pr_curves()
        self.assertGreater(curves["roc_auc"], 0.95)
        self.assertGreater(curves["pr_auc"], 0.90)
        ev = evaluate_threshold(curves["optimal_threshold"])
        self.assertGreater(ev["net_rm_saved"], 200000.0)
        self.assertGreater(ev["recall_pct"], 85.0)

    def test_all_six_sql_queries_in_sqlite(self) -> None:
        raw = SQL_FILE.read_text(encoding="utf-8")
        # Strip comment-only lines, split by semicolon
        cleaned_lines = [ln for ln in raw.splitlines() if not ln.strip().startswith("--")]
        stmts = [s.strip() for s in "\n".join(cleaned_lines).split(";") if s.strip()]
        self.assertEqual(len(stmts), 6)
        conn = build_sqlite_db()
        try:
            for idx, stmt in enumerate(stmts, 1):
                res = run_sql_query(stmt, conn=conn)
                self.assertGreater(res["row_count"], 0, msg=f"Q{idx} returned 0 rows")
        finally:
            conn.close()

    def test_agentic_investigator_tools_and_bilingual(self) -> None:
        r_mule = run_agent_investigator("Siasat MULE-6615")
        self.assertEqual(r_mule["intent"], "account_investigation")
        self.assertTrue(any(s.get("tool") == "trace_mule_ring" for s in r_mule["steps"]))
        self.assertIn("MULE-6615", r_mule["answer"])

        r_ben = run_agent_investigator("Audit Hukum Benford")
        self.assertEqual(r_ben["intent"], "benford_audit")
        self.assertTrue(any(s.get("tool") == "run_benford_audit" for s in r_ben["steps"]))

        r_roi = run_agent_investigator("Optimize threshold ROI")
        self.assertEqual(r_roi["intent"], "threshold_roi")
        self.assertTrue(any(s.get("tool") == "optimize_threshold_roi" for s in r_roi["steps"]))

        r_str = run_agent_investigator("Draft BNM STR report")
        self.assertEqual(r_str["intent"], "bnm_str")
        self.assertTrue(any(s.get("tool") == "generate_bnm_str_draft" for s in r_str["steps"]))

    def test_single_tx_scorer(self) -> None:
        high = score_single_transaction(9950.0, 7, True, True, 7, 2, 10)
        low = score_single_transaction(85.0, 1, False, False, 1, 14, 900)
        self.assertGreaterEqual(high["risk_score"], 80.0)
        self.assertLess(low["risk_score"], 25.0)


if __name__ == "__main__":
    unittest.main()

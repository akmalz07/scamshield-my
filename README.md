# ScamShield MY 🇲🇾 — DuitNow/FPX Fraud Radar, Mule Account Analytics & Agentic AI Investigator

An end-to-end **Banking & FinTech Fraud Analytics Case Study** tailored for the Malaysian financial ecosystem (**Maybank, CIMB, Public Bank, RHB, TNG eWallet, DuitNow & FPX**), combining forensic **Benford's Law** anomaly detection, **Mule Account Fan-In Network Graphs**, cost-sensitive **ROC / Precision-Recall ROI threshold tuning**, **SQLite SQL**, and an **Autonomous Tool-Calling Agentic AI Fraud Investigator** (English & Bahasa Melayu).

**Live Interactive Dashboard:** https://akmalz07.github.io/scamshield-my/

## Key Analytical Findings

1. **Mule Ring Fan-In Detection Beats Single-Transaction Rules**: Aggregating `COUNT(DISTINCT sender_acct) >= 3` exposes **5 active mule hubs funneling RM 285,140** across Macau impersonation, APK phishing takeover, mule layering, and job-task scams into accounts aged under 30 days.
2. **Benford's Law Proves AML Structuring (`MAD 0.1007` vs. `0.0020`)**: Legitimate Malaysian banking transactions conform closely to Benford's Law (`MAD = 0.0020`), while syndicate fraud displays a massive $\chi^2 = 98.27$ distortion driven by leading digits **4** & **9** (smurfing just under RM 5,000 and RM 10,000 reporting limits).
3. **Cost-Sensitive Thresholding (`ROC-AUC 0.9865`, `PR-AUC 0.9592`)**: Optimizing the alert cutoff against RM 450/alert analyst friction saves **RM 275,690+ net**, while the **Agentic AI Fraud Investigator** executes multi-step tool calls (`trace_mule_ring`, `check_aml_structuring`, `run_benford_audit`, `optimize_threshold_roi`, `generate_bnm_str_draft`) to simulate instant NSRC 997 freezes.

## Quickstart

```bash
# Run CLI analytics & Agentic Fraud Investigator demo
python -m scam_lab.cli

# Launch local dashboard + SQLite & Agentic API (http://127.0.0.1:8087)
python app.py

# Run full unit, SQL, Agentic & server integration tests
python -m unittest discover -s tests -v
```

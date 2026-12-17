"""ScamShield MY — Financial Fraud Analytics, Benford Audit, ROC/PR Tuning & Agentic Investigator."""

from __future__ import annotations

import csv
import math
from pathlib import Path
import re
import sqlite3
from typing import Dict, List, Optional

from .dataset_gen import compute_risk_score, generate_dataset

DATA_CSV = Path(__file__).resolve().parent.parent / "data" / "malaysia_fpx_transactions.csv"

BENFORD_EXPECTED = {d: math.log10(1.0 + 1.0 / d) for d in range(1, 10)}


def load_transactions(csv_path: Path = DATA_CSV) -> List[Dict[str, object]]:
    if not csv_path.exists():
        generate_dataset(csv_path)
    rows: List[Dict[str, object]] = []
    with open(csv_path, "r", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            rows.append(
                {
                    "tx_id": r["tx_id"],
                    "timestamp": r["timestamp"],
                    "hour_of_day": int(r["hour_of_day"]),
                    "sender_acct": r["sender_acct"],
                    "receiver_acct": r["receiver_acct"],
                    "bank": r["bank"],
                    "rail": r["rail"],
                    "city": r["city"],
                    "amount_rm": float(r["amount_rm"]),
                    "tx_velocity_1h": int(r["tx_velocity_1h"]),
                    "new_device": int(r["new_device"]),
                    "ip_geo_mismatch": int(r["ip_geo_mismatch"]),
                    "receiver_fan_in": int(r["receiver_fan_in"]),
                    "account_age_days": int(r["account_age_days"]),
                    "risk_score": float(r["risk_score"]),
                    "is_fraud": int(r["is_fraud"]),
                    "scam_type": r["scam_type"],
                }
            )
    return rows


def build_sqlite_db(rows: Optional[List[Dict[str, object]]] = None) -> sqlite3.Connection:
    data = rows if rows is not None else load_transactions()
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE malaysia_fpx_transactions (
            tx_id TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            hour_of_day INTEGER NOT NULL,
            sender_acct TEXT NOT NULL,
            receiver_acct TEXT NOT NULL,
            bank TEXT NOT NULL,
            rail TEXT NOT NULL,
            city TEXT NOT NULL,
            amount_rm REAL NOT NULL,
            tx_velocity_1h INTEGER NOT NULL,
            new_device INTEGER NOT NULL,
            ip_geo_mismatch INTEGER NOT NULL,
            receiver_fan_in INTEGER NOT NULL,
            account_age_days INTEGER NOT NULL,
            risk_score REAL NOT NULL,
            is_fraud INTEGER NOT NULL,
            scam_type TEXT NOT NULL
        )
        """
    )
    conn.executemany(
        """
        INSERT INTO malaysia_fpx_transactions VALUES (
            :tx_id, :timestamp, :hour_of_day, :sender_acct, :receiver_acct,
            :bank, :rail, :city, :amount_rm, :tx_velocity_1h, :new_device,
            :ip_geo_mismatch, :receiver_fan_in, :account_age_days,
            :risk_score, :is_fraud, :scam_type
        )
        """,
        data,
    )
    conn.commit()
    return conn


def run_sql_query(sql: str, conn: Optional[sqlite3.Connection] = None) -> Dict[str, object]:
    cleaned = sql.strip().rstrip(";")
    first = cleaned.split()[0].upper() if cleaned else ""
    if first not in ("SELECT", "WITH"):
        raise ValueError("Only read-only SELECT / WITH queries are permitted.")
    own = conn is None
    db = conn if conn is not None else build_sqlite_db()
    try:
        cur = db.execute(cleaned)
        cols = [d[0] for d in cur.description] if cur.description else []
        res = [dict(r) for r in cur.fetchall()]
        return {"columns": cols, "rows": res, "row_count": len(res)}
    finally:
        if own:
            db.close()


def _leading_digit(amount: float) -> int:
    s = f"{abs(amount):.2f}".lstrip("0").lstrip(".")
    for ch in s:
        if "1" <= ch <= "9":
            return int(ch)
    return 1


def compute_benford_analysis(rows: Optional[List[Dict[str, object]]] = None) -> Dict[str, object]:
    """Compare observed leading digits against Benford's Law across All, Legit & Fraud cohorts."""
    data = rows if rows is not None else load_transactions()

    def _stats(subset: List[Dict[str, object]]) -> Dict[str, object]:
        n = max(1, len(subset))
        counts = {d: 0 for d in range(1, 10)}
        for r in subset:
            counts[_leading_digit(float(r["amount_rm"]))] += 1
        chi_sq = 0.0
        mad = 0.0
        digits = []
        for d in range(1, 10):
            obs_p = counts[d] / n
            exp_p = BENFORD_EXPECTED[d]
            exp_c = exp_p * n
            chi_sq += ((counts[d] - exp_c) ** 2) / max(1e-9, exp_c)
            mad += abs(obs_p - exp_p)
            digits.append(
                {
                    "digit": d,
                    "count": counts[d],
                    "observed_pct": round(obs_p * 100.0, 2),
                    "expected_pct": round(exp_p * 100.0, 2),
                    "deviation_pp": round((obs_p - exp_p) * 100.0, 2),
                }
            )
        mad /= 9.0
        # Nigrini (2012) MAD conformance bands for first digits
        if mad < 0.012:
            conformity = "Close Conformity"
        elif mad < 0.015:
            conformity = "Acceptable Conformity"
        else:
            conformity = "Non-Conforming (Structuring Alert)"
        return {
            "n": len(subset),
            "chi_square": round(chi_sq, 2),
            "mad": round(mad, 4),
            "conformity": conformity,
            "digits": digits,
        }

    legit = [r for r in data if r["is_fraud"] == 0]
    fraud = [r for r in data if r["is_fraud"] == 1]
    return {
        "all": _stats(data),
        "legit": _stats(legit),
        "fraud": _stats(fraud),
    }


def evaluate_threshold(
    threshold: float = 55.0,
    fp_review_cost_rm: float = 450.0,
    rows: Optional[List[Dict[str, object]]] = None,
) -> Dict[str, object]:
    """Evaluate classification metrics and banking RM ROI at a given alert threshold."""
    data = rows if rows is not None else load_transactions()
    tp = fp = tn = fn = 0
    rm_prevented = 0.0
    rm_missed = 0.0
    rm_total_fraud = 0.0

    for r in data:
        is_f = int(r["is_fraud"]) == 1
        pred = float(r["risk_score"]) >= threshold
        amt = float(r["amount_rm"])
        if is_f:
            rm_total_fraud += amt
        if pred and is_f:
            tp += 1
            rm_prevented += amt
        elif pred and not is_f:
            fp += 1
        elif not pred and is_f:
            fn += 1
            rm_missed += amt
        else:
            tn += 1

    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    f1 = (2 * precision * recall) / max(1e-9, precision + recall)
    fpr = fp / max(1, fp + tn)
    fp_cost = fp * fp_review_cost_rm
    net_rm_saved = rm_prevented - fp_cost

    return {
        "threshold": round(threshold, 1),
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "precision_pct": round(precision * 100.0, 1),
        "recall_pct": round(recall * 100.0, 1),
        "f1_pct": round(f1 * 100.0, 1),
        "fpr_pct": round(fpr * 100.0, 1),
        "rm_total_fraud": round(rm_total_fraud, 2),
        "rm_prevented": round(rm_prevented, 2),
        "rm_missed": round(rm_missed, 2),
        "fp_friction_cost_rm": round(fp_cost, 2),
        "net_rm_saved": round(net_rm_saved, 2),
    }


def build_roc_pr_curves(rows: Optional[List[Dict[str, object]]] = None) -> Dict[str, object]:
    """Compute ROC-AUC, PR-AUC, curve points, and RM-optimal threshold."""
    data = rows if rows is not None else load_transactions()
    thresholds = list(range(100, -1, -2))
    roc_pts = []
    pr_pts = []
    best_eval = None

    for th in thresholds:
        ev = evaluate_threshold(th, rows=data)
        tpr = ev["recall_pct"] / 100.0
        fpr = ev["fpr_pct"] / 100.0
        prec = ev["precision_pct"] / 100.0 if (ev["tp"] + ev["fp"]) > 0 else 1.0
        roc_pts.append({"threshold": th, "fpr": round(fpr, 4), "tpr": round(tpr, 4)})
        pr_pts.append({"threshold": th, "recall": round(tpr, 4), "precision": round(prec, 4)})
        if best_eval is None or ev["net_rm_saved"] > best_eval["net_rm_saved"]:
            best_eval = ev

    # Trapezoidal ROC-AUC
    roc_sorted = sorted(roc_pts, key=lambda p: (p["fpr"], p["tpr"]))
    roc_auc = 0.0
    for i in range(1, len(roc_sorted)):
        dx = roc_sorted[i]["fpr"] - roc_sorted[i - 1]["fpr"]
        avg_y = 0.5 * (roc_sorted[i]["tpr"] + roc_sorted[i - 1]["tpr"])
        roc_auc += dx * avg_y

    # Trapezoidal PR-AUC
    pr_sorted = sorted(pr_pts, key=lambda p: p["recall"])
    pr_auc = 0.0
    for i in range(1, len(pr_sorted)):
        dx = pr_sorted[i]["recall"] - pr_sorted[i - 1]["recall"]
        avg_y = 0.5 * (pr_sorted[i]["precision"] + pr_sorted[i - 1]["precision"])
        pr_auc += dx * avg_y

    return {
        "roc_auc": round(roc_auc, 4),
        "pr_auc": round(pr_auc, 4),
        "optimal_threshold": best_eval["threshold"] if best_eval else 50.0,
        "optimal_net_rm_saved": best_eval["net_rm_saved"] if best_eval else 0.0,
        "roc_points": roc_pts,
        "pr_points": pr_pts,
    }


def detect_mule_network(rows: Optional[List[Dict[str, object]]] = None) -> Dict[str, object]:
    """Identify suspected mule account rings via fan-in aggregation."""
    data = rows if rows is not None else load_transactions()
    by_recv: Dict[str, List[Dict[str, object]]] = {}
    for r in data:
        by_recv.setdefault(str(r["receiver_acct"]), []).append(r)

    rings = []
    for acct, txs in by_recv.items():
        senders = sorted({str(t["sender_acct"]) for t in txs})
        if len(senders) < 3 and not acct.startswith("MULE-"):
            continue
        total_rm = sum(float(t["amount_rm"]) for t in txs)
        avg_risk = sum(float(t["risk_score"]) for t in txs) / len(txs)
        fraud_n = sum(int(t["is_fraud"]) for t in txs)
        if avg_risk < 45 and fraud_n == 0:
            continue
        rings.append(
            {
                "mule_account": acct,
                "bank": txs[0]["bank"],
                "rail": txs[0]["rail"],
                "city": txs[0]["city"],
                "scam_type": txs[0]["scam_type"],
                "unique_senders": len(senders),
                "senders": senders,
                "tx_count": len(txs),
                "total_rm": round(total_rm, 2),
                "avg_risk_score": round(avg_risk, 1),
                "acct_age_days": min(int(t["account_age_days"]) for t in txs),
            }
        )
    rings.sort(key=lambda x: x["total_rm"], reverse=True)
    return {
        "ring_count": len(rings),
        "total_ring_exposure_rm": round(sum(r["total_rm"] for r in rings), 2),
        "rings": rings,
    }


def score_single_transaction(
    amount_rm: float,
    tx_velocity_1h: int,
    new_device: bool,
    ip_geo_mismatch: bool,
    receiver_fan_in: int,
    hour_of_day: int,
    account_age_days: int,
) -> Dict[str, object]:
    """Score a live hypothetical DuitNow/FPX transaction with explainable feature drivers."""
    nd = 1 if new_device else 0
    ip = 1 if ip_geo_mismatch else 0
    score = compute_risk_score(amount_rm, tx_velocity_1h, nd, ip, receiver_fan_in, hour_of_day, account_age_days)

    drivers = [
        {"feature": "Mule Fan-In Network", "points": 30 if receiver_fan_in >= 6 else (22 if receiver_fan_in >= 4 else (13 if receiver_fan_in >= 3 else (4 if receiver_fan_in == 2 else 0)))},
        {"feature": "1-Hour Velocity Burst", "points": round(min(22.0, max(0, tx_velocity_1h - 1) * 4.5), 1)},
        {"feature": "New / Unrecognized Device", "points": 16 if nd else 0},
        {"feature": "VPN / Foreign IP Mismatch", "points": 14 if ip else 0},
        {"feature": "Threshold Structuring (RM5k/10k)", "points": 14 if (9400 <= amount_rm <= 9999 or 4750 <= amount_rm <= 4999) else (8 if amount_rm >= 8000 else (4 if amount_rm >= 3500 else 0))},
        {"feature": "Odd-Hour Window (12am–4am)", "points": 8 if 0 <= hour_of_day <= 4 else 0},
        {"feature": "Fresh Beneficiary Account", "points": 11 if account_age_days <= 30 else (5 if account_age_days <= 90 else 0)},
    ]

    decision = "AUTO-BLOCK & NSRC 997 ESCALATION" if score >= 75 else ("STEP-UP BIOMETRIC / CALL-BACK" if score >= 50 else "APPROVE (LOW RISK)")
    return {"risk_score": score, "decision": decision, "drivers": drivers}


def run_agent_investigator(prompt: str, rows: Optional[List[Dict[str, object]]] = None) -> Dict[str, object]:
    """Autonomous multi-tool Fraud Investigator Agent (supports EN & Bahasa Melayu)."""
    data = rows if rows is not None else load_transactions()
    q = prompt.strip()
    ql = q.lower()
    is_bm = any(w in ql for w in ["siasat", "akaun", "keldai", "sekat", "beku", "laporan", "berapa", "mana", "scam", "rugi", "ambang", "hukum"])

    steps: List[Dict[str, object]] = []
    actions: List[Dict[str, str]] = []

    # Detect specific account lookup (e.g., MULE-8841 or TXN-1150)
    mule_match = re.search(r"MULE-\d{4}", q, re.IGNORECASE)
    txn_match = re.search(r"TXN-\d{4}", q, re.IGNORECASE)

    if mule_match:
        acct = mule_match.group(0).upper()
        net = detect_mule_network(data)
        ring = next((r for r in net["rings"] if r["mule_account"] == acct), None)
        steps.append({"phase": "PLAN", "detail": f"Target account {acct} detected. Running mule ring graph trace & AML structuring check."})
        steps.append({"phase": "TOOL", "tool": "trace_mule_ring", "args": {"account": acct}, "observation": ring or "Account not found"})
        if ring:
            txs = [r for r in data if r["receiver_acct"] == acct]
            struct_n = sum(1 for t in txs if (9400 <= float(t["amount_rm"]) <= 9999 or 4750 <= float(t["amount_rm"]) <= 4999))
            steps.append({
                "phase": "TOOL",
                "tool": "check_aml_structuring",
                "args": {"account": acct},
                "observation": f"{struct_n}/{len(txs)} transactions structured just below RM 5k/10k thresholds.",
            })
            actions = [
                {"type": "freeze", "target": acct, "label": f"Simulate Freeze {acct}"},
                {"type": "str", "target": acct, "label": f"Draft BNM STR ({acct})"},
            ]
            answer = (
                f"**Hasil Siasatan Akaun `{acct}` ({ring['bank']}, {ring['city']}):**\n"
                f"- **Tipologi:** {ring['scam_type']} | **Purata Skor Risiko:** {ring['avg_risk_score']}/100\n"
                f"- **Rangkaian Mangsa:** {ring['unique_senders']} pengirim unik menyalurkan **RM {ring['total_rm']:,.2f}** ke dalam akaun berusia hanya **{ring['acct_age_days']} hari**.\n"
                f"- **Corak AML:** {struct_n} daripada {len(txs)} transaksi disusun tepat di bawah had RM 5,000 / RM 10,000 (*smurfing*).\n"
                f"- **Tindakan Disyorkan:** Bekukan `{acct}` serta-merta, sekat keluar DuitNow, dan failkan Laporan Transaksi Mencurigakan (**BNM STR**) + rujuk **NSRC 997**."
                if is_bm
                else
                f"**Investigation Dossier for `{acct}` ({ring['bank']}, {ring['city']}):**\n"
                f"- **Typology:** {ring['scam_type']} | **Avg Risk Score:** {ring['avg_risk_score']}/100\n"
                f"- **Victim Fan-In:** {ring['unique_senders']} distinct senders funneled **RM {ring['total_rm']:,.2f}** into a **{ring['acct_age_days']}-day-old** account.\n"
                f"- **AML Structuring:** {struct_n}/{len(txs)} transfers clustered just below RM 5k/10k reporting limits.\n"
                f"- **Recommended Action:** Immediately freeze `{acct}`, place outbound DuitNow hold, escalate to **NSRC 997**, and file a **BNM FIED STR**."
            )
            return {"intent": "account_investigation", "steps": steps, "answer": answer, "actions": actions}

    if txn_match:
        tid = txn_match.group(0).upper()
        tx = next((r for r in data if r["tx_id"] == tid), None)
        steps.append({"phase": "PLAN", "detail": f"Inspecting single transaction {tid} and explaining risk score features."})
        steps.append({"phase": "TOOL", "tool": "fetch_transaction", "args": {"tx_id": tid}, "observation": tx or "Not found"})
        if tx:
            sc = score_single_transaction(
                float(tx["amount_rm"]), int(tx["tx_velocity_1h"]), bool(tx["new_device"]),
                bool(tx["ip_geo_mismatch"]), int(tx["receiver_fan_in"]), int(tx["hour_of_day"]), int(tx["account_age_days"]),
            )
            steps.append({"phase": "TOOL", "tool": "explain_risk_score", "args": {"tx_id": tid}, "observation": sc["decision"]})
            answer = (
                f"**Transaction `{tid}` ({tx['rail']} · {tx['bank']}):** Amount **RM {float(tx['amount_rm']):,.2f}** "
                f"from `{tx['sender_acct']}` → `{tx['receiver_acct']}`. Risk score **{tx['risk_score']}/100** → **{sc['decision']}**."
            )
            return {"intent": "tx_lookup", "steps": steps, "answer": answer, "actions": [{"type": "freeze", "target": str(tx["receiver_acct"]), "label": f"Freeze {tx['receiver_acct']}"}]}

    if any(k in ql for k in ["benford", "hukum", "digit", "structur", "smurf"]):
        ben = compute_benford_analysis(data)
        steps.append({"phase": "PLAN", "detail": "Running forensic Benford's Law first-digit Chi-Square & MAD audit across Legitimate vs. Fraud cohorts."})
        steps.append({
            "phase": "TOOL",
            "tool": "run_benford_audit",
            "args": {"cohorts": ["legit", "fraud"]},
            "observation": f"Legit MAD={ben['legit']['mad']} ({ben['legit']['conformity']}) vs Fraud MAD={ben['fraud']['mad']} (Chi2={ben['fraud']['chi_square']})",
        })
        d9 = next(d for d in ben["fraud"]["digits"] if d["digit"] == 9)
        d4 = next(d for d in ben["fraud"]["digits"] if d["digit"] == 4)
        answer = (
            f"**Audit Forensik Hukum Benford (Digit Pertama):**\n"
            f"- **Transaksi Sah ({ben['legit']['n']}):** MAD = `{ben['legit']['mad']}` (**{ben['legit']['conformity']}**), $\\chi^2 = {ben['legit']['chi_square']}$.\n"
            f"- **Transaksi Scam/Keldai ({ben['fraud']['n']}):** MAD = `{ben['fraud']['mad']}` (**{ben['fraud']['conformity']}**), $\\chi^2 = {ben['fraud']['chi_square']}$.\n"
            f"- **Punca Anomali:** Lonjakan ketara digit **`9`** (`{d9['observed_pct']}%` berbanding jangkaan Benford `{d9['expected_pct']}%`) dan digit **`4`** (`{d4['observed_pct']}%` vs `{d4['expected_pct']}%`) — bukti kukuh *structuring* di bawah RM 10,000 dan RM 5,000!"
            if is_bm
            else
            f"**Benford's Law Forensic Audit:**\n"
            f"- **Legitimate Cohort ({ben['legit']['n']} tx):** MAD = `{ben['legit']['mad']}` (**{ben['legit']['conformity']}**), Chi-Sq = `{ben['legit']['chi_square']}`.\n"
            f"- **Fraud Cohort ({ben['fraud']['n']} tx):** MAD = `{ben['fraud']['mad']}` (**{ben['fraud']['conformity']}**), Chi-Sq = `{ben['fraud']['chi_square']}`.\n"
            f"- **Key Forensic Signal:** Leading digit **`9`** spikes to `{d9['observed_pct']}%` (expected `{d9['expected_pct']}%`) and digit **`4`** spikes to `{d4['observed_pct']}%` (expected `{d4['expected_pct']}%`) — classic AML structuring right under RM 10k and RM 5k thresholds."
        )
        return {"intent": "benford_audit", "steps": steps, "answer": answer, "actions": []}

    if any(k in ql for k in ["threshold", "roc", "auc", "roi", "ambang", "optimum", "optimal", "precision", "recall", "saved", "jimat"]):
        curves = build_roc_pr_curves(data)
        opt_th = curves["optimal_threshold"]
        ev = evaluate_threshold(opt_th, rows=data)
        steps.append({"phase": "PLAN", "detail": "Evaluating ROC-AUC, PR-AUC and sweeping alert thresholds (0–100) to maximize Net RM Saved."})
        steps.append({
            "phase": "TOOL",
            "tool": "optimize_threshold_roi",
            "args": {"fp_review_cost_rm": 450},
            "observation": f"Optimal threshold={opt_th}, ROC-AUC={curves['roc_auc']}, Net Saved=RM {ev['net_rm_saved']:,.2f}",
        })
        actions = [{"type": "apply_threshold", "target": str(int(opt_th)), "label": f"Apply Optimal Threshold ({int(opt_th)})"}]
        answer = (
            f"**Pengoptimuman Ambang Amaran & ROI Bank:**\n"
            f"- **Prestasi Model:** ROC-AUC = **`{curves['roc_auc']}`** | PR-AUC = **`{curves['pr_auc']}`**.\n"
            f"- **Ambang Optimum:** Skor Risiko **≥ {int(opt_th)}** memaksimumkan penjimatan bersih bank.\n"
            f"- **Impak Kewangan:** Menyekat **RM {ev['rm_prevented']:,.2f}** daripada RM {ev['rm_total_fraud']:,.2f} jumlah scam (Recall `{ev['recall_pct']}%`, Precision `{ev['precision_pct']}%`), dengan kos semakan *false positive* hanya **RM {ev['fp_friction_cost_rm']:,.2f}** → **Penjimatan Bersih: RM {ev['net_rm_saved']:,.2f}**."
            if is_bm
            else
            f"**Threshold Tuning & Banking ROI Optimization:**\n"
            f"- **Model Discrimination:** ROC-AUC = **`{curves['roc_auc']}`** | PR-AUC = **`{curves['pr_auc']}`**.\n"
            f"- **RM-Optimal Operating Point:** Alert Threshold **≥ {int(opt_th)}**.\n"
            f"- **Financial Impact:** Blocks **RM {ev['rm_prevented']:,.2f}** of RM {ev['rm_total_fraud']:,.2f} fraud exposure (Recall `{ev['recall_pct']}%`, Precision `{ev['precision_pct']}%`) with only **RM {ev['fp_friction_cost_rm']:,.2f}** in analyst review friction → **Net Saved: RM {ev['net_rm_saved']:,.2f}**."
        )
        return {"intent": "threshold_roi", "steps": steps, "answer": answer, "actions": actions}

    if any(k in ql for k in ["str", "bnm", "report", "laporan", "nsrc", "draft", "freeze", "beku", "sekat"]):
        net = detect_mule_network(data)
        top = net["rings"][0]
        steps.append({"phase": "PLAN", "detail": "Identifying highest-exposure mule syndicate and assembling BNM FIED Suspicious Transaction Report (STR) draft."})
        steps.append({"phase": "TOOL", "tool": "detect_mule_network", "args": {"min_senders": 3}, "observation": f"Found {net['ring_count']} rings totaling RM {net['total_ring_exposure_rm']:,.2f}"})
        steps.append({"phase": "TOOL", "tool": "generate_bnm_str_draft", "args": {"primary_subject": top["mule_account"]}, "observation": f"Drafted STR-2026-MY-{top['mule_account'][-4:]}"})
        actions = [{"type": "freeze", "target": top["mule_account"], "label": f"Confirm Freeze on {top['mule_account']}"}]
        answer = (
            f"**Draf Laporan Transaksi Mencurigakan (BNM STR — `STR-2026-{top['mule_account'][-4:]}`):**\n"
            f"- **Subjek Utama:** `{top['mule_account']}` ({top['bank']}, {top['city']}) — Tipologi: **{top['scam_type']}**\n"
            f"- **Jumlah Pendedahan:** **RM {top['total_rm']:,.2f}** daripada **{top['unique_senders']} mangsa** (akaun berusia {top['acct_age_days']} hari).\n"
            f"- **Rangkaian Lain Berkaitan:** {net['ring_count'] - 1} lagi akaun keldai aktif dikesan (jumlah keseluruhan RM {net['total_ring_exposure_rm']:,.2f}).\n"
            f"- **Tindakan Pematuhan (BNM RMiT / AMLA):** Sekatan dana sementara 24 jam, notifikasi **NSRC (997)**, dan penghantaran STR ke **FIED Bank Negara Malaysia**."
            if is_bm
            else
            f"**Draft BNM FIED Suspicious Transaction Report (`STR-2026-{top['mule_account'][-4:]}`):**\n"
            f"- **Primary Subject:** `{top['mule_account']}` ({top['bank']}, {top['city']}) — Typology: **{top['scam_type']}**\n"
            f"- **Total Layered Exposure:** **RM {top['total_rm']:,.2f}** across **{top['unique_senders']} victim senders** (account age: {top['acct_age_days']} days).\n"
            f"- **Linked Syndicates:** {net['ring_count'] - 1} additional mule accounts active (total portfolio ring exposure RM {net['total_ring_exposure_rm']:,.2f}).\n"
            f"- **Compliance Workflow (AMLA / BNM RMiT):** Place immediate outbound DuitNow/FPX freeze, coordinate kill-switch hold via **NSRC 997**, and submit FIED STR."
        )
        return {"intent": "bnm_str", "steps": steps, "answer": answer, "actions": actions}

    # Default comprehensive triage: Mule rings + ROI + Benford overview
    net = detect_mule_network(data)
    curves = build_roc_pr_curves(data)
    top3 = net["rings"][:3]
    steps.append({"phase": "PLAN", "detail": "Executing full autonomous fraud triage across mule networks, payment rails & model ROI."})
    steps.append({"phase": "TOOL", "tool": "detect_mule_network", "args": {"min_senders": 3}, "observation": f"{net['ring_count']} rings detected (RM {net['total_ring_exposure_rm']:,.2f})"})
    steps.append({"phase": "TOOL", "tool": "evaluate_model_health", "args": {}, "observation": f"ROC-AUC {curves['roc_auc']} | Optimal threshold {int(curves['optimal_threshold'])}"})
    lines = "\n".join(
        f"  {i}. **`{r['mule_account']}`** ({r['bank']}, {r['city']}) — **{r['scam_type']}**: RM {r['total_rm']:,.2f} ({r['unique_senders']} mangsa/senders, skor {r['avg_risk_score']})"
        for i, r in enumerate(top3, 1)
    )
    actions = [
        {"type": "freeze", "target": top3[0]["mule_account"], "label": f"Freeze Top Mule ({top3[0]['mule_account']})"},
        {"type": "apply_threshold", "target": str(int(curves["optimal_threshold"])), "label": f"Apply Optimal Threshold ({int(curves['optimal_threshold'])})"},
    ]
    answer = (
        f"**Ringkasan Siasatan Automatik ScamShield MY:**\n"
        f"Dikesan **{net['ring_count']} rangkaian akaun keldai aktif** dengan jumlah pendedahan **RM {net['total_ring_exposure_rm']:,.2f}** (ROC-AUC model: `{curves['roc_auc']}`):\n"
        f"{lines}\n\n"
        f"💡 *Tip:* Taip **`Siasat {top3[0]['mule_account']}`**, **`Audit Hukum Benford`**, **`Ambang optimum RM`**, atau **`Draf laporan BNM STR`** untuk siasatan mendalam."
        if is_bm
        else
        f"**Autonomous ScamShield MY Fraud Triage:**\n"
        f"Detected **{net['ring_count']} active mule account rings** totaling **RM {net['total_ring_exposure_rm']:,.2f}** (Model ROC-AUC: `{curves['roc_auc']}`):\n"
        f"{lines}\n\n"
        f"💡 *Next step:* Ask me to **`Trace {top3[0]['mule_account']}`**, **`Run Benford Law audit`**, **`Optimize threshold ROI`**, or **`Draft BNM STR report`**."
    )
    return {"intent": "full_triage", "steps": steps, "answer": answer, "actions": actions}

"""CLI executive report for ScamShield MY."""

from __future__ import annotations

from .analytics import (
    build_roc_pr_curves,
    compute_benford_analysis,
    detect_mule_network,
    evaluate_threshold,
    load_transactions,
    run_agent_investigator,
)


def main() -> None:
    rows = load_transactions()
    ben = compute_benford_analysis(rows)
    curves = build_roc_pr_curves(rows)
    opt = evaluate_threshold(curves["optimal_threshold"], rows=rows)
    net = detect_mule_network(rows)

    print("=== ScamShield MY: Malaysia DuitNow/FPX Fraud & Agentic Analytics ===")
    print(f"Transactions Scanned : {len(rows)} ({sum(r['is_fraud'] for r in rows)} confirmed fraud)")
    print(f"Benford Legit MAD    : {ben['legit']['mad']} ({ben['legit']['conformity']})")
    print(f"Benford Fraud MAD    : {ben['fraud']['mad']} ({ben['fraud']['conformity']}, Chi2={ben['fraud']['chi_square']})")
    print(f"Model ROC-AUC / PR   : {curves['roc_auc']} / {curves['pr_auc']}")
    print(
        f"Optimal Threshold    : {opt['threshold']} -> Prevented RM {opt['rm_prevented']:,.2f} | "
        f"Net Saved RM {opt['net_rm_saved']:,.2f} (Precision {opt['precision_pct']}%, Recall {opt['recall_pct']}%)"
    )
    print(f"Active Mule Rings    : {net['ring_count']} rings totaling RM {net['total_ring_exposure_rm']:,.2f}")
    for r in net["rings"][:3]:
        print(f"  - {r['mule_account']} ({r['bank']}): {r['scam_type']} | RM {r['total_rm']:,.2f} ({r['unique_senders']} senders)")

    print("\n--- Agentic Fraud Investigator Demo ---")
    agent_out = run_agent_investigator("Siasat MULE-6615", rows)
    for s in agent_out["steps"]:
        print(f"  [{s['phase']}] {s.get('tool', s.get('detail', ''))} -> {s.get('observation', '')}")
    print(agent_out["answer"])


if __name__ == "__main__":
    main()

/**
 * Tab 3: Autonomous Agentic AI Fraud Investigator (Multi-Step Tool-Calling Copilot, EN & BM).
 */

import {
  APP_STATE,
  TX_DATA,
  buildCurves,
  computeBenford,
  detectMuleRings,
  evaluateThreshold,
  scoreTransaction,
} from "./dataset.js";

function executeAgentPipeline(prompt) {
  const q = prompt.trim();
  const ql = q.toLowerCase();
  const isBm = ["siasat", "akaun", "keldai", "sekat", "beku", "laporan", "berapa", "mana", "rugi", "ambang", "hukum", "draf"].some(
    (w) => ql.includes(w)
  );

  const net = detectMuleRings();
  const ben = computeBenford();
  const curves = buildCurves(450);

  const muleMatch = q.match(/MULE-\d{4}/i);
  const txnMatch = q.match(/TXN-\d{4}/i);

  if (muleMatch) {
    const acct = muleMatch[0].toUpperCase();
    const ring = net.rings.find((r) => r.mule_account === acct);
    const steps = [
      { tag: "PLAN", text: `Identified target account ${acct}. Planning graph fan-in trace + AML structuring check.` },
      {
        tag: "TOOL",
        text: `trace_mule_ring(account="${acct}")`,
      },
      {
        tag: "OBS",
        text: ring
          ? `Found ${ring.unique_senders} distinct victims -> RM ${ring.total_rm.toLocaleString()} (${ring.bank}, ${ring.city}, age ${ring.acct_age_days}d).`
          : `Account ${acct} not found in active mule clusters.`,
      },
    ];

    if (!ring) {
      return {
        steps,
        answer: isBm
          ? `Akaun <code>${acct}</code> tidak ditemui dalam senarai sindiket keldai aktif. Cuba semak <code>${net.rings[0].mule_account}</code> atau <code>${net.rings[1].mule_account}</code>.`
          : `Account <code>${acct}</code> was not found among active mule hubs. Try <code>${net.rings[0].mule_account}</code> or <code>${net.rings[1].mule_account}</code>.`,
        actions: [],
      };
    }

    const txs = TX_DATA.filter((r) => r.receiver_acct === acct);
    const structCnt = txs.filter(
      (t) => (t.amount_rm >= 9400 && t.amount_rm <= 9999) || (t.amount_rm >= 4750 && t.amount_rm <= 4999)
    ).length;

    steps.push({ tag: "TOOL", text: `check_aml_structuring(account="${acct}")` });
    steps.push({
      tag: "OBS",
      text: `${structCnt}/${txs.length} inflows structured just below RM 5k/10k reporting limits.`,
    });

    const answer = isBm
      ? `<strong>Dossier Siasatan Akaun <code>${acct}</code> (${ring.bank}, ${ring.city}):</strong><br/>
         • <strong>Tipologi:</strong> ${ring.scam_type} · <strong>Purata Skor Risiko:</strong> ${ring.avg_risk_score}/100<br/>
         • <strong>Rangkaian Mangsa:</strong> ${ring.unique_senders} pengirim unik menyalurkan <strong>RM ${ring.total_rm.toLocaleString()}</strong> ke dalam akaun berusia <strong>${ring.acct_age_days} hari</strong>.<br/>
         • <strong>Bukti AML Smurfing:</strong> ${structCnt}/${txs.length} transaksi disusun tepat di bawah had RM 5,000 / RM 10,000.<br/>
         • <strong>Syor Ejen:</strong> Klik butang di bawah untuk bekukan <code>${acct}</code> serta-merta &amp; jana draf BNM STR.`
      : `<strong>Investigation Dossier for <code>${acct}</code> (${ring.bank}, ${ring.city}):</strong><br/>
         • <strong>Typology:</strong> ${ring.scam_type} · <strong>Avg Risk Score:</strong> ${ring.avg_risk_score}/100<br/>
         • <strong>Victim Fan-In:</strong> ${ring.unique_senders} unique senders funneled <strong>RM ${ring.total_rm.toLocaleString()}</strong> into a <strong>${ring.acct_age_days}-day-old</strong> account.<br/>
         • <strong>AML Smurfing:</strong> ${structCnt}/${txs.length} transfers clustered right below RM 5k/10k reporting thresholds.<br/>
         • <strong>Agent Action:</strong> Execute live freeze below to lock outbound DuitNow flows and notify NSRC 997.`;

    return {
      steps,
      answer,
      actions: [
        { type: "freeze", target: acct, label: `🔒 Freeze ${acct} (RM ${Math.round(ring.total_rm).toLocaleString()})` },
        { type: "str", target: acct, label: `📄 Generate BNM STR (${acct})` },
      ],
    };
  }

  if (txnMatch) {
    const tid = txnMatch[0].toUpperCase();
    const tx = TX_DATA.find((r) => r.tx_id === tid);
    const steps = [
      { tag: "PLAN", text: `Fetching single transaction ${tid} and computing explainable risk attribution.` },
      { tag: "TOOL", text: `fetch_transaction(tx_id="${tid}")` },
    ];
    if (!tx) {
      steps.push({ tag: "OBS", text: "Transaction ID not found." });
      return { steps, answer: `Transaction <code>${tid}</code> not found in the 180-row ledger.`, actions: [] };
    }
    const sc = scoreTransaction({
      amount: tx.amount_rm,
      velocity: tx.tx_velocity_1h,
      newDevice: tx.new_device === 1,
      ipMismatch: tx.ip_geo_mismatch === 1,
      fanIn: tx.receiver_fan_in,
      hour: tx.hour_of_day,
      acctAge: tx.account_age_days,
    });
    steps.push({ tag: "OBS", text: `RM ${tx.amount_rm.toLocaleString()} via ${tx.rail} (${tx.bank}) · Score ${tx.risk_score}/100 -> ${sc.decision}` });
    return {
      steps,
      answer: `<strong>${tid} (${tx.bank} · ${tx.rail}):</strong> <code>${tx.sender_acct}</code> → <code>${tx.receiver_acct}</code> for <strong>RM ${tx.amount_rm.toLocaleString()}</strong>.<br/>Risk Score: <strong>${tx.risk_score}/100</strong> (${tx.scam_type}) → <strong>${sc.decision}</strong>.`,
      actions: tx.receiver_acct.startsWith("MULE")
        ? [{ type: "freeze", target: tx.receiver_acct, label: `🔒 Freeze ${tx.receiver_acct}` }]
        : [],
    };
  }

  if (["benford", "hukum", "digit", "structur", "smurf"].some((k) => ql.includes(k))) {
    const d9 = ben.fraud.digits[8];
    const d4 = ben.fraud.digits[3];
    const steps = [
      { tag: "PLAN", text: "Executing forensic Benford's Law First-Digit audit (Legit vs. Fraud cohorts)." },
      { tag: "TOOL", text: 'run_benford_audit(cohorts=["legit", "fraud"])' },
      {
        tag: "OBS",
        text: `Legit MAD=${ben.legit.mad} (${ben.legit.conformity}) vs Fraud MAD=${ben.fraud.mad} (Chi2=${ben.fraud.chi_square}).`,
      },
    ];
    const answer = isBm
      ? `<strong>Audit Forensik Hukum Benford:</strong><br/>
         • <strong>Transaksi Sah (${ben.legit.n}):</strong> MAD = <code>${ben.legit.mad}</code> (<strong>${ben.legit.conformity}</strong>) — corak semula jadi.<br/>
         • <strong>Transaksi Scam/Keldai (${ben.fraud.n}):</strong> MAD = <code>${ben.fraud.mad}</code> (<strong>${ben.fraud.conformity}</strong>, Chi² = <code>${ben.fraud.chi_square}</code>).<br/>
         • <strong>Isyarat Smurfing:</strong> Digit <strong>9</strong> melonjak ke <code>${d9.observed_pct}%</code> (jangkaan ${d9.expected_pct}%) &amp; digit <strong>4</strong> ke <code>${d4.observed_pct}%</code> (jangkaan ${d4.expected_pct}%) — sindiket sengaja memecah jumlah bawah RM 10k &amp; RM 5k!`
      : `<strong>Benford's Law Forensic Audit Results:</strong><br/>
         • <strong>Legitimate Cohort (${ben.legit.n} tx):</strong> MAD = <code>${ben.legit.mad}</code> (<strong>${ben.legit.conformity}</strong>).<br/>
         • <strong>Fraud Cohort (${ben.fraud.n} tx):</strong> MAD = <code>${ben.fraud.mad}</code> (<strong>${ben.fraud.conformity}</strong>, Chi² = <code>${ben.fraud.chi_square}</code>).<br/>
         • <strong>Forensic Proof:</strong> Leading digit <strong>9</strong> surges to <code>${d9.observed_pct}%</code> (expected ${d9.expected_pct}%) and digit <strong>4</strong> hits <code>${d4.observed_pct}%</code> (expected ${d4.expected_pct}%) — clear AML threshold structuring below RM 10k &amp; RM 5k.`;
    return { steps, answer, actions: [{ type: "goto_benford", target: "", label: "📊 Inspect Benford Chart" }] };
  }

  if (["threshold", "roc", "auc", "roi", "ambang", "optimum", "optimal", "precision", "recall", "saved", "jimat"].some((k) => ql.includes(k))) {
    const optTh = curves.optimal_threshold;
    const ev = evaluateThreshold(optTh, 450);
    const steps = [
      { tag: "PLAN", text: "Sweeping alert cutoffs (0–100) to maximize Net RM Saved after analyst FP review friction." },
      { tag: "TOOL", text: "optimize_threshold_roi(fp_review_cost_rm=450)" },
      {
        tag: "OBS",
        text: `ROC-AUC=${curves.roc_auc}, PR-AUC=${curves.pr_auc}. Optimal cutoff=${optTh} -> Net Saved RM ${Math.round(ev.net_rm_saved).toLocaleString()}.`,
      },
    ];
    const answer = isBm
      ? `<strong>Pengoptimuman Ambang &amp; ROI Bank:</strong><br/>
         • <strong>ROC-AUC:</strong> <code>${curves.roc_auc}</code> · <strong>PR-AUC:</strong> <code>${curves.pr_auc}</code><br/>
         • <strong>Ambang Optimum:</strong> Skor Risiko <strong>≥ ${optTh}</strong> menyekat <strong>RM ${Math.round(ev.rm_prevented).toLocaleString()}</strong> (Recall ${ev.recall_pct}%, Precision ${ev.precision_pct}%).<br/>
         • <strong>Penjimatan Bersih (Net ROI):</strong> <strong>RM ${Math.round(ev.net_rm_saved).toLocaleString()}</strong> selepas menolak kos semakan FP RM ${Math.round(ev.fp_cost_rm).toLocaleString()}.`
      : `<strong>Threshold Tuning &amp; Net RM ROI Analysis:</strong><br/>
         • <strong>Model Quality:</strong> ROC-AUC <code>${curves.roc_auc}</code> · PR-AUC <code>${curves.pr_auc}</code>.<br/>
         • <strong>RM-Optimal Cutoff:</strong> Risk Score <strong>≥ ${optTh}</strong> blocks <strong>RM ${Math.round(ev.rm_prevented).toLocaleString()}</strong> (Recall ${ev.recall_pct}%, Precision ${ev.precision_pct}%).<br/>
         • <strong>Net RM Saved:</strong> <strong>RM ${Math.round(ev.net_rm_saved).toLocaleString()}</strong> after RM ${Math.round(ev.fp_cost_rm).toLocaleString()} false-positive review cost.`;
    return {
      steps,
      answer,
      actions: [{ type: "apply_threshold", target: String(optTh), label: `⚡ Apply Optimal Threshold (${optTh})` }],
    };
  }

  if (["str", "bnm", "report", "laporan", "nsrc", "draft", "draf", "freeze", "beku", "sekat"].some((k) => ql.includes(k))) {
    const top = net.rings[0];
    const steps = [
      { tag: "PLAN", text: "Selecting highest-exposure syndicate and compiling BNM FIED Suspicious Transaction Report (STR)." },
      { tag: "TOOL", text: "detect_mule_network(min_senders=3)" },
      { tag: "TOOL", text: `generate_bnm_str_draft(subject="${top.mule_account}")` },
      { tag: "OBS", text: `Assembled STR-2026-MY-${top.mule_account.slice(-4)} covering RM ${top.total_rm.toLocaleString()} across ${top.unique_senders} victims.` },
    ];
    const answer = isBm
      ? `<strong>Draf Laporan BNM FIED STR (<code>STR-2026-${top.mule_account.slice(-4)}</code>):</strong><br/>
         • <strong>Subjek Utama:</strong> <code>${top.mule_account}</code> (${top.bank}, ${top.city}) — <strong>${top.scam_type}</strong><br/>
         • <strong>Jumlah Pendedahan:</strong> <strong>RM ${top.total_rm.toLocaleString()}</strong> daripada ${top.unique_senders} mangsa (usia akaun ${top.acct_age_days} hari).<br/>
         • <strong>Rangkaian Berkaitan:</strong> ${net.ring_count - 1} akaun keldai lain aktif (jumlah keseluruhan RM ${Math.round(net.total_ring_exposure_rm).toLocaleString()}).<br/>
         • <strong>Tindakan AMLA / RMiT:</strong> Sekat keluar DuitNow/FPX, hubungi <strong>NSRC 997</strong>, dan hantar STR ke BNM.`
      : `<strong>Draft BNM FIED Suspicious Transaction Report (<code>STR-2026-${top.mule_account.slice(-4)}</code>):</strong><br/>
         • <strong>Primary Subject:</strong> <code>${top.mule_account}</code> (${top.bank}, ${top.city}) — <strong>${top.scam_type}</strong><br/>
         • <strong>Exposure:</strong> <strong>RM ${top.total_rm.toLocaleString()}</strong> across ${top.unique_senders} victim senders (account age: ${top.acct_age_days} days).<br/>
         • <strong>Connected Syndicates:</strong> ${net.ring_count - 1} other mule hubs active (total exposure RM ${Math.round(net.total_ring_exposure_rm).toLocaleString()}).<br/>
         • <strong>Compliance Action:</strong> Freeze outbound rails, coordinate kill-switch via <strong>NSRC 997</strong>, and submit FIED STR.`;
    return {
      steps,
      answer,
      actions: [
        { type: "freeze", target: top.mule_account, label: `🔒 Freeze ${top.mule_account}` },
        { type: "freeze_all", target: "ALL", label: `🛡️ Freeze All ${net.ring_count} Mule Rings` },
      ],
    };
  }

  // Default autonomous triage
  const top3 = net.rings.slice(0, 3);
  const steps = [
    { tag: "PLAN", text: "Running full autonomous fraud triage across mule networks, Benford anomalies & ROC health." },
    { tag: "TOOL", text: "detect_mule_network(min_senders=3)" },
    { tag: "TOOL", text: "evaluate_model_health()" },
    {
      tag: "OBS",
      text: `Detected ${net.ring_count} active mule rings (RM ${Math.round(net.total_ring_exposure_rm).toLocaleString()} exposure) | ROC-AUC ${curves.roc_auc}.`,
    },
  ];
  const listHtml = top3
    .map(
      (r, i) =>
        `${i + 1}. <code>${r.mule_account}</code> (${r.bank}, ${r.city}) — <strong>${r.scam_type}</strong>: RM ${r.total_rm.toLocaleString()} (${r.unique_senders} senders)`
    )
    .join("<br/>");
  const answer = isBm
    ? `<strong>Siasatan Automatik ScamShield MY:</strong><br/>
       Dikesan <strong>${net.ring_count} rangkaian akaun keldai aktif</strong> berjumlah <strong>RM ${Math.round(net.total_ring_exposure_rm).toLocaleString()}</strong>:<br/>
       ${listHtml}<br/><br/>
       💡 Cuba klik cip pantas atau taip <code>Siasat ${top3[0].mule_account}</code> untuk analisis terperinci.`
    : `<strong>Autonomous ScamShield MY Triage:</strong><br/>
       Detected <strong>${net.ring_count} active mule account rings</strong> totaling <strong>RM ${Math.round(net.total_ring_exposure_rm).toLocaleString()}</strong>:<br/>
       ${listHtml}<br/><br/>
       💡 Ask <code>Trace ${top3[0].mule_account}</code>, <code>Run Benford Law audit</code>, or <code>Draft BNM STR report</code>.`;

  return {
    steps,
    answer,
    actions: [
      { type: "freeze", target: top3[0].mule_account, label: `🔒 Freeze Top Mule (${top3[0].mule_account})` },
      { type: "apply_threshold", target: String(curves.optimal_threshold), label: `⚡ Apply Optimal Cutoff (${curves.optimal_threshold})` },
    ],
  };
}

export function initAgentTab({ switchTab, benfordApi }) {
  const msgBox = document.getElementById("agent-messages");
  const form = document.getElementById("agent-form");
  const input = document.getElementById("agent-input");
  const chips = document.getElementById("agent-prompt-chips");
  const clearBtn = document.getElementById("btn-clear-agent");
  const actionLog = document.getElementById("agent-action-log");

  let logCount = 0;

  function pushLog(text) {
    if (logCount === 0) actionLog.innerHTML = "";
    logCount++;
    const el = document.createElement("div");
    el.className = "log-entry";
    const ts = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    el.textContent = `[${ts}] ${text}`;
    actionLog.prepend(el);
  }

  function handleAction(act) {
    if (act.type === "freeze") {
      APP_STATE.freezeAccount(act.target);
      pushLog(`FROZEN ${act.target} -> NSRC 997 outbound hold active.`);
    } else if (act.type === "freeze_all") {
      const net = detectMuleRings();
      net.rings.forEach((r) => APP_STATE.freezeAccount(r.mule_account));
      pushLog(`MASS FREEZE: All ${net.ring_count} mule rings locked (RM ${Math.round(net.total_ring_exposure_rm).toLocaleString()}).`);
    } else if (act.type === "str") {
      pushLog(`FILED BNM STR draft for ${act.target} (Ref: STR-2026-${act.target.slice(-4)}).`);
      runPrompt(`Draf laporan BNM STR untuk ${act.target}`);
    } else if (act.type === "apply_threshold") {
      const th = Number(act.target);
      benfordApi.snapToOptimal(th);
      switchTab("benford");
      pushLog(`APPLIED optimal threshold cutoff = ${th} in ROC/ROI tab.`);
    } else if (act.type === "goto_benford") {
      switchTab("benford");
    }
  }

  function appendUser(text) {
    const div = document.createElement("div");
    div.className = "msg msg-user";
    div.textContent = text;
    msgBox.appendChild(div);
    msgBox.scrollTop = msgBox.scrollHeight;
  }

  function appendAgent(res) {
    const div = document.createElement("div");
    div.className = "msg msg-agent";

    const traceHtml = res.steps
      .map(
        (s) =>
          `<div class="trace-step"><span class="trace-tag ${s.tag.toLowerCase()}">${s.tag}</span>${s.text}</div>`
      )
      .join("");

    div.innerHTML = `<div class="trace-box mono">${traceHtml}</div><div>${res.answer}</div>`;

    if (res.actions && res.actions.length) {
      const bar = document.createElement("div");
      bar.className = "agent-actions-bar";
      for (const act of res.actions) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "agent-action-btn";
        b.textContent = act.label;
        b.addEventListener("click", () => handleAction(act));
        bar.appendChild(b);
      }
      div.appendChild(bar);
    }

    msgBox.appendChild(div);
    msgBox.scrollTop = msgBox.scrollHeight;
  }

  function runPrompt(text) {
    if (!text.trim()) return;
    appendUser(text);
    const res = executeAgentPipeline(text);
    appendAgent(res);
  }

  function seedWelcome() {
    msgBox.innerHTML = "";
    const welcome = executeAgentPipeline("Triage active Malaysian mule rings");
    appendAgent(welcome);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    input.value = "";
    runPrompt(val);
  });

  chips.querySelectorAll(".chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => runPrompt(btn.dataset.prompt));
  });

  clearBtn.addEventListener("click", seedWelcome);

  seedWelcome();
}

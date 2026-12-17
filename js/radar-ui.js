/**
 * Tab 1: Mule Account Network Graph, Live Real-Time Risk Scorer & Priority Alert Queue.
 */

import { APP_STATE, TX_DATA, buildCurves, detectMuleRings, scoreTransaction } from "./dataset.js";

export function initRadarTab() {
  const railSel = document.getElementById("radar-rail-filter");
  const kpiTotal = document.getElementById("kpi-tx-total");
  const kpiSub = document.getElementById("kpi-tx-sub");
  const kpiFraudRm = document.getElementById("kpi-fraud-rm");
  const kpiFraudCnt = document.getElementById("kpi-fraud-cnt");
  const kpiMuleCnt = document.getElementById("kpi-mule-cnt");
  const kpiRoc = document.getElementById("kpi-roc-auc");
  const kpiPr = document.getElementById("kpi-pr-auc");
  const kpiFrozenRm = document.getElementById("kpi-frozen-rm");
  const kpiFrozenSub = document.getElementById("kpi-frozen-sub");
  const headerPill = document.getElementById("header-freeze-pill");

  const graphCanvas = document.getElementById("mule-graph-canvas");
  const selectedBar = document.getElementById("mule-selected-bar");
  const freezeBtn = document.getElementById("btn-freeze-selected");
  const tbody = document.getElementById("alert-tbody");

  // Live Scorer Controls
  const scAmt = document.getElementById("sc-amt");
  const scVel = document.getElementById("sc-vel");
  const scFan = document.getElementById("sc-fan");
  const scAge = document.getElementById("sc-age");
  const scHr = document.getElementById("sc-hr");
  const scDev = document.getElementById("sc-dev");
  const scIp = document.getElementById("sc-ip");

  const scAmtVal = document.getElementById("sc-amt-val");
  const scVelVal = document.getElementById("sc-vel-val");
  const scFanVal = document.getElementById("sc-fan-val");
  const scAgeVal = document.getElementById("sc-age-val");
  const scHrVal = document.getElementById("sc-hr-val");
  const scoreBadge = document.getElementById("live-score-badge");
  const decisionBox = document.getElementById("live-decision-box");
  const barCanvas = document.getElementById("scorer-bar-canvas");

  const net = detectMuleRings();
  const curves = buildCurves(450);
  let selectedMule = net.rings[0] ? net.rings[0].mule_account : "";
  let hubNodes = [];

  function drawMuleGraph() {
    const ctx = graphCanvas.getContext("2d");
    const w = graphCanvas.width;
    const h = graphCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle radar grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 40; y < h; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const rings = net.rings;
    const positions = [
      [150, 118],
      [425, 112],
      [290, 210],
      [125, 272],
      [458, 266],
    ];
    hubNodes = [];

    rings.forEach((ring, idx) => {
      const [cx, cy] = positions[idx % positions.length];
      const isFrozen = APP_STATE.frozenAccounts.has(ring.mule_account);
      const isSel = ring.mule_account === selectedMule;
      const hubR = Math.max(16, Math.min(26, 12 + ring.unique_senders * 1.6));
      hubNodes.push({ ring, cx, cy, r: hubR });

      // Draw victim fan-in spokes
      const satR = hubR + 42;
      ring.senders.forEach((s, si) => {
        const ang = (si / ring.senders.length) * Math.PI * 2 - Math.PI / 2;
        const sx = cx + Math.cos(ang) * satR;
        const sy = cy + Math.sin(ang) * satR;

        ctx.strokeStyle = isFrozen ? "rgba(167, 139, 250, 0.42)" : "rgba(251, 113, 133, 0.45)";
        ctx.lineWidth = isSel ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(cx, cy);
        ctx.stroke();

        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Glow ring for selected hub
      if (isSel) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, hubR + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Mule hub circle
      ctx.fillStyle = isFrozen ? "rgba(139, 92, 246, 0.9)" : "rgba(225, 29, 72, 0.92)";
      ctx.beginPath();
      ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isFrozen ? "#ddd6fe" : "#fda4af";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Hub text
      ctx.fillStyle = "#ffffff";
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isFrozen ? "FROZEN" : `${ring.unique_senders}→1`, cx, cy);

      ctx.fillStyle = isSel ? "#fff" : "#cbd5e1";
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(ring.mule_account, cx, cy + hubR + 14);
      ctx.fillStyle = isFrozen ? "#c4b5fd" : "#fda4af";
      ctx.font = '600 9.5px "Inter", sans-serif';
      ctx.fillText(`RM ${Math.round(ring.total_rm / 1000)}k · ${ring.bank}`, cx, cy + hubR + 26);
    });

    // Legend
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(18, 18, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.font = '600 10px "Inter", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("Victim Sender", 28, 18);

    ctx.fillStyle = "#e11d48";
    ctx.beginPath(); ctx.arc(124, 18, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Active Mule Hub", 136, 18);

    ctx.fillStyle = "#8b5cf6";
    ctx.beginPath(); ctx.arc(246, 18, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Frozen (NSRC 997)", 258, 18);

    const active = rings.find((r) => r.mule_account === selectedMule) || rings[0];
    if (active) {
      const st = APP_STATE.frozenAccounts.has(active.mule_account) ? "🔒 FROZEN" : "🚨 ACTIVE";
      selectedBar.textContent = `${st} · ${active.mule_account} (${active.bank}, ${active.city}) · ${active.scam_type} · RM ${active.total_rm.toLocaleString()} across ${active.unique_senders} senders`;
    }
  }

  graphCanvas.addEventListener("click", (e) => {
    const rect = graphCanvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * graphCanvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * graphCanvas.height;
    for (const node of hubNodes) {
      if (Math.hypot(mx - node.cx, my - node.cy) <= node.r + 14) {
        selectedMule = node.ring.mule_account;
        drawMuleGraph();
        break;
      }
    }
  });

  freezeBtn.addEventListener("click", () => {
    if (selectedMule) APP_STATE.freezeAccount(selectedMule);
  });

  function renderScorer() {
    const amount = Number(scAmt.value);
    const velocity = Number(scVel.value);
    const fanIn = Number(scFan.value);
    const acctAge = Number(scAge.value);
    const hour = Number(scHr.value);
    const newDevice = scDev.checked;
    const ipMismatch = scIp.checked;

    scAmtVal.textContent = `RM ${amount.toLocaleString()}`;
    scVelVal.textContent = `${velocity} tx/hr`;
    scFanVal.textContent = `${fanIn} senders`;
    scAgeVal.textContent = `${acctAge} days`;
    scHrVal.textContent = `${String(hour).padStart(2, "0")}:00`;

    const res = scoreTransaction({ amount, velocity, newDevice, ipMismatch, fanIn, hour, acctAge });
    scoreBadge.textContent = `Score: ${res.risk_score} / 100`;
    if (res.risk_score >= 75) {
      scoreBadge.className = "badge rose mono";
      decisionBox.className = "decision-box rose-box mono";
    } else if (res.risk_score >= 50) {
      scoreBadge.className = "badge cyan mono";
      decisionBox.className = "decision-box gold-box mono";
    } else {
      scoreBadge.className = "badge emerald mono";
      decisionBox.className = "decision-box emerald-box mono";
    }
    decisionBox.textContent = `DECISION: ${res.decision}`;

    const ctx = barCanvas.getContext("2d");
    const w = barCanvas.width;
    const h = barCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 136, padR = 46, padT = 8, padB = 8;
    const pw = w - padL - padR;
    const rowH = (h - padT - padB) / res.drivers.length;
    res.drivers.forEach((d, idx) => {
      const y = padT + idx * rowH + 3;
      const bh = rowH - 6;
      ctx.fillStyle = "#94a3b8";
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(d.label, padL - 8, y + bh / 2);

      ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
      ctx.fillRect(padL, y, pw, bh);

      const fillW = (d.pts / 30) * pw;
      ctx.fillStyle = d.pts >= 14 ? "#fb7185" : d.pts >= 8 ? "#f59e0b" : "#38bdf8";
      ctx.fillRect(padL, y, fillW, bh);

      ctx.fillStyle = d.pts > 0 ? "#e2ecff" : "#64748b";
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText(`+${d.pts}`, padL + pw + 6, y + bh / 2);
    });
  }

  function renderTableAndKPIs() {
    const rail = railSel.value;
    const filtered = rail === "ALL" ? TX_DATA : TX_DATA.filter((r) => r.rail === rail);
    const frauds = filtered.filter((r) => r.is_fraud === 1);
    const fraudRm = frauds.reduce((s, r) => s + r.amount_rm, 0);
    const frozenRm = APP_STATE.getFrozenExposure();
    const frozenCnt = APP_STATE.frozenAccounts.size;

    kpiTotal.textContent = String(filtered.length);
    kpiSub.textContent = rail === "ALL" ? "All 5 Malaysian payment rails" : `Filtered: ${rail}`;
    kpiFraudRm.textContent = `RM ${Math.round(fraudRm).toLocaleString()}`;
    kpiFraudCnt.textContent = `${frauds.length} confirmed scam tx`;
    kpiMuleCnt.textContent = `${net.ring_count} Rings`;
    kpiRoc.textContent = curves.roc_auc.toFixed(4);
    kpiPr.textContent = `PR-AUC: ${curves.pr_auc.toFixed(4)}`;
    kpiFrozenRm.textContent = `RM ${Math.round(frozenRm).toLocaleString()}`;
    kpiFrozenSub.textContent = frozenCnt ? `${frozenCnt} mule account(s) frozen` : "Click a mule or ask AI Agent";
    headerPill.textContent = `NSRC 997 Ready · ${frozenCnt} Frozen (RM ${Math.round(frozenRm).toLocaleString()})`;

    const topAlerts = [...filtered].sort((a, b) => b.risk_score - a.risk_score || b.amount_rm - a.amount_rm).slice(0, 18);
    tbody.innerHTML = "";
    for (const r of topAlerts) {
      const isFrozen = APP_STATE.frozenAccounts.has(r.receiver_acct);
      const statusHtml = isFrozen
        ? `<span class="pill-tag frozen">FROZEN</span>`
        : r.risk_score >= 70
        ? `<span class="pill-tag fraud">HIGH ALERT</span>`
        : `<span class="pill-tag review">REVIEW</span>`;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${r.tx_id}</strong></td>
        <td class="muted">${r.timestamp}</td>
        <td>${r.sender_acct}</td>
        <td class="${r.receiver_acct.startsWith("MULE") ? "rose-txt" : ""}"><strong>${r.receiver_acct}</strong></td>
        <td>${r.bank} · <span class="muted">${r.rail}</span></td>
        <td class="cyan-txt">RM ${r.amount_rm.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
        <td class="${r.risk_score >= 75 ? "rose-txt" : "gold-txt"}"><strong>${r.risk_score.toFixed(1)}</strong></td>
        <td>${r.scam_type}</td>
        <td>${statusHtml}</td>
      `;
      tbody.appendChild(tr);
    }
    drawMuleGraph();
  }

  document.getElementById("btn-export-fraud-csv").addEventListener("click", () => {
    const cols = Object.keys(TX_DATA[0]);
    const csv = [cols.join(","), ...TX_DATA.map((r) => cols.map((c) => r[c]).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "scamshield_malaysia_fpx_2026.csv";
    a.click();
  });

  [scAmt, scVel, scFan, scAge, scHr, scDev, scIp].forEach((el) => el.addEventListener("input", renderScorer));
  railSel.addEventListener("change", renderTableAndKPIs);
  APP_STATE.onChange(renderTableAndKPIs);

  renderScorer();
  renderTableAndKPIs();
}

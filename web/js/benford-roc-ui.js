/**
 * Tab 2: Benford's Law Forensic First-Digit Audit & ROC / Precision-Recall Threshold Tuning ROI.
 */

import { buildCurves, computeBenford, evaluateThreshold } from "./dataset.js";

export function initBenfordRocTab() {
  const thSlider = document.getElementById("th-slider");
  const fpSlider = document.getElementById("fp-cost-slider");
  const thVal = document.getElementById("th-val");
  const fpVal = document.getElementById("fp-cost-val");
  const snapBtn = document.getElementById("btn-apply-opt-th");

  const netEl = document.getElementById("roi-net-rm");
  const prevSub = document.getElementById("roi-prevented-sub");
  const blkEl = document.getElementById("roi-blocked-rm");
  const missSub = document.getElementById("roi-missed-sub");
  const prPair = document.getElementById("roi-pr-pair");
  const f1Sub = document.getElementById("roi-f1-sub");
  const cm1 = document.getElementById("roi-cm");
  const cm2 = document.getElementById("roi-cm2");
  const madFraud = document.getElementById("ben-fraud-mad");
  const madLegit = document.getElementById("ben-legit-mad");
  const chiBadge = document.getElementById("ben-chi-badge");
  const aucBadge = document.getElementById("roc-auc-badge");

  const benCanvas = document.getElementById("benford-canvas");
  const rocCanvas = document.getElementById("roc-pr-canvas");

  const ben = computeBenford();

  function drawBenford() {
    const ctx = benCanvas.getContext("2d");
    const w = benCanvas.width;
    const h = benCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 46, padR = 18, padT = 34, padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const maxY = 48;

    // Grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.13)";
    ctx.fillStyle = "#8ea4c8";
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    for (let v = 0; v <= 45; v += 15) {
      const y = padT + (1 - v / maxY) * ph;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(`${v}%`, padL - 6, y + 3);
    }

    const groupW = pw / 9;
    const barW = groupW * 0.34;

    // Bars: Legit (emerald) vs Fraud (rose)
    for (let i = 0; i < 9; i++) {
      const d = i + 1;
      const legitP = ben.legit.digits[i].observed_pct;
      const fraudP = ben.fraud.digits[i].observed_pct;
      const gx = padL + i * groupW + groupW * 0.14;

      const hL = (Math.min(maxY, legitP) / maxY) * ph;
      ctx.fillStyle = "rgba(52, 211, 153, 0.82)";
      ctx.fillRect(gx, padT + ph - hL, barW, hL);

      const hF = (Math.min(maxY, fraudP) / maxY) * ph;
      ctx.fillStyle = "rgba(251, 113, 133, 0.88)";
      ctx.fillRect(gx + barW + 2, padT + ph - hF, barW, hF);

      ctx.fillStyle = d === 4 || d === 9 ? "#fda4af" : "#cbd5e1";
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillText(String(d), padL + i * groupW + groupW / 2, h - 10);
    }

    // Benford Expected Curve (cyan line + dots)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const expP = ben.legit.digits[i].expected_pct;
      const x = padL + i * groupW + groupW / 2;
      const y = padT + (1 - expP / maxY) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let i = 0; i < 9; i++) {
      const expP = ben.legit.digits[i].expected_pct;
      const x = padL + i * groupW + groupW / 2;
      const y = padT + (1 - expP / maxY) * ph;
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
    }

    // Legend
    const legs = [
      ["Expected Benford", "#38bdf8"],
      ["Legit Tx (MAD 0.002)", "#34d399"],
      ["Fraud / Structuring (MAD 0.101)", "#fb7185"],
    ];
    let lx = padL;
    ctx.font = '600 9.5px "Inter", sans-serif';
    ctx.textAlign = "left";
    for (const [lbl, col] of legs) {
      ctx.fillStyle = col;
      ctx.fillRect(lx, 10, 9, 9);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(lbl, lx + 13, 18);
      lx += lbl.length * 6.3 + 26;
    }

    madFraud.textContent = ben.fraud.mad.toFixed(4);
    madLegit.textContent = `vs Legit: ${ben.legit.mad.toFixed(4)} (${ben.legit.conformity})`;
    chiBadge.textContent = `Fraud Chi2: ${ben.fraud.chi_square.toFixed(1)}`;
  }

  function drawRocPr(curves, ev) {
    const ctx = rocCanvas.getContext("2d");
    const w = rocCanvas.width;
    const h = rocCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 48, padR = 22, padT = 34, padB = 38;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    // Grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.13)";
    ctx.fillStyle = "#8ea4c8";
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    for (let i = 0; i <= 4; i++) {
      const frac = i / 4;
      const y = padT + (1 - frac) * ph;
      const x = padL + frac * pw;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(`${Math.round(frac * 100)}%`, padL - 6, y + 3);
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(frac * 100)}%`, x, h - 14);
    }

    // Diagonal random baseline
    ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT);
    ctx.stroke();
    ctx.setLineDash([]);

    // ROC Curve (cyan)
    const rocS = [...curves.roc].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    rocS.forEach((p, idx) => {
      const x = padL + p.fpr * pw;
      const y = padT + (1 - p.tpr) * ph;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Precision-Recall Curve (violet)
    const prS = [...curves.pr].sort((a, b) => a.recall - b.recall);
    ctx.strokeStyle = "#a78bfa";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    prS.forEach((p, idx) => {
      const x = padL + p.recall * pw;
      const y = padT + (1 - p.precision) * ph;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Live operating dots for current threshold
    const curFpr = ev.fpr_pct / 100;
    const curTpr = ev.recall_pct / 100;
    const curPrec = ev.precision_pct / 100;

    // ROC point
    const rx = padL + curFpr * pw;
    const ry = padT + (1 - curTpr) * ph;
    ctx.fillStyle = "#34d399";
    ctx.beginPath(); ctx.arc(rx, ry, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8; ctx.stroke();

    // PR point
    const px = padL + curTpr * pw;
    const py = padT + (1 - curPrec) * ph;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.arc(px, py, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8; ctx.stroke();

    // Legend
    ctx.font = '600 9.5px "Inter", sans-serif';
    ctx.textAlign = "left";
    const legs = [
      [`ROC (AUC ${curves.roc_auc.toFixed(3)})`, "#38bdf8"],
      [`PR (AUC ${curves.pr_auc.toFixed(3)})`, "#a78bfa"],
      [`Cutoff ${ev.threshold} (ROC)`, "#34d399"],
      [`Cutoff ${ev.threshold} (PR)`, "#f59e0b"],
    ];
    let lx = padL;
    for (const [lbl, col] of legs) {
      ctx.fillStyle = col;
      ctx.fillRect(lx, 10, 9, 9);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(lbl, lx + 12, 18);
      lx += lbl.length * 5.8 + 20;
    }

    aucBadge.textContent = `ROC ${curves.roc_auc.toFixed(4)} · PR ${curves.pr_auc.toFixed(4)}`;
  }

  function render() {
    const th = Number(thSlider.value);
    const fpCost = Number(fpSlider.value);
    thVal.textContent = `${th} / 100`;
    fpVal.textContent = `RM ${fpCost.toLocaleString()} / alert`;

    const curves = buildCurves(fpCost);
    const ev = evaluateThreshold(th, fpCost);

    netEl.textContent = `RM ${Math.round(ev.net_rm_saved).toLocaleString()}`;
    prevSub.textContent = `FP Friction: RM ${Math.round(ev.fp_cost_rm).toLocaleString()} (${ev.fp} alerts)`;
    blkEl.textContent = `RM ${Math.round(ev.rm_prevented).toLocaleString()}`;
    missSub.textContent = `Missed: RM ${Math.round(ev.rm_missed).toLocaleString()} (${ev.fn} FN)`;
    prPair.textContent = `${ev.precision_pct}% / ${ev.recall_pct}%`;
    f1Sub.textContent = `F1 Score: ${ev.f1_pct}% · FPR: ${ev.fpr_pct}%`;
    cm1.textContent = `TP ${ev.tp} · FP ${ev.fp}`;
    cm2.textContent = `FN ${ev.fn} · TN ${ev.tn}`;

    drawRocPr(curves, ev);
  }

  function snapToOptimal(explicitThreshold = null) {
    const fpCost = Number(fpSlider.value);
    const curves = buildCurves(fpCost);
    thSlider.value = String(explicitThreshold !== null ? explicitThreshold : curves.optimal_threshold);
    render();
  }

  thSlider.addEventListener("input", render);
  fpSlider.addEventListener("input", render);
  snapBtn.addEventListener("click", () => snapToOptimal());

  drawBenford();
  render();

  return { snapToOptimal };
}

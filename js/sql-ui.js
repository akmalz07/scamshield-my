/**
 * Tab 4: SQL Fraud Analytics Workbench (6 Pre-Built SQLite-Verified Queries + Ad-Hoc SELECT Runner).
 */

import { TX_DATA } from "./dataset.js";

const QUERIES = {
  q1: {
    sql: `SELECT tx_id, timestamp, sender_acct, receiver_acct, bank, rail,
       amount_rm, risk_score, scam_type
FROM malaysia_fpx_transactions
WHERE risk_score >= 70
ORDER BY risk_score DESC, amount_rm DESC
LIMIT 15;`,
    run: () => ({
      columns: ["tx_id", "timestamp", "sender_acct", "receiver_acct", "bank", "rail", "amount_rm", "risk_score", "scam_type"],
      rows: TX_DATA.filter((r) => r.risk_score >= 70)
        .sort((a, b) => b.risk_score - a.risk_score || b.amount_rm - a.amount_rm)
        .slice(0, 15)
        .map((r) => [r.tx_id, r.timestamp, r.sender_acct, r.receiver_acct, r.bank, r.rail, r.amount_rm, r.risk_score, r.scam_type]),
    }),
  },
  q2: {
    sql: `SELECT receiver_acct AS mule_account, bank, city,
       COUNT(DISTINCT sender_acct) AS unique_senders,
       COUNT(*) AS tx_count,
       ROUND(SUM(amount_rm), 2) AS total_layered_rm,
       ROUND(AVG(risk_score), 1) AS avg_risk_score,
       MIN(account_age_days) AS acct_age_days
FROM malaysia_fpx_transactions
GROUP BY receiver_acct, bank, city
HAVING COUNT(DISTINCT sender_acct) >= 3
ORDER BY total_layered_rm DESC;`,
    run: () => {
      const grp = new Map();
      for (const r of TX_DATA) {
        const k = `${r.receiver_acct}|${r.bank}|${r.city}`;
        if (!grp.has(k)) grp.set(k, []);
        grp.get(k).push(r);
      }
      const rows = [...grp.values()]
        .map((list) => {
          const uniq = new Set(list.map((x) => x.sender_acct)).size;
          const sumRm = list.reduce((s, x) => s + x.amount_rm, 0);
          const avgR = list.reduce((s, x) => s + x.risk_score, 0) / list.length;
          const minAge = Math.min(...list.map((x) => x.account_age_days));
          return [list[0].receiver_acct, list[0].bank, list[0].city, uniq, list.length, Number(sumRm.toFixed(2)), Number(avgR.toFixed(1)), minAge];
        })
        .filter((r) => r[3] >= 3)
        .sort((a, b) => b[5] - a[5]);
      return {
        columns: ["mule_account", "bank", "city", "unique_senders", "tx_count", "total_layered_rm", "avg_risk_score", "acct_age_days"],
        rows,
      };
    },
  },
  q3: {
    sql: `SELECT rail, COUNT(*) AS total_tx, SUM(is_fraud) AS fraud_tx,
       ROUND(SUM(is_fraud) * 100.0 / COUNT(*), 1) AS fraud_rate_pct,
       ROUND(SUM(CASE WHEN is_fraud = 1 THEN amount_rm ELSE 0 END), 2) AS fraud_exposure_rm,
       ROUND(AVG(risk_score), 1) AS avg_risk_score
FROM malaysia_fpx_transactions
GROUP BY rail
ORDER BY fraud_exposure_rm DESC;`,
    run: () => {
      const grp = new Map();
      for (const r of TX_DATA) {
        if (!grp.has(r.rail)) grp.set(r.rail, []);
        grp.get(r.rail).push(r);
      }
      const rows = [...grp.entries()]
        .map(([rail, list]) => {
          const ftx = list.reduce((s, x) => s + x.is_fraud, 0);
          const rate = Number(((ftx * 100) / list.length).toFixed(1));
          const exp = Number(list.reduce((s, x) => s + (x.is_fraud ? x.amount_rm : 0), 0).toFixed(2));
          const avgR = Number((list.reduce((s, x) => s + x.risk_score, 0) / list.length).toFixed(1));
          return [rail, list.length, ftx, rate, exp, avgR];
        })
        .sort((a, b) => b[4] - a[4]);
      return {
        columns: ["rail", "total_tx", "fraud_tx", "fraud_rate_pct", "fraud_exposure_rm", "avg_risk_score"],
        rows,
      };
    },
  },
  q4: {
    sql: `SELECT tx_id, sender_acct, receiver_acct, bank, amount_rm, risk_score,
       CASE
         WHEN amount_rm BETWEEN 9400 AND 9999 THEN 'Below RM10k Structuring'
         WHEN amount_rm BETWEEN 4750 AND 4999 THEN 'Below RM5k Structuring'
         ELSE 'High-Value Anomaly'
       END AS aml_flag
FROM malaysia_fpx_transactions
WHERE (amount_rm BETWEEN 9400 AND 9999)
   OR (amount_rm BETWEEN 4750 AND 4999)
   OR (amount_rm >= 12000 AND risk_score >= 60)
ORDER BY amount_rm DESC;`,
    run: () => ({
      columns: ["tx_id", "sender_acct", "receiver_acct", "bank", "amount_rm", "risk_score", "aml_flag"],
      rows: TX_DATA.filter(
        (r) =>
          (r.amount_rm >= 9400 && r.amount_rm <= 9999) ||
          (r.amount_rm >= 4750 && r.amount_rm <= 4999) ||
          (r.amount_rm >= 12000 && r.risk_score >= 60)
      )
        .sort((a, b) => b.amount_rm - a.amount_rm)
        .map((r) => [
          r.tx_id,
          r.sender_acct,
          r.receiver_acct,
          r.bank,
          r.amount_rm,
          r.risk_score,
          r.amount_rm >= 9400 && r.amount_rm <= 9999
            ? "Below RM10k Structuring"
            : r.amount_rm >= 4750 && r.amount_rm <= 4999
            ? "Below RM5k Structuring"
            : "High-Value Anomaly",
        ]),
    }),
  },
  q5: {
    sql: `WITH scored AS (
  SELECT *,
         CASE
           WHEN new_device = 1 AND ip_geo_mismatch = 1 THEN 'Critical: New Device + Foreign IP'
           WHEN new_device = 1 OR ip_geo_mismatch = 1 THEN 'Elevated: Single Auth Anomaly'
           ELSE 'Normal Session'
         END AS session_tier
  FROM malaysia_fpx_transactions
)
SELECT session_tier, COUNT(*) AS tx_count, SUM(is_fraud) AS confirmed_fraud,
       ROUND(SUM(is_fraud) * 100.0 / COUNT(*), 1) AS precision_pct,
       ROUND(SUM(CASE WHEN is_fraud = 1 THEN amount_rm ELSE 0 END), 2) AS fraud_rm
FROM scored
GROUP BY session_tier
ORDER BY precision_pct DESC;`,
    run: () => {
      const tiers = new Map();
      for (const r of TX_DATA) {
        const tier =
          r.new_device === 1 && r.ip_geo_mismatch === 1
            ? "Critical: New Device + Foreign IP"
            : r.new_device === 1 || r.ip_geo_mismatch === 1
            ? "Elevated: Single Auth Anomaly"
            : "Normal Session";
        if (!tiers.has(tier)) tiers.set(tier, []);
        tiers.get(tier).push(r);
      }
      const rows = [...tiers.entries()]
        .map(([tier, list]) => {
          const cf = list.reduce((s, x) => s + x.is_fraud, 0);
          const prec = Number(((cf * 100) / list.length).toFixed(1));
          const rm = Number(list.reduce((s, x) => s + (x.is_fraud ? x.amount_rm : 0), 0).toFixed(2));
          return [tier, list.length, cf, prec, rm];
        })
        .sort((a, b) => b[3] - a[3]);
      return { columns: ["session_tier", "tx_count", "confirmed_fraud", "precision_pct", "fraud_rm"], rows };
    },
  },
  q6: {
    sql: `WITH ranked AS (
  SELECT scam_type, tx_id, receiver_acct, bank, amount_rm, risk_score,
         RANK() OVER (PARTITION BY scam_type ORDER BY amount_rm DESC) AS amt_rank
  FROM malaysia_fpx_transactions
  WHERE is_fraud = 1
)
SELECT scam_type, amt_rank, tx_id, receiver_acct, bank, amount_rm, risk_score
FROM ranked
WHERE amt_rank <= 3
ORDER BY scam_type, amt_rank;`,
    run: () => {
      const frauds = TX_DATA.filter((r) => r.is_fraud === 1);
      const types = [...new Set(frauds.map((r) => r.scam_type))].sort();
      const rows = [];
      for (const st of types) {
        const top3 = frauds.filter((r) => r.scam_type === st).sort((a, b) => b.amount_rm - a.amount_rm).slice(0, 3);
        top3.forEach((r, idx) => rows.push([st, idx + 1, r.tx_id, r.receiver_acct, r.bank, r.amount_rm, r.risk_score]));
      }
      return { columns: ["scam_type", "amt_rank", "tx_id", "receiver_acct", "bank", "amount_rm", "risk_score"], rows };
    },
  },
};

function runAdHocSelect(sql) {
  const clean = sql.trim().replace(/;+$/, "");
  if (!/^select\b/i.test(clean)) {
    throw new Error("Only read-only SELECT queries are supported in the browser workbench.");
  }
  let data = [...TX_DATA];
  const whereMatch = clean.match(/\bwhere\s+(.+?)(?:\border\s+by\b|\blimit\b|$)/i);
  if (whereMatch) {
    for (const c of whereMatch[1].split(/\band\b/i)) {
      const m = c.trim().match(/^(\w+)\s*(=|>=|<=|>|<)\s*['"]?([^'"]+)['"]?$/);
      if (!m) continue;
      const [, col, op, raw] = m;
      const num = Number(raw);
      data = data.filter((r) => {
        const v = r[col];
        if (v === undefined) return false;
        if (op === "=") return String(v).toLowerCase() === raw.toLowerCase();
        if (op === ">") return Number(v) > num;
        if (op === "<") return Number(v) < num;
        if (op === ">=") return Number(v) >= num;
        if (op === "<=") return Number(v) <= num;
        return true;
      });
    }
  }
  const orderMatch = clean.match(/\border\s+by\s+(\w+)(?:\s+(asc|desc))?/i);
  if (orderMatch) {
    const [, col, dir] = orderMatch;
    const mult = (dir || "asc").toLowerCase() === "desc" ? -1 : 1;
    data.sort((a, b) => (a[col] > b[col] ? mult : a[col] < b[col] ? -mult : 0));
  }
  const limitMatch = clean.match(/\blimit\s+(\d+)/i);
  if (limitMatch) data = data.slice(0, Number(limitMatch[1]));

  const allCols = Object.keys(TX_DATA[0]);
  const selMatch = clean.match(/^select\s+(.+?)\s+from\b/i);
  const cols =
    !selMatch || selMatch[1].trim() === "*"
      ? allCols
      : selMatch[1]
          .split(",")
          .map((s) => s.trim().split(/\s+as\s+/i)[0].trim())
          .filter((c) => allCols.includes(c));
  const finalCols = cols.length ? cols : allCols;
  return { columns: finalCols, rows: data.map((r) => finalCols.map((c) => r[c])) };
}

export function initFraudSQLTab() {
  const presets = document.getElementById("fraud-sql-presets");
  const editor = document.getElementById("fraud-sql-editor");
  const meta = document.getElementById("fraud-sql-meta");
  const table = document.getElementById("fraud-sql-table");
  const runBtn = document.getElementById("btn-run-fraud-sql");

  function render({ columns, rows }, note) {
    meta.textContent = `Returned ${rows.length} rows · ${note}`;
    const thead = `<thead><tr>${columns.map((c) => `<th>${c}</th>`).join("")}</tr></thead>`;
    const tbody = `<tbody>${rows
      .map(
        (row) =>
          `<tr>${row
            .map((v) =>
              typeof v === "number" ? `<td class="cyan-txt">${v.toLocaleString()}</td>` : `<td>${v}</td>`
            )
            .join("")}</tr>`
      )
      .join("")}</tbody>`;
    table.innerHTML = thead + tbody;
  }

  function execute() {
    const text = editor.value.trim();
    const matched = Object.values(QUERIES).find((q) => q.sql.trim() === text);
    try {
      if (matched) render(matched.run(), "SQLite-verified banking fraud query");
      else render(runAdHocSelect(text), "Ad-hoc client-side SQL filter");
    } catch (err) {
      meta.textContent = `SQL Error: ${err.message}`;
      table.innerHTML = "";
    }
  }

  presets.querySelectorAll(".sql-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      presets.querySelectorAll(".sql-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      editor.value = QUERIES[btn.dataset.q].sql;
      execute();
    });
  });

  runBtn.addEventListener("click", execute);
  editor.value = QUERIES.q1.sql;
  execute();
}

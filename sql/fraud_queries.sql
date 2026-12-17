-- ScamShield MY: Production SQL Financial Fraud & Mule Account Detection Queries (SQLite / PostgreSQL)
-- Table: malaysia_fpx_transactions (180 Malaysian DuitNow/FPX/eWallet transactions)

-- Q1: Priority High-Risk Fraud Alert Queue (Risk Score >= 70)
SELECT
    tx_id,
    timestamp,
    sender_acct,
    receiver_acct,
    bank,
    rail,
    amount_rm,
    risk_score,
    scam_type
FROM malaysia_fpx_transactions
WHERE risk_score >= 70
ORDER BY risk_score DESC, amount_rm DESC
LIMIT 15;

-- Q2: Suspected Mule Account Rings (High Fan-In Aggregation via GROUP BY + HAVING)
SELECT
    receiver_acct AS mule_account,
    bank,
    city,
    COUNT(DISTINCT sender_acct) AS unique_senders,
    COUNT(*) AS tx_count,
    ROUND(SUM(amount_rm), 2) AS total_layered_rm,
    ROUND(AVG(risk_score), 1) AS avg_risk_score,
    MIN(account_age_days) AS acct_age_days
FROM malaysia_fpx_transactions
GROUP BY receiver_acct, bank, city
HAVING COUNT(DISTINCT sender_acct) >= 3
ORDER BY total_layered_rm DESC;

-- Q3: Payment Rail Fraud Rate & RM Exposure Summary
SELECT
    rail,
    COUNT(*) AS total_tx,
    SUM(is_fraud) AS fraud_tx,
    ROUND(SUM(is_fraud) * 100.0 / COUNT(*), 1) AS fraud_rate_pct,
    ROUND(SUM(CASE WHEN is_fraud = 1 THEN amount_rm ELSE 0 END), 2) AS fraud_exposure_rm,
    ROUND(AVG(risk_score), 1) AS avg_risk_score
FROM malaysia_fpx_transactions
GROUP BY rail
ORDER BY fraud_exposure_rm DESC;

-- Q4: Anti-Money Laundering (AML) Structuring / Smurfing Detector (Just Below RM 5k & RM 10k)
SELECT
    tx_id,
    sender_acct,
    receiver_acct,
    bank,
    amount_rm,
    risk_score,
    CASE
        WHEN amount_rm BETWEEN 9400 AND 9999 THEN 'Below RM10k Structuring'
        WHEN amount_rm BETWEEN 4750 AND 4999 THEN 'Below RM5k Structuring'
        ELSE 'High-Value Anomaly'
    END AS aml_flag
FROM malaysia_fpx_transactions
WHERE (amount_rm BETWEEN 9400 AND 9999)
   OR (amount_rm BETWEEN 4750 AND 4999)
   OR (amount_rm >= 12000 AND risk_score >= 60)
ORDER BY amount_rm DESC;

-- Q5: Account Takeover Risk Tier Breakdown (CTE + CASE WHEN)
WITH scored AS (
    SELECT
        *,
        CASE
            WHEN new_device = 1 AND ip_geo_mismatch = 1 THEN 'Critical: New Device + Foreign IP'
            WHEN new_device = 1 OR ip_geo_mismatch = 1 THEN 'Elevated: Single Auth Anomaly'
            ELSE 'Normal Session'
        END AS session_tier
    FROM malaysia_fpx_transactions
)
SELECT
    session_tier,
    COUNT(*) AS tx_count,
    SUM(is_fraud) AS confirmed_fraud,
    ROUND(SUM(is_fraud) * 100.0 / COUNT(*), 1) AS precision_pct,
    ROUND(SUM(CASE WHEN is_fraud = 1 THEN amount_rm ELSE 0 END), 2) AS fraud_rm
FROM scored
GROUP BY session_tier
ORDER BY precision_pct DESC;

-- Q6: Top 3 Highest-Value Fraud Transactions per Scam Typology (RANK Window Function)
WITH ranked AS (
    SELECT
        scam_type,
        tx_id,
        receiver_acct,
        bank,
        amount_rm,
        risk_score,
        RANK() OVER (PARTITION BY scam_type ORDER BY amount_rm DESC) AS amt_rank
    FROM malaysia_fpx_transactions
    WHERE is_fraud = 1
)
SELECT scam_type, amt_rank, tx_id, receiver_acct, bank, amount_rm, risk_score
FROM ranked
WHERE amt_rank <= 3
ORDER BY scam_type, amt_rank;

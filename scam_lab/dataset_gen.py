"""Deterministic generator for Malaysia DuitNow/FPX/eWallet banking transactions (180 rows).

Legitimate transactions obey Benford's Law; fraud rings inject realistic Malaysian scam patterns:
- Mule Account Layering (high fan-in accounts receiving rapid transfers from multiple victims)
- APK / Phishing Takeover (new device + VPN/foreign IP + RM 9,500-9,990 threshold structuring)
- Macau / Impersonation Scam (odd-hour high-value transfers from older accounts to fresh mules)
- Job-Task / E-Commerce Scam (escalating RM 480-4,980 transfers to flagged mule rings)
"""

from __future__ import annotations

import csv
from pathlib import Path
import math
import random

OUT_CSV = Path(__file__).resolve().parent.parent / "data" / "malaysia_fpx_transactions.csv"

BANKS = ["Maybank", "CIMB", "Public Bank", "RHB", "Hong Leong", "TNG eWallet", "GXBank"]
RAILS = ["DuitNow Transfer", "FPX Online", "DuitNow QR", "TNG eWallet", "JomPAY"]
CITIES = ["Kuala Lumpur", "Shah Alam", "Johor Bahru", "Pulau Pinang", "Kota Kinabalu", "Kuching", "Ipoh"]


def _benford_digit_pool(n: int, rng: random.Random) -> list[int]:
    """Stratified Benford leading-digit sequence for realistic natural transaction distributions."""
    pool: list[int] = []
    for d in range(1, 10):
        cnt = max(1, round(n * math.log10(1.0 + 1.0 / d)))
        pool.extend([d] * cnt)
    while len(pool) < n:
        pool.append(1)
    pool = pool[:n]
    rng.shuffle(pool)
    return pool


def _amount_with_digit(digit: int, rng: random.Random) -> float:
    mag = rng.choices([10, 100, 1000], weights=[25, 55, 20])[0]
    val = (digit + rng.random()) * mag
    return round(val, 2)


def compute_risk_score(
    amount_rm: float,
    tx_velocity_1h: int,
    new_device: int,
    ip_geo_mismatch: int,
    receiver_fan_in: int,
    hour_of_day: int,
    account_age_days: int,
) -> float:
    """Explainable banking risk scoring engine (0-100)."""
    score = 6.0
    # 1. Mule fan-in network signal
    if receiver_fan_in >= 6:
        score += 30.0
    elif receiver_fan_in >= 4:
        score += 22.0
    elif receiver_fan_in >= 3:
        score += 13.0
    elif receiver_fan_in == 2:
        score += 4.0

    # 2. Velocity burst (rapid draining / layering)
    score += min(22.0, max(0, tx_velocity_1h - 1) * 4.5)

    # 3. Device takeover & IP anomaly
    if new_device:
        score += 16.0
    if ip_geo_mismatch:
        score += 14.0

    # 4. Structuring / smurfing just below RM 10k or RM 5k alert thresholds
    if 9400 <= amount_rm <= 9999 or 4750 <= amount_rm <= 4999:
        score += 14.0
    elif amount_rm >= 8000:
        score += 8.0
    elif amount_rm >= 3500:
        score += 4.0

    # 5. Odd-hour midnight-to-4am window
    if 0 <= hour_of_day <= 4:
        score += 8.0

    # 6. Newly opened beneficiary / mule account
    if account_age_days <= 30:
        score += 11.0
    elif account_age_days <= 90:
        score += 5.0

    return round(min(99.0, max(1.0, score)), 1)


def generate_dataset(out_path: Path = OUT_CSV, seed: int = 2026) -> list[dict]:
    rng = random.Random(seed)
    rows: list[dict] = []
    tx_id = 1001

    # 1. Generate 146 legitimate transactions obeying Benford's Law
    legit_receivers = [f"MERCH-{i:04d}" for i in range(101, 165)]
    legit_senders = [f"CUST-{i:04d}" for i in range(2001, 2095)]

    legit_digits = _benford_digit_pool(146, rng)
    for i in range(146):
        day = 1 + (i % 14)
        hour = rng.choices(
            list(range(24)),
            weights=[1, 1, 1, 1, 1, 2, 4, 7, 9, 10, 10, 10, 11, 10, 9, 9, 10, 11, 10, 9, 7, 5, 3, 2],
        )[0]
        minute = rng.randint(0, 59)
        amt = _amount_with_digit(legit_digits[i], rng)
        # Occasional legitimate high-velocity/new-device edge cases create realistic FP/FN trade-off
        is_edge = i in (11, 27, 41, 58, 77, 94, 103, 129, 138)
        vel = rng.choices([1, 2, 3, 4], weights=[70, 18, 8, 4])[0] + (3 if is_edge else 0)
        new_dev = 1 if (rng.random() < 0.08 or is_edge) else 0
        ip_mis = 1 if (rng.random() < 0.05 or (is_edge and i % 2 == 1)) else 0
        fan_in = rng.choices([1, 2, 3], weights=[80, 15, 5])[0] + (1 if is_edge else 0)
        age = rng.randint(120, 2100) if not is_edge else rng.randint(18, 75)

        risk = compute_risk_score(amt, vel, new_dev, ip_mis, fan_in, hour, age)
        rows.append(
            {
                "tx_id": f"TXN-{tx_id}",
                "timestamp": f"2026-03-{day:02d} {hour:02d}:{minute:02d}",
                "hour_of_day": hour,
                "sender_acct": rng.choice(legit_senders),
                "receiver_acct": rng.choice(legit_receivers),
                "bank": rng.choice(BANKS),
                "rail": rng.choice(RAILS),
                "city": rng.choice(CITIES),
                "amount_rm": amt,
                "tx_velocity_1h": vel,
                "new_device": new_dev,
                "ip_geo_mismatch": ip_mis,
                "receiver_fan_in": fan_in,
                "account_age_days": age,
                "risk_score": risk,
                "is_fraud": 0,
                "scam_type": "Legitimate",
            }
        )
        tx_id += 1

    # 2. Inject 34 realistic Malaysian fraud transactions across 4 typologies & 3 mule rings
    mule_rings = [
        # Ring A: Major Mule Layering Hub (KL/Shah Alam) - 8 victims -> MULE-8841
        ("MULE-8841", "Mule Layering", "Maybank", "DuitNow Transfer", "Kuala Lumpur", 8, 12,
         [9850.0, 9720.0, 9940.0, 8800.0, 9650.0, 4950.0, 9890.0, 7450.0]),
        # Ring B: APK / Phishing Device Takeover - 7 victims -> MULE-7729
        ("MULE-7729", "APK Phishing Takeover", "CIMB", "FPX Online", "Shah Alam", 7, 18,
         [9980.0, 9910.0, 9480.0, 4980.0, 9760.0, 8950.0, 9890.0]),
        # Ring C: Macau / Impersonation Scam - 7 victims -> MULE-6615
        ("MULE-6615", "Macau Impersonation", "Public Bank", "DuitNow Transfer", "Johor Bahru", 7, 9,
         [18500.0, 24800.0, 14900.0, 9950.0, 19800.0, 12400.0, 9680.0]),
        # Ring D: Job-Task / E-Commerce Scam - 6 victims -> MULE-5504
        ("MULE-5504", "Job-Task Scam", "TNG eWallet", "TNG eWallet", "Pulau Pinang", 6, 24,
         [4880.0, 4920.0, 3880.0, 4960.0, 2880.0, 4850.0]),
        # Ring E: Opportunistic / Lower-signal fraud (harder edge cases for realistic ROC/PR curve)
        ("MULE-4490", "E-Commerce Mule", "RHB", "DuitNow QR", "Kota Kinabalu", 6, 52,
         [950.0, 1850.0, 2490.0, 4820.0, 3950.0, 1480.0]),
    ]

    victim_num = 9001
    for mule_acct, scam_type, bank, rail, city, fan_in, acct_age, amounts in mule_rings:
        for idx, amt in enumerate(amounts):
            day = 3 + ((victim_num + idx) % 12)
            if scam_type in ("Macau Impersonation", "APK Phishing Takeover"):
                hour = rng.choice([0, 1, 2, 3, 22, 23])
            else:
                hour = rng.randint(9, 23)
            minute = rng.randint(0, 59)

            is_stealth = (scam_type == "E-Commerce Mule" and idx < 3) or (scam_type == "Job-Task Scam" and idx == 0)
            vel = rng.randint(2, 3) if is_stealth else rng.randint(4, 9)
            new_dev = 0 if is_stealth else (1 if scam_type != "Job-Task Scam" or idx % 2 == 0 else 0)
            ip_mis = 0 if is_stealth else (1 if scam_type in ("APK Phishing Takeover", "Mule Layering") else rng.choice([0, 1]))
            eff_fan_in = 2 if is_stealth else fan_in

            risk = compute_risk_score(amt, vel, new_dev, ip_mis, eff_fan_in, hour, acct_age)
            rows.append(
                {
                    "tx_id": f"TXN-{tx_id}",
                    "timestamp": f"2026-03-{day:02d} {hour:02d}:{minute:02d}",
                    "hour_of_day": hour,
                    "sender_acct": f"VICT-{victim_num}",
                    "receiver_acct": mule_acct,
                    "bank": bank,
                    "rail": rail,
                    "city": city,
                    "amount_rm": amt,
                    "tx_velocity_1h": vel,
                    "new_device": new_dev,
                    "ip_geo_mismatch": ip_mis,
                    "receiver_fan_in": eff_fan_in,
                    "account_age_days": acct_age,
                    "risk_score": risk,
                    "is_fraud": 1,
                    "scam_type": scam_type,
                }
            )
            tx_id += 1
            victim_num += 1

    rows.sort(key=lambda r: (r["timestamp"], r["tx_id"]))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(rows[0].keys())
    with open(out_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    return rows


if __name__ == "__main__":
    data = generate_dataset()
    fraud_n = sum(1 for r in data if r["is_fraud"] == 1)
    print(f"Generated {len(data)} rows ({fraud_n} fraud, {len(data) - fraud_n} legit) -> {OUT_CSV}")

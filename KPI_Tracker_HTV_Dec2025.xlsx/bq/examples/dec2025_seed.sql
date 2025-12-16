-- Example seed data to reproduce the Dec 2025 sheet configuration.
-- Replace `YOUR_PROJECT.YOUR_DATASET` before running.

-- 1) Global targets (from `Paramètres.html`)
INSERT INTO `YOUR_PROJECT.YOUR_DATASET.kpi_targets_global` (
  period_month,
  campaign_start,
  campaign_end,
  activations_target,
  clients_target,
  ratio_target,
  mix_new_sales_target,
  mix_upgrade_upsale_target,
  mix_winback_target
)
VALUES (
  DATE '2025-12-01',
  DATE '2025-12-01',
  DATE '2025-12-31',
  1200,
  600,
  2.0,
  0.80,
  0.15,
  0.05
);

-- 2) Weekly plan (from `Dashboard.html` / “PROGRESSION HEBDOMADAIRE”)
INSERT INTO `YOUR_PROJECT.YOUR_DATASET.kpi_targets_weekly` (
  period_month,
  week_label,
  week_start,
  week_end,
  target_activations
)
VALUES
  (DATE '2025-12-01', 'S1', DATE '2025-12-01', DATE '2025-12-07', 240),
  (DATE '2025-12-01', 'S2', DATE '2025-12-08', DATE '2025-12-14', 300),
  (DATE '2025-12-01', 'S3', DATE '2025-12-15', DATE '2025-12-21', 360),
  (DATE '2025-12-01', 'S4', DATE '2025-12-22', DATE '2025-12-31', 300);

-- 3) Daily pacing table (choose your pacing rule)
-- This generates an even month distribution that sums exactly to 1200.
INSERT INTO `YOUR_PROJECT.YOUR_DATASET.kpi_targets_daily` (
  date,
  period_month,
  week_label,
  target_daily_activations,
  target_cumul_activations
)
WITH params AS (
  SELECT
    DATE '2025-12-01' AS period_month,
    1200 AS activations_target
),
calendar AS (
  SELECT
    d AS date,
    p.period_month,
    DATE_SUB(DATE_ADD(p.period_month, INTERVAL 1 MONTH), INTERVAL 1 DAY) AS month_end,
    p.activations_target
  FROM params p, UNNEST(GENERATE_DATE_ARRAY(p.period_month, DATE_SUB(DATE_ADD(p.period_month, INTERVAL 1 MONTH), INTERVAL 1 DAY))) AS d
),
indexed AS (
  SELECT
    date,
    period_month,
    activations_target,
    ROW_NUMBER() OVER (PARTITION BY period_month ORDER BY date) AS day_index,
    DATE_DIFF(month_end, period_month, DAY) + 1 AS days_in_month
  FROM calendar
),
alloc AS (
  SELECT
    date,
    period_month,
    CASE
      WHEN date BETWEEN DATE '2025-12-01' AND DATE '2025-12-07' THEN 'S1'
      WHEN date BETWEEN DATE '2025-12-08' AND DATE '2025-12-14' THEN 'S2'
      WHEN date BETWEEN DATE '2025-12-15' AND DATE '2025-12-21' THEN 'S3'
      WHEN date BETWEEN DATE '2025-12-22' AND DATE '2025-12-31' THEN 'S4'
      ELSE NULL
    END AS week_label,
    (DIV(activations_target, days_in_month) + IF(day_index <= MOD(activations_target, days_in_month), 1, 0)) AS target_daily_activations
  FROM indexed
),
with_cumul AS (
  SELECT
    *,
    SUM(target_daily_activations) OVER (PARTITION BY period_month ORDER BY date) AS target_cumul_activations
  FROM alloc
)
SELECT
  date,
  period_month,
  week_label,
  target_daily_activations,
  target_cumul_activations
FROM with_cumul;

-- 4) Alert threshold bands (from `Alertes.html`)
-- Percent-type indicators use decimals (e.g., 0.90 = 90%).
-- Run this once, or clear/merge in your own deployment process.
INSERT INTO `YOUR_PROJECT.YOUR_DATASET.alert_threshold_bands` (
  indicator, band_color, min_value, max_value, min_inclusive, max_inclusive
)
VALUES
  -- % Atteinte Global
  ('% Atteinte Global', 'GREEN', 0.90, NULL, TRUE, TRUE),
  ('% Atteinte Global', 'YELLOW', 0.75, 0.90, TRUE, FALSE),
  ('% Atteinte Global', 'RED', NULL, 0.75, TRUE, FALSE),

  -- Mix New Sales
  ('Mix New Sales', 'GREEN', 0.78, 0.82, TRUE, TRUE),
  ('Mix New Sales', 'YELLOW', 0.75, 0.77, TRUE, TRUE),
  ('Mix New Sales', 'YELLOW', 0.83, 0.85, TRUE, TRUE),
  ('Mix New Sales', 'RED', NULL, 0.75, TRUE, FALSE),
  ('Mix New Sales', 'RED', 0.85, NULL, FALSE, TRUE),

  -- Mix Upgrade/Upsale
  ('Mix Upgrade/Upsale', 'GREEN', 0.13, 0.17, TRUE, TRUE),
  ('Mix Upgrade/Upsale', 'YELLOW', 0.10, 0.12, TRUE, TRUE),
  ('Mix Upgrade/Upsale', 'YELLOW', 0.18, 0.20, TRUE, TRUE),
  ('Mix Upgrade/Upsale', 'RED', NULL, 0.10, TRUE, FALSE),
  ('Mix Upgrade/Upsale', 'RED', 0.20, NULL, FALSE, TRUE),

  -- Mix Winback
  ('Mix Winback', 'GREEN', 0.03, 0.07, TRUE, TRUE),
  ('Mix Winback', 'YELLOW', 0.02, 0.03, TRUE, TRUE),
  ('Mix Winback', 'YELLOW', 0.07, 0.08, TRUE, TRUE),
  ('Mix Winback', 'RED', NULL, 0.02, TRUE, FALSE),
  ('Mix Winback', 'RED', 0.08, NULL, FALSE, TRUE),

  -- Top POS (Access HQ)
  ('Top POS (Access HQ)', 'GREEN', 0.90, NULL, TRUE, TRUE),
  ('Top POS (Access HQ)', 'YELLOW', 0.75, 0.90, TRUE, FALSE),
  ('Top POS (Access HQ)', 'RED', NULL, 0.75, TRUE, FALSE),

  -- Ratio Client/Services
  ('Ratio Client/Services', 'GREEN', 1.80, 2.20, TRUE, TRUE),
  ('Ratio Client/Services', 'YELLOW', 1.50, 1.80, TRUE, FALSE),
  ('Ratio Client/Services', 'YELLOW', 2.20, 2.50, FALSE, TRUE),
  ('Ratio Client/Services', 'RED', NULL, 1.50, TRUE, FALSE),
  ('Ratio Client/Services', 'RED', 2.50, NULL, FALSE, TRUE);

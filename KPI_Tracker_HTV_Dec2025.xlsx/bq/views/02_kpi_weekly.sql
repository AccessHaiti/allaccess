CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_weekly` AS
WITH targets AS (
  SELECT
    period_month,
    week_label,
    week_start,
    week_end,
    target_activations AS objectif
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_weekly`
),
actuals AS (
  SELECT
    t.period_month,
    t.week_label,
    SUM(d.total_jour) AS realise
  FROM targets t
  LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.kpi_daily` d
    ON d.period_month = t.period_month
   AND d.date BETWEEN t.week_start AND t.week_end
  GROUP BY t.period_month, t.week_label
),
combined AS (
  SELECT
    t.period_month,
    t.week_label,
    TRIM(FORMAT_DATE('%e', t.week_start)) || '-' || TRIM(FORMAT_DATE('%e %b', t.week_end)) AS dates_label,
    t.objectif,
    COALESCE(a.realise, 0) AS realise
  FROM targets t
  LEFT JOIN actuals a USING (period_month, week_label)
),
with_cumul AS (
  SELECT
    *,
    SUM(objectif) OVER (PARTITION BY period_month ORDER BY week_label) AS cumul_obj,
    SUM(realise) OVER (PARTITION BY period_month ORDER BY week_label) AS cumul_reel
  FROM combined
)
SELECT
  period_month,
  week_label,
  dates_label,
  objectif,
  realise,
  SAFE_DIVIDE(realise, objectif) AS pct_atteinte,
  cumul_obj,
  cumul_reel,
  SAFE_DIVIDE(cumul_reel, cumul_obj) AS pct_cumul
FROM with_cumul
ORDER BY period_month, week_label;

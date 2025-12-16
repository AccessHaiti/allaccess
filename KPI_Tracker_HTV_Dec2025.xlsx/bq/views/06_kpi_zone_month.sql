CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_zone_month` AS
WITH base AS (
  SELECT
    DATE_TRUNC(f.activation_date, MONTH) AS period_month,
    dp.zone_id,
    COUNT(*) AS activations
  FROM `YOUR_PROJECT.YOUR_DATASET.fact_activations` f
  LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.dim_pos` dp USING (pos_id)
  GROUP BY 1, 2
),
targets AS (
  SELECT
    period_month,
    zone_id,
    activations_target AS objectif
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_by_zone`
)
SELECT
  b.period_month,
  b.zone_id,
  dz.zone_name AS zone,
  t.objectif,
  b.activations AS realise,
  SAFE_DIVIDE(b.activations, t.objectif) AS pct_atteinte,
  (b.activations - t.objectif) AS ecart
FROM base b
LEFT JOIN targets t USING (period_month, zone_id)
LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.dim_zone` dz USING (zone_id);


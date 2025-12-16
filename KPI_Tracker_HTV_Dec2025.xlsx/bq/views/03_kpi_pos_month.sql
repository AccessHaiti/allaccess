CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_pos_month` AS
WITH base AS (
  SELECT
    DATE_TRUNC(activation_date, MONTH) AS period_month,
    pos_id,
    sale_type,
    COUNT(*) AS activations
  FROM `YOUR_PROJECT.YOUR_DATASET.fact_activations`
  GROUP BY 1, 2, 3
),
pivoted AS (
  SELECT
    period_month,
    pos_id,
    SUM(IF(sale_type = 'NEW_SALE', activations, 0)) AS new_sales,
    SUM(IF(sale_type = 'UPGRADE', activations, 0)) AS upgrade,
    SUM(IF(sale_type = 'UPSALE', activations, 0)) AS upsale,
    SUM(IF(sale_type = 'WINBACK', activations, 0)) AS winback,
    SUM(activations) AS total
  FROM base
  GROUP BY 1, 2
),
targets AS (
  SELECT
    period_month,
    pos_id,
    activations_target AS objectif
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_by_pos`
)
SELECT
  p.period_month,
  p.pos_id,
  dp.pos_name AS pos,
  t.objectif,
  p.new_sales,
  p.upgrade,
  p.upsale,
  p.winback,
  p.total,
  SAFE_DIVIDE(p.total, t.objectif) AS pct_atteinte,
  (p.total - t.objectif) AS ecart
FROM pivoted p
LEFT JOIN targets t USING (period_month, pos_id)
LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.dim_pos` dp USING (pos_id);


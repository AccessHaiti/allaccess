-- Matches the current sheet snapshot (Upsale excluded).
CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_seller_month` AS
WITH base AS (
  SELECT
    DATE_TRUNC(activation_date, MONTH) AS period_month,
    seller_id,
    sale_type,
    COUNT(*) AS activations
  FROM `YOUR_PROJECT.YOUR_DATASET.fact_activations`
  WHERE sale_type IN ('NEW_SALE', 'UPGRADE', 'WINBACK')
  GROUP BY 1, 2, 3
),
pivoted AS (
  SELECT
    period_month,
    seller_id,
    SUM(IF(sale_type = 'NEW_SALE', activations, 0)) AS new_sales,
    SUM(IF(sale_type = 'UPGRADE', activations, 0)) AS upgrade,
    SUM(IF(sale_type = 'WINBACK', activations, 0)) AS winback,
    SUM(activations) AS total
  FROM base
  GROUP BY 1, 2
),
targets AS (
  SELECT
    period_month,
    seller_id,
    activations_target AS objectif
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_by_seller`
)
SELECT
  p.period_month,
  p.seller_id,
  ds.seller_name AS vendeur,
  ds.pos_id,
  t.objectif,
  p.new_sales,
  p.upgrade,
  p.winback,
  p.total,
  SAFE_DIVIDE(p.total, t.objectif) AS pct_atteinte,
  (p.total - t.objectif) AS ecart
FROM pivoted p
LEFT JOIN targets t USING (period_month, seller_id)
LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.dim_seller` ds USING (seller_id);


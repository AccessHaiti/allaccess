-- Matches the current sheet snapshot (Upsale excluded).
CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_service_month` AS
WITH base AS (
  SELECT
    DATE_TRUNC(activation_date, MONTH) AS period_month,
    service_id,
    sale_type,
    COUNT(*) AS activations
  FROM `YOUR_PROJECT.YOUR_DATASET.fact_activations`
  WHERE sale_type IN ('NEW_SALE', 'UPGRADE', 'WINBACK')
  GROUP BY 1, 2, 3
),
pivoted AS (
  SELECT
    period_month,
    service_id,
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
    service_id,
    activations_target AS objectif
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_by_service`
)
SELECT
  p.period_month,
  p.service_id,
  ds.service_name AS service,
  ds.category,
  t.objectif,
  p.new_sales,
  p.upgrade,
  p.winback,
  p.total,
  SAFE_DIVIDE(p.total, t.objectif) AS pct_atteinte,
  (p.total - t.objectif) AS ecart
FROM pivoted p
LEFT JOIN targets t USING (period_month, service_id)
LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.dim_service` ds USING (service_id);


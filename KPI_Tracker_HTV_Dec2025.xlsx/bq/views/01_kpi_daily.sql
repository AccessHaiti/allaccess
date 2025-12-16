CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_daily` AS
WITH calendar AS (
  SELECT
    date,
    period_month,
    week_label,
    target_daily_activations,
    target_cumul_activations AS obj_cumul
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_daily`
),
actuals AS (
  SELECT
    activation_date AS date,
    SUM(IF(sale_type = 'NEW_SALE', 1, 0)) AS new_sales,
    SUM(IF(sale_type = 'UPGRADE', 1, 0)) AS upgrade,
    SUM(IF(sale_type = 'UPSALE', 1, 0)) AS upsale,
    SUM(IF(sale_type = 'WINBACK', 1, 0)) AS winback,
    COUNT(1) AS total_jour,
    COUNT(DISTINCT customer_id) AS clients
  FROM `YOUR_PROJECT.YOUR_DATASET.fact_activations`
  GROUP BY activation_date
),
joined AS (
  SELECT
    c.date,
    c.period_month,
    c.week_label,
    COALESCE(a.new_sales, 0) AS new_sales,
    COALESCE(a.upgrade, 0) AS upgrade,
    COALESCE(a.upsale, 0) AS upsale,
    COALESCE(a.winback, 0) AS winback,
    COALESCE(a.total_jour, 0) AS total_jour,
    COALESCE(a.clients, 0) AS clients,
    c.obj_cumul
  FROM calendar c
  LEFT JOIN actuals a USING (date)
),
with_cumul AS (
  SELECT
    *,
    SUM(total_jour) OVER (PARTITION BY period_month ORDER BY date) AS cumul
  FROM joined
)
SELECT
  date,
  CASE EXTRACT(DAYOFWEEK FROM date)
    WHEN 1 THEN 'Dim'
    WHEN 2 THEN 'Lun'
    WHEN 3 THEN 'Mar'
    WHEN 4 THEN 'Mer'
    WHEN 5 THEN 'Jeu'
    WHEN 6 THEN 'Ven'
    WHEN 7 THEN 'Sam'
  END AS jour,
  new_sales,
  upgrade,
  upsale,
  winback,
  total_jour,
  cumul,
  obj_cumul,
  (cumul - obj_cumul) AS ecart,
  SAFE_DIVIDE(cumul, obj_cumul) AS pct_atteinte,
  clients,
  SAFE_DIVIDE(total_jour, clients) AS ratio
FROM with_cumul
ORDER BY date;


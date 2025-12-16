CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_dashboard` AS
WITH targets AS (
  SELECT
    period_month,
    activations_target,
    clients_target,
    ratio_target,
    mix_new_sales_target,
    mix_upgrade_upsale_target,
    mix_winback_target
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_targets_global`
),
actuals AS (
  SELECT
    DATE_TRUNC(activation_date, MONTH) AS period_month,
    COUNT(*) AS activations,
    SUM(IF(sale_type = 'NEW_SALE', 1, 0)) AS new_sales,
    SUM(IF(sale_type = 'UPGRADE', 1, 0)) AS upgrade,
    SUM(IF(sale_type = 'UPSALE', 1, 0)) AS upsale,
    SUM(IF(sale_type = 'WINBACK', 1, 0)) AS winback,
    COUNT(DISTINCT customer_id) AS clients_distinct
  FROM `YOUR_PROJECT.YOUR_DATASET.fact_activations`
  GROUP BY 1
),
joined AS (
  SELECT
    t.*,
    COALESCE(a.activations, 0) AS activations,
    COALESCE(a.new_sales, 0) AS new_sales,
    COALESCE(a.upgrade, 0) AS upgrade,
    COALESCE(a.upsale, 0) AS upsale,
    COALESCE(a.winback, 0) AS winback,
    COALESCE(a.clients_distinct, 0) AS clients
  FROM targets t
  LEFT JOIN actuals a USING (period_month)
)
SELECT
  period_month,
  activations_target AS objectif_total_activations,
  activations AS realise_total_activations,
  (activations - activations_target) AS ecart_total_activations,
  SAFE_DIVIDE(activations, activations_target) AS pct_atteinte_global,

  CAST(ROUND(activations_target * mix_new_sales_target) AS INT64) AS objectif_new_sales,
  new_sales AS realise_new_sales,
  SAFE_DIVIDE(new_sales, activations_target * mix_new_sales_target) AS pct_atteinte_new_sales,

  CAST(ROUND(activations_target * mix_upgrade_upsale_target) AS INT64) AS objectif_upgrade_upsale,
  (upgrade + upsale) AS realise_upgrade_upsale,
  SAFE_DIVIDE(upgrade + upsale, activations_target * mix_upgrade_upsale_target) AS pct_atteinte_upgrade_upsale,

  CAST(ROUND(activations_target * mix_winback_target) AS INT64) AS objectif_winback,
  winback AS realise_winback,
  SAFE_DIVIDE(winback, activations_target * mix_winback_target) AS pct_atteinte_winback,

  clients_target AS objectif_clients,
  clients AS realise_clients_distinct,
  SAFE_DIVIDE(clients, clients_target) AS pct_atteinte_clients,

  SAFE_DIVIDE(activations, clients) AS ratio_services_par_client,

  SAFE_DIVIDE(new_sales, activations) AS mix_new_sales,
  SAFE_DIVIDE(upgrade + upsale, activations) AS mix_upgrade_upsale,
  SAFE_DIVIDE(winback, activations) AS mix_winback
FROM joined;


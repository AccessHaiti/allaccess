CREATE OR REPLACE VIEW `YOUR_PROJECT.YOUR_DATASET.kpi_alert_status` AS
WITH dashboard AS (
  SELECT * FROM `YOUR_PROJECT.YOUR_DATASET.kpi_dashboard`
),
top_pos AS (
  -- Replace the POS selector with a stable `pos_id` in production.
  SELECT
    period_month,
    SAFE_DIVIDE(total, objectif) AS top_pos_pct_atteinte
  FROM `YOUR_PROJECT.YOUR_DATASET.kpi_pos_month`
  WHERE pos = 'Access Haiti HQ'
),
indicators AS (
  SELECT period_month, '% Atteinte Global' AS indicator, pct_atteinte_global AS value FROM dashboard
  UNION ALL
  SELECT period_month, 'Mix New Sales', mix_new_sales AS value FROM dashboard
  UNION ALL
  SELECT period_month, 'Mix Upgrade/Upsale', mix_upgrade_upsale AS value FROM dashboard
  UNION ALL
  SELECT period_month, 'Mix Winback', mix_winback AS value FROM dashboard
  UNION ALL
  SELECT period_month, 'Top POS (Access HQ)', top_pos_pct_atteinte AS value FROM top_pos
  UNION ALL
  SELECT period_month, 'Ratio Client/Services', ratio_services_par_client AS value FROM dashboard
),
band_matches AS (
  SELECT
    i.period_month,
    i.indicator,
    i.value,
    b.band_color
  FROM indicators i
  LEFT JOIN `YOUR_PROJECT.YOUR_DATASET.alert_threshold_bands` b
    ON b.indicator = i.indicator
   AND (
     b.min_value IS NULL
     OR (b.min_inclusive AND i.value >= b.min_value)
     OR (NOT b.min_inclusive AND i.value > b.min_value)
   )
   AND (
     b.max_value IS NULL
     OR (b.max_inclusive AND i.value <= b.max_value)
     OR (NOT b.max_inclusive AND i.value < b.max_value)
   )
),
ranked AS (
  SELECT
    period_month,
    indicator,
    value,
    band_color,
    ROW_NUMBER() OVER (
      PARTITION BY period_month, indicator
      ORDER BY CASE band_color WHEN 'GREEN' THEN 1 WHEN 'YELLOW' THEN 2 WHEN 'RED' THEN 3 ELSE 99 END
    ) AS band_rank
  FROM band_matches
)
SELECT
  period_month,
  indicator,
  value,
  IFNULL(band_color, 'UNKNOWN') AS band_color
FROM ranked
WHERE band_rank = 1;

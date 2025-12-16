-- One row per activation event (the atomic KPI fact).
CREATE TABLE IF NOT EXISTS `YOUR_PROJECT.YOUR_DATASET.fact_activations` (
  activation_id STRING,
  activation_ts TIMESTAMP,
  activation_date DATE,
  sale_type STRING, -- NEW_SALE | UPGRADE | UPSALE | WINBACK
  customer_id STRING,
  service_id STRING,
  pos_id STRING,
  seller_id STRING
)
PARTITION BY activation_date
CLUSTER BY sale_type, pos_id, service_id, seller_id;


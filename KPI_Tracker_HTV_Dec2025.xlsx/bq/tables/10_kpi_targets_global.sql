-- One row per campaign month.
CREATE TABLE IF NOT EXISTS `YOUR_PROJECT.YOUR_DATASET.kpi_targets_global` (
  period_month DATE, -- first day of month
  campaign_start DATE,
  campaign_end DATE,
  activations_target INT64,
  clients_target INT64,
  ratio_target FLOAT64,
  mix_new_sales_target FLOAT64, -- decimal (0.80)
  mix_upgrade_upsale_target FLOAT64, -- decimal (0.15)
  mix_winback_target FLOAT64 -- decimal (0.05)
);


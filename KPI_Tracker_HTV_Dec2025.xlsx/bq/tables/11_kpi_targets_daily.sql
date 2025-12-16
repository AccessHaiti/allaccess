-- Daily pacing table (authoritative date series + cumulative target).
CREATE TABLE IF NOT EXISTS `YOUR_PROJECT.YOUR_DATASET.kpi_targets_daily` (
  date DATE,
  period_month DATE,
  week_label STRING, -- S1..S4 (optional)
  target_daily_activations INT64,
  target_cumul_activations INT64
);


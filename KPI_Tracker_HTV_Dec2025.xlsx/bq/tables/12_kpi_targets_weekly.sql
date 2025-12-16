-- Weekly plan table (matches the Dashboard S1..S4 block).
CREATE TABLE IF NOT EXISTS `YOUR_PROJECT.YOUR_DATASET.kpi_targets_weekly` (
  period_month DATE,
  week_label STRING, -- S1..S4
  week_start DATE,
  week_end DATE,
  target_activations INT64
);


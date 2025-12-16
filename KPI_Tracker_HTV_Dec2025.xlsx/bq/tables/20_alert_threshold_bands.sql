-- Multiple rows per indicator are allowed (to model OR bands).
-- Store percentage thresholds as decimals (e.g. 0.90 for 90%).
CREATE TABLE IF NOT EXISTS `YOUR_PROJECT.YOUR_DATASET.alert_threshold_bands` (
  indicator STRING,
  band_color STRING, -- GREEN | YELLOW | RED
  min_value FLOAT64, -- nullable
  max_value FLOAT64, -- nullable
  min_inclusive BOOL,
  max_inclusive BOOL
);


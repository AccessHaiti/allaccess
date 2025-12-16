# BigQuery integration (templates)

These files are **templates** to help rebuild the current KPI tracker on BigQuery.

## How to use

1) Replace `YOUR_PROJECT.YOUR_DATASET` in all SQL files.
2) Run the `bq/tables/*.sql` files first (tables).
3) Run the `bq/views/*.sql` files next (views).

## Assumptions (align with the current tabs)

- Base grain is **one activation event** (`fact_activations`), with a `sale_type`:
  - `NEW_SALE`, `UPGRADE`, `UPSALE`, `WINBACK`
- `Suivi_Quotidien` is driven from `kpi_daily` (daily date series + actuals + cumulative + targets).
- `Suivi_POS` is driven from `kpi_pos_month` (includes upsales).
- `Suivi_Services` and `Suivi_Vendeurs` templates exclude upsales by default (matches the current sheet snapshot).
- Target pacing is injected via `kpi_targets_daily` / `kpi_targets_weekly` (so you can choose calendar-day vs working-day vs custom weekly pacing without changing KPI logic).

## Notes

- For percentage indicators in alerts, store values as **decimals** (e.g. 90% → `0.90`).
- The current `Alertes.html` mix/ratio “Valeur Actuelle” are `0` due to spreadsheet inconsistencies; the BigQuery model computes them directly from facts.


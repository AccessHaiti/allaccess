# HTV Sales KPI Tracker (Dec 2025) — Pages, KPIs, and Data Flow

This folder is a **static HTML export** of a spreadsheet-like KPI tracker (each `*.html` file corresponds to a “tab”). There is **no live data connection yet**; all numbers are “snapshot” values embedded in the HTML tables.

The goal is to replace the manual/static data with **BigQuery-backed data**, keep the same KPI logic, and add:
- Dashboards (visual KPIs + drilldowns)
- Alerts (thresholds + escalation rules)
- AI analytics & recommendations
- A query bot (natural language → governed KPI answers)

## 1) Page inventory (what each page contains)

### `Paramètres.html` (Parameters / references)
Purpose: single place for **targets** and **time boundaries** used everywhere else.

Key fields (current values):
- `Objectif Total Activations`: `1200`
- `Objectif Clients`: `600`
- `Ratio Client/Services Cible`: `2` (services per client)
- Mix targets: `New Sales 80%`, `Upgrade/Upsale 15%`, `Winback 5%`
- Key dates: start/end of S1/S2/S3 + end of campaign

### `Suivi_Quotidien.html` (Daily activations tracking)
Purpose: the **core fact table** of the tracker; everything else can be derived from this grain.

Columns:
- `Date`, `Jour`
- `New Sales`, `Upgrade`, `Upsale`, `Winback`
- `Total Jour` (sum of the 4 types)
- `Cumul` (running total of `Total Jour`)
- `Obj Cumul` (running target to date)
- `Écart` (`Cumul - Obj Cumul`)
- `% Atteinte` (`Cumul / Obj Cumul`)
- `Clients` (daily clients count)
- `Ratio` (`Total Jour / Clients`) → services per client

Observed totals (from the `TOTAL` row):
- `New Sales 185`, `Upgrade 11`, `Upsale 39`, `Winback 71`, `Total 306`
- `Clients 200`, `Ratio 1.53` (because `306 / 200 = 1.53`)

### `Suivi_Services.html` (Service / plan breakdown)
Purpose: breakdown of activations by **service plan** and **category**.

Columns:
- `Service`, `Catégorie`, `Objectif`
- `New Sales`, `Upgrade`, `Winback`, `Total`
- `% Atteinte`, `Écart`, `Statut`

Important: this page **does not include `Upsale`**; its “TOTAL GÉNÉRAL” is `185 + 11 + 71 = 267` (i.e., daily total **excluding** upsales).

### `Suivi_POS.html` (Point-of-sale breakdown)
Purpose: breakdown of activations by **POS** (point of sale).

Columns:
- `POS`, `Objectif`
- `New Sales`, `Upgrade`, `Upsale`, `Winback`, `Total`
- `% Atteinte`, `Écart`, `Tendance`, `Statut`

Observed totals:
- `TOTAL` row matches `Suivi_Quotidien.html` totals: `185 / 11 / 39 / 71 / 306`.

### `Suivi_Vendeurs.html` (Seller breakdown)
Purpose: breakdown of activations by **seller** and POS.

Columns:
- `Vendeur`, `POS`, `Objectif`
- `New Sales`, `Upgrade`, `Winback`, `Total`
- `% Atteinte`, `Écart`, `Rang`, `Statut`

Note: values are currently `0` (likely a template / not filled yet).

### `Suivi_Zones.html` (Geographic zone breakdown)
Purpose: breakdown of total activations by **zone**.

Columns:
- `Zone`, `Priorité` (stars)
- `Objectif`, `Réalisé`, `% Atteinte`, `Écart`
- `% du Total`, `Contribution`, `Statut`

Note: `Réalisé` is currently `0` everywhere (likely a template / not filled yet).

### `Dashboard.html` (Executive KPI dashboard)
Purpose: monthly executive view with three blocks:
1) **Indicateurs clés** (KPIs vs targets)
2) **Suivi du mix** (mix vs target mix)
3) **Progression hebdomadaire** (week-by-week plan vs actual)

KPIs shown:
- `Total Activations`, `New Sales`, `Upgrade/Upsale`, `Winback`, `Clients Acquis`

Weekly plan (targets sum to `1200`):
- S1 `240`, S2 `300`, S3 `360`, S4 `300`

### `Alertes.html` (Alert system)
Purpose: defines:
- **Thresholds** (green/yellow/red bands) for a small set of “headline” indicators
- **Escalation procedure** (yellow/red/critical rules + owners + SLA)

Indicators monitored:
- `% Atteinte Global`
- Mix: `New Sales`, `Upgrade/Upsale`, `Winback`
- `Top POS (Access HQ)` attainment
- `Ratio Client/Services`

## 2) How pages connect (logical dependencies)

Think of the tracker as:

1) **Targets/config** (from `Paramètres.html` + per-dimension objectives embedded in other tabs)
2) **Facts** (daily activations + client counts in `Suivi_Quotidien.html`)
3) **Aggregations** (POS/service/seller/zone rollups)
4) **Presentation** (`Dashboard.html` and `Alertes.html`)

Dependency diagram (intended logic):

`Paramètres.html`
  → targets for: Dashboard KPIs, Mix targets, campaign dates
  → target logic for: `Obj Cumul`, weekly plan labels

`Suivi_Quotidien.html`  (core facts)
  → `Dashboard.html` (KPIs + weekly progression + clients + ratio)
  → `Alertes.html` (global attainment + mix + ratio)

`Suivi_POS.html`
  → `Alertes.html` (“Top POS (Access HQ)” attainment)
  → `Dashboard.html` (optional drilldown)

`Suivi_Services.html`, `Suivi_Vendeurs.html`, `Suivi_Zones.html`
  → drilldowns / diagnostics behind the Dashboard + AI suggestions

## 3) KPI definitions (as inferred from the sheets)

- **Total Activations (MTD)**: `SUM(Total Jour)` over the campaign period.
- **New Sales / Upgrade / Upsale / Winback**: counts of activations split by `sale_type`.
- **Upgrade/Upsale (Dashboard KPI)**: `Upgrade + Upsale`.
- **Clients Acquis**: shown as `200` in the daily total. In BigQuery, confirm whether this is:
  - distinct customers across the whole period (recommended), or
  - sum of daily distinct customers (only correct if a customer appears once in the month).
- **Ratio Client/Services**: `Total Activations / Clients` (services per client).
- **Weekly progression**: sum daily totals per week window (S1/S2/S3/S4), with week targets from the dashboard plan.

## 4) Important inconsistencies to resolve before BigQuery migration

These affect correct alerting and mix calculations:

- `Dashboard.html` shows `Total Activations` realized as `0`, but `Suivi_Quotidien.html` and `Suivi_POS.html` show `306`. This makes the dashboard mix `%` and `Alertes.html` mix values show `0.0%`.
- `Alertes.html` shows `Ratio Client/Services` current value as `0`, but `Suivi_Quotidien.html` total ratio is `1.53` (`306/200`).
- `Suivi_Services.html` excludes `Upsale` entirely (totals are `267` vs daily `306`). Confirm whether upsales should be attributed to services (and how), or treated separately.
- Objective allocation differs by dimension in the current snapshot:
  - Zones objectives sum to `1200` (full allocation).
  - POS objectives sum to `608` (only 7 POS have targets).
  - Seller objectives sum to `496` (partial allocation).
  - Service objectives sum to `915` (partial allocation).
- `Obj Cumul` in `Suivi_Quotidien.html` reaches `1209` on `31/12` (while total objective is `1200`). Confirm the intended daily target distribution (calendar days vs working days vs custom weekly plan).

## 5) BigQuery mapping (recommended model)

To reproduce these tabs in a robust way, the cleanest approach is:

### Raw fact table (events)
`fact_activations` (partition by `activation_date`)
- `activation_id` (unique)
- `activation_ts`, `activation_date`
- `sale_type` (`NEW_SALE`, `UPGRADE`, `UPSALE`, `WINBACK`)
- `customer_id`
- `service_id` (plan)
- `pos_id`
- `seller_id`
- (optional) `zone_id` (or derive via POS → zone)

### Dimensions
- `dim_service(service_id, service_name, category)`
- `dim_pos(pos_id, pos_name, zone_id, …)`
- `dim_seller(seller_id, seller_name, pos_id, …)`
- `dim_zone(zone_id, zone_name, priority, …)`

### Targets/config tables
Store what is currently hard-coded in the sheets:
- `kpi_targets_global(period_month, activations_target, clients_target, ratio_target, mix_targets…)`
- `kpi_targets_by_pos(period_month, pos_id, activations_target)`
- `kpi_targets_by_zone(period_month, zone_id, activations_target)`
- `kpi_targets_by_service(period_month, service_id, activations_target)`
- `kpi_targets_by_seller(period_month, seller_id, activations_target)`
- `alert_thresholds(indicator, green_band, yellow_band, red_band, …)`

### KPI views (semantic layer)
Build views/tables that directly match each tab:
- `kpi_daily` (drives `Suivi_Quotidien`)
- `kpi_weekly` (drives dashboard weekly progression)
- `kpi_pos_month` (drives `Suivi_POS`)
- `kpi_service_month` (drives `Suivi_Services`)
- `kpi_zone_month` (drives `Suivi_Zones`)
- `kpi_seller_month` (drives `Suivi_Vendeurs`)
- `kpi_dashboard` (drives headline indicators + mix)
- `kpi_alert_status` (evaluates thresholds + keeps history for “3 days / 5 days” rules)

## 6) What I still need from you (to lock definitions)

1) Source of truth for “clients acquis”: distinct monthly customers or sum of daily?
2) Exact rules to classify an activation as `New Sale / Upgrade / Upsale / Winback`.
3) Whether `Upsale` should be attributed to a specific service plan (and seller/POS/zone) in all drilldowns.
4) Which target distribution is authoritative for daily pacing: calendar-day `Obj Cumul`, working-day pacing, or the weekly plan (S1..S4).
5) Preferred dashboard stack: Looker Studio / Looker / Power BI / custom web app (React/Next.js).


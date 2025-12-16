# Dashboards & Alerting — proposed spec (BigQuery-backed)

This is a practical mapping from the current tabs (`*.html`) to a BigQuery-driven dashboard + alerting system.

## Dashboard pages (recommended)

### 1) Executive dashboard (maps to `Dashboard.html`)
Data source: `bq/views/10_kpi_dashboard.sql` + `bq/views/02_kpi_weekly.sql` + `bq/views/01_kpi_daily.sql`

Widgets:
- KPI cards: total activations, new sales, upgrade/upsale, winback, clients, ratio services/client
- Mix: donut/stacked bar (actual mix vs target mix)
- Pace chart: cumulative actual vs cumulative target (`kpi_daily.cumul` vs `kpi_daily.obj_cumul`)
- Weekly progression: bars for S1..S4 (`kpi_weekly`)
- “What’s driving the gap?”: top POS / services / sellers contributing to shortfall (ranked tables)

Filters:
- Period (month / custom date range)
- POS / zone / seller / service category
- Sale type (new/upgrade/upsale/winback)

### 2) POS performance (maps to `Suivi_POS.html`)
Data source: `bq/views/03_kpi_pos_month.sql` (+ optional daily drill via `kpi_daily` filtered by POS)

Widgets:
- POS table: objective, actual, % attainment, gap, breakdown by sale type
- Trend: last 7 days vs previous 7 days (optional derived metric)
- Drilldowns: click a POS → show sellers + services performance within that POS

### 3) Service / plan performance (maps to `Suivi_Services.html`)
Data source: `bq/views/04_kpi_service_month.sql`

Widgets:
- Category rollups (TV/LTE/AirFiber/Fiber)
- Top/bottom services vs target
- Contribution to total activations (share)

### 4) Seller performance (maps to `Suivi_Vendeurs.html`)
Data source: `bq/views/05_kpi_seller_month.sql`

Widgets:
- Seller ranking table, with POS context and objectives
- Drilldown per seller: daily trend + service mix

### 5) Zone performance (maps to `Suivi_Zones.html`)
Data source: `bq/views/06_kpi_zone_month.sql`

Widgets:
- Zone attainment table
- Optional map view (if you have geo coordinates per zone/POS)

### 6) Alerts center (maps to `Alertes.html`)
Data source: `bq/views/20_kpi_alert_status.sql`

Widgets:
- Current indicator status (green/yellow/red) + value + threshold band
- Open incidents (escalated alerts) + owner + SLA + notes

## Alerting flow (recommended implementation)

### A) Compute alert status (scheduled)
1) A scheduled job (hourly or daily) computes indicator values and bands.
2) Results are written to a history table, e.g.:
   - `alerts_indicator_daily(period_month, run_ts, indicator, value, band_color)`

### B) Detect escalation conditions (stateful)
Use the `PROCÉDURE D'ESCALADE` rules from `Alertes.html`:
- Yellow: “gap >10% for 3 days”
- Red: “gap >20% for 5 days”
- Critical: “gap >30% or stock block”

Implementation pattern:
- Store daily KPI deltas (e.g. `% gap = 1 - pct_atteinte_global`) per day.
- Use window functions to compute consecutive-day streaks per indicator.
- When a streak crosses a threshold, emit an `alert_event` row:
  - `alert_events(event_id, created_ts, indicator, severity, owner, sla_hours, summary, recommended_action, status)`

### C) Notify + acknowledge
Notification channels (choose):
- Email (Gmail/SendGrid), Slack/Teams, WhatsApp

Workflow:
- New `alert_event` → notify owner + management distribution list
- Acknowledge/close actions recorded back to BigQuery (or a small operational DB)

## Quick path vs custom app

- Fastest: Looker Studio dashboards on top of the KPI views + Cloud Scheduler + Cloud Functions for alerts.
- Most control: a small web app (React/Next.js) + API (Cloud Run) that queries the KPI views, and integrates the AI assistant + bot.


# AI analytics & query bot — proposed approach

This builds on the BigQuery “semantic layer” views (especially `kpi_daily`, `kpi_pos_month`, `kpi_service_month`, `kpi_dashboard`, `kpi_alert_status`).

## 1) AI analytics (insights + suggestions)

### Core outputs (high value, low risk)
- **End-of-month forecast**: predict final activations vs target using current pace (simple models first; upgrade later).
- **Drivers of underperformance**: attribute the gap to POS / zones / sellers / services (top contributors to missing target).
- **Mix diagnostics**: explain why mix is off (e.g., winback share too high) and which POS/services drive it.
- **Action suggestions** (rule-based + AI narrative):
  - “Focus POS X/Y because they contribute Z% of the gap”
  - “Push New Sales at POS A where winback share is high”
  - “Bundle offers to improve ratio services/client toward 2.0”

### Implementation pattern
1) Nightly (or hourly) job computes “insight features” into BigQuery tables:
   - `insights_daily(period_month, run_ts, headline_kpis…, top_pos_gap…, top_service_gap…, anomalies…)`
2) A small AI service (Cloud Run) reads these rows and generates:
   - a short narrative summary (French/English)
   - recommended actions tied to the escalation playbook in `Alertes.html`

### Model choices
- Start with deterministic + statistical:
  - linear pace / weighted pace forecast
  - anomaly detection on daily deltas (z-score, STL)
  - contribution analysis using group-by and percent-of-gap logic
- Upgrade to ML when stable:
  - BigQuery ML regression for forecast
  - classification for “risk of missing target”
  - clustering for POS archetypes (high winback vs high new-sales)

## 2) Query bot (natural language → governed answers)

### What the bot should do
- Answer KPI questions like:
  - “Où sommes-nous vs objectif aujourd’hui ?”
  - “Top 5 POS en retard et pourquoi ?”
  - “Mix New Sales cette semaine vs cible ?”
  - “Ratio services/client par zone”
- Always use the KPI views to keep definitions consistent.

### Guardrails (recommended)
- **Allow-list**: bot can only query a set of approved views (`kpi_*`) and cannot access raw PII unless explicitly allowed.
- **Read-only**: enforce `SELECT`-only queries.
- **Cost control**: add limits (date range required, max bytes billed, result row cap).
- **Explainability**: bot returns the KPI definition + filters it used (period, POS, etc).

### Architecture options
- **In-dashboard bot**: chat panel inside the KPI web app, calling a Cloud Run “bot” API.
- **Slack/Teams bot**: same API, different client.

Bot API responsibilities:
1) Intent + entity extraction (period, POS, zone, metric)
2) Map to a **template query** (preferred) or safe SQL generation
3) Execute on BigQuery
4) Render an answer + small table/chart + follow-up suggestions

## 3) Open decisions

1) Where should the bot live (web app vs Slack/WhatsApp)?
2) Which language(s) for narratives (FR only vs FR+EN)?
3) Access model: who can see what (POS managers vs executives)?
4) Do we store customer-level data in BQ (PII constraints)?


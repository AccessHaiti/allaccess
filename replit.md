# HTV Group Analytics Dashboard

## Overview

This project is a web-based analytics dashboard for the HTV Group, providing business intelligence and metrics for Alèz, Hainet, and Tele Haiti. It offers comprehensive analytics, including transaction data, revenue tracking, geographical insights, and trend analysis. The application is a full-stack solution with a React frontend and an Express.js backend, designed for large datasets and real-time analytics visualization. Its core purpose is to unify financial metrics, provide granular insights into billing and potential future collection/revenue data, and track customer lifecycle metrics like churn.

## User Preferences

Preferred communication style: Simple, everyday language.
Number formatting preference: English format (1,999.00) with comma thousands separator and dot decimal separator.

## System Architecture

### Frontend Architecture
The frontend uses React with TypeScript, Vite, shadcn/ui (built on Radix UI), and Tailwind CSS. It follows a component-based architecture with state managed by React Query and React's built-in state management. Routing is handled by Wouter. The UI is designed to be responsive, with mobile-first considerations, including carousels for KPIs and optimized filters.

### Backend Architecture
The backend is an Express.js application following a RESTful API design. It separates concerns into routes, storage abstractions, and middleware. The storage layer is currently in-memory but designed for swappable database integration. The API provides analytics endpoints for various data types and entities.

### Data Visualization
Recharts is used for interactive data visualizations, including line and bar charts. Charts are responsive, featuring tooltips, legends, and dynamic data filtering based on screen size (e.g., last 12 months for mobile, full history for desktop). Number formats are abbreviated and consistent with user preferences.

### Development and Build System
The project uses a monorepo structure with shared TypeScript types and schemas. Vite handles frontend builds, and esbuild compiles the backend.

### Financial Metrics Framework
The dashboard distinguishes between Billing (facturation), Collection (encaissement), and Revenue (revenus). Billing metrics are currently implemented using `amount` (where trans_type='Subscription') from `vw_Billing_Consolidated` and include Monthly Recurring Billing (MRB) and ARPU. Tele Haiti (TH) financial data, originally in Haitian Gourdes (HTG), is converted to USD using annual exchange rates for unified reporting.

### Key Features
- **Analytics Capabilities**: Complete metrics (transactions, revenue, customers, ARPU), monthly trends, geographical analysis, new customer tracking, and Month-to-Date (MTD) performance comparisons.
- **User Interface**: Responsive design, interactive and touch-optimized charts, carousel navigation for KPIs, dynamic filtering, and real-time data updates with loading states.
- **Data Processing**: BigQuery integration, smart caching with TanStack Query, consistent number formatting, and precise date calculations for MTD.
- **Churn Analysis**: Tracks overall churn rate, new customers acquired, lost customers, and net change, with monthly trends and entity-level comparisons.
- **Year-over-Year (YoY) Analysis**: Compares billing, subscribers, and ARPU across years (2020-2026) with growth percentages.

## External Dependencies

### UI and Styling
- **Radix UI**: Accessible UI primitives.
- **Tailwind CSS**: Utility-first CSS framework.
- **shadcn/ui**: Component library based on Radix UI and Tailwind.
- **Lucide React**: Icon library.

### Data Visualization
- **Recharts**: React charting library.
- **date-fns**: Date utility library.

### State Management and Data Fetching
- **TanStack React Query**: Server state management, caching, and background updates.
- **React Hook Form**: Form building and validation.

### Database and Storage
- **Drizzle ORM**: Type-safe ORM for PostgreSQL.
- **Neon Database**: Serverless PostgreSQL database service.
- **Google BigQuery**: Analytics database (IH_HTV_JPC dataset with 3 views).

### Development Tools
- **Vite**: Fast build tool and development server.
- **TypeScript**: Type system.
- **ESBuild**: Fast JavaScript bundler.

### Routing and Navigation
- **Wouter**: Lightweight client-side routing.

## BigQuery Data Sources

### IH_HTV_JPC Views (Primary - Current)

All BigQuery queries use three views from the `IH_HTV_JPC` dataset:

**vw_Account_Info** (~130K rows) - Subscriber/account data:
- `bs_account_id`: Unique account identifier
- `COMPANY`: Entity identifier (AH/HN/TH)
- `service_status`: Account status (Active, On-Hold, Cancelled)
- `payment_type`: Prepaid or Postpaid
- `service_plan`, `plan_value`: Service plan details
- `sub_state`: Department, `sub_city`: City
- `vfullname`: Sales agent name
- `install_date`: STRING format "MON-YYYY" (e.g., "FEB-2026") - parse with `PARSE_DATE('%b-%Y', install_date)`
- `status_cancel_date`: DATE type - no conversion needed
- `balance`, `sale_amount`: Financial fields

**vw_Billing_Consolidated** (~4.5M rows) - Transaction/billing data:
- `account_id`: Account identifier
- `HTV_Company`: Entity identifier (AH/HN/TH)
- `trans_type`: Transaction type (Subscription/Payment/Credit/Debit/Subscription Adj./Refound)
- `amount`: Transaction amount (use with trans_type='Subscription' for billing/revenue)
- `CHARGED_TIME`: STRING timestamp (e.g., "2026-02-09 23:24:29") - wrap with `TIMESTAMP()` for date ops
- `department`, `city`, `LOCATION`: Geographic fields
- `sales_agent`: Sales representative
- `tariff`: Customer segment (RES/BIZ)
- `payment_type`, `status`, `sub_status`: Account categorization
- `transaction_description`: Service/product name

**vw_Equipment_Service** (~1.4M rows) - Equipment/service catalog:
- `COMPANY`: Entity identifier (AH/HN/TH)
- `service_type`: Data, Device, TV, VOIP, Misc
- `REPEAT_TYPE`: Recurring or Non-Recurring
- `billing_price_net`: Service price
- `USER_ID`, `NAME`: Account reference

### Legacy Tables (Retained for specific use)
- `billing_data_dataset.sales_htv`: Used only by KPI Tracker and Retails KPI Dashboard
- Local JSON files: `server/htv-arpu-report.json` for CEO Historical Analysis (Excel ARPU authoritative data)

### Currency Conversion
- TH financial data stored in Haitian Gourdes (HTG), converted to USD via inline FX CTE
- Annual rates: 2020 (~95), 2021 (~100), 2022 (~115), 2023 (~125), 2024-2026 (~131)
- Formula: `CASE WHEN HTV_Company = 'TH' THEN amount / fx_rate ELSE amount END`

## Recent Updates

### February 2026 - CEO Dashboard Board-Level Upgrade
- **Real growth metrics**: MoM and YoY MRR growth computed from ARPU report (Jan 2026: +1.05% MoM, -11.0% YoY vs Jan 2025)
- **Customer LTV**: Computed per entity as ARPU ÷ Monthly Churn Rate (HTV: $900/25mo, AH: $945, HN: $3,314, TH: $280)
- **Net subscriber adds**: +205 net adds Jan vs Dec, YoY subscriber delta vs same period last year
- **ARPU & Churn deltas**: MoM and YoY deltas shown on every KPI card (e.g. Churn +0.14pp MoM)
- **5-card hero strip**: Redesigned from 3 generic cards to 5 gradient KPI cards with direction arrows
- **Executive Narrative**: Server-computed prose paragraph (not template text) with real numbers and insights
- **Entity Scorecards**: Fully redesigned with RAG status badges (Critical/Watch/Healthy), MoM growth, YoY growth, LTV, on-hold MRR, and cancelled account stats
- **Board View toggle**: Collapses dashboard to just KPIs + Narrative + Alerts + Entity Scorecards — presentation-ready
- **Smarter alerts**: Hainet now monitored for churn (>3%), Access Haiti thresholds split to critical (>5%) vs warning (>3%), geographic concentration threshold lowered to 85%

### February 2026 - Session Persistence & Stability
- Sessions now stored in PostgreSQL `dashboard_sessions` table (previously in-memory, lost on every deploy)
- In-memory cache (`sessionCache`) for fast lookups with DB fallback
- Error boundary component catches React crashes and shows recovery UI instead of blank screen
- 401 errors from API calls automatically invalidate session and redirect to login
- Home page redirect uses wouter `Redirect` instead of `window.location.href` (no full page reload)

### February 2026 - Stability Fix (reusePort Removed)
- Removed `reusePort: true` from `server.listen()` in server/index.ts
- Root cause of mysterious ~31-second SIGKILL crashes: when debugging sessions spawned competing Node.js processes on port 5000, Replit's workflow runner detected port conflicts and killed its child process
- Fix: binding exclusively to port 5000 (no reusePort) prevents any competing process from accidentally sharing the port
- Server startup cleaned up: removed debug heartbeat, process.exit(1) interceptor, and debug artifacts
- App now stable with BigQuery credentials active

### February 2026 - Field Operations Dashboard
- New Field Operations page using vw_Morpheus_FieldOps_WorkType and vw_Morpheus_FieldOps_Territory views
- KPI cards: Open work orders, Past due, Avg pressure score, Cannot-complete rate
- Pressure overview table with status badges (healthy/strained/degrading), radial gauge scores, and trend deltas
- Queue health and start delay charts by work type
- Territory backlog breakdown with work-type filter
- CEO Dashboard entity/period filters with visual month/year picker

### February 2026 - BigQuery Data Source Migration
- Migrated from legacy tables to IH_HTV_JPC views (vw_Account_Info, vw_Billing_Consolidated, vw_Equipment_Service)
- Data now current through Feb 2026 (previously 6-7 month lag from old tables)
- 25+ BigQuery methods migrated with preserved method signatures and return types
- Date column handling: CHARGED_TIME (string to TIMESTAMP), install_date (MON-YYYY via PARSE_DATE), status_cancel_date (native DATE)
- TH currency conversion maintained with inline FX CTE
- KPI Tracker and Retails KPI intentionally kept on billing_data_dataset.sales_htv

### October 2025 - Billing Analysis Implementation
- Dedicated billing analysis page using vw_Billing_Consolidated
- Overview KPIs: Total MRR Billed, Active Subscribers, ARPU
- Breakdown by entity (AH, HN, TH) with payment type and tariff segmentation
- Year-over-Year analysis comparing billing, subscribers, and ARPU (2020-2026)
- Churn analysis with monthly trends and entity-level comparisons

### September 2025 - Major Analytics Enhancements
- Month-to-Date (MTD) performance comparison
- Responsive chart optimization (mobile: 12 months, desktop: full history)
- Number formatting standardized to English format
- Mobile-first carousel for KPIs with touch gestures

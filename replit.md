# HTV Group Analytics Dashboard

## Overview

This is a web-based analytics dashboard for the HTV Group, specifically designed to display business intelligence and metrics for multiple entities (Alèz, Hainet, and Tele Haiti). The application provides comprehensive analytics including transaction data, revenue tracking, geographical insights, and trend analysis. It's built as a full-stack application with a React frontend and Express.js backend, designed to handle large datasets and provide real-time analytics visualization.

## User Preferences

Preferred communication style: Simple, everyday language.
Number formatting preference: English format (1,999.00) with comma thousands separator and dot decimal separator.

## System Architecture

### Frontend Architecture
The frontend is built using modern React with TypeScript, following a component-based architecture. The application uses Vite as the build tool and development server, providing fast hot module replacement and optimized builds. The UI is constructed using shadcn/ui components built on top of Radix UI primitives, providing accessible and customizable interface elements. Styling is handled through Tailwind CSS with a comprehensive design system including custom color schemes, typography, and spacing variables.

The frontend follows a page-component structure where the main dashboard page orchestrates multiple specialized components for different analytics views (KPI grids, charts, tables, etc.). State management is handled through React Query (TanStack Query) for server state and React's built-in state management for local UI state. The routing is implemented using Wouter, a lightweight client-side router.

### Backend Architecture
The backend is built with Express.js following a RESTful API design pattern. The server architecture separates concerns into distinct layers: routes for handling HTTP requests, storage abstractions for data access, and middleware for cross-cutting concerns like logging and error handling. The API is organized around analytics endpoints that serve different types of data (complete metrics, trends, geographical data) for different entities.

Currently, the storage layer is implemented with an in-memory storage adapter for development purposes, but the interface is designed to be swappable with a real database implementation. The backend includes comprehensive request/response logging and error handling middleware.

### Data Visualization
The application uses Recharts for creating interactive data visualizations including line charts for trends, bar charts for geographical data, and various chart types for different analytics views. Charts are responsive and include tooltips, legends, and interactive features for better user experience.

**Enhanced Chart Features:**
- **Responsive Data Filtering**: Mobile displays last 12 months only, desktop shows complete historical data
- **Improved Readability**: Abbreviated number formats ($1.5M, 25.3K), inclined axis labels, optimized spacing
- **Chart Sizing**: Increased height (h-96) with proper margins for mobile touch interaction
- **Number Formatting**: Consistent English format (1,999.00) across all charts and tooltips

### Development and Build System
The project uses a monorepo structure with shared types and schemas between frontend and backend. TypeScript is used throughout for type safety, with path aliases configured for clean imports. The build system supports both development and production modes, with Vite handling frontend builds and esbuild for backend compilation.

### Component Architecture
The UI components are organized in a hierarchical structure with reusable base components from shadcn/ui, specialized dashboard components for analytics views, and page-level components that compose the overall user experience. Components are designed to be responsive and accessible, with proper loading states, error handling, and user feedback mechanisms.

**Recent Enhancements:**
- **Embla Carousel Implementation**: KPIs Financiers with 3 thematic slides for better mobile UX
- **Mobile-Optimized Filters**: Sheet component with horizontal scroll chips for touch interfaces
- **Month-to-Date (MTD) Performance**: Equitable period comparison (current month to-date vs same period previous month)
- **Responsive Hook**: useMediaQuery for detecting mobile vs desktop breakpoints
- **Enhanced Typography**: Adaptive text sizes (larger on mobile, compact on desktop)

## Key Features

### Analytics Capabilities
- **Complete Metrics**: Total transactions, revenue, customers, ARPU calculations
- **Monthly Trends**: Historical data visualization with responsive filtering
- **Geographical Analysis**: Revenue distribution by departments and cities
- **New Customer Tracking**: Monthly acquisition trends from sales_alez table
- **Month-to-Date Performance**: Equitable period comparisons with percentage changes

### User Interface
- **Responsive Design**: Mobile-first approach with adaptive data display
- **Interactive Charts**: Touch-optimized with zoom, pan, and tooltip interactions
- **Carousel Navigation**: Swipe-enabled KPI browsing with visual indicators
- **Filter System**: Dynamic filtering by vendor, plan, department, city, and period
- **Real-time Updates**: Live data refresh with loading states and error handling

### Data Processing
- **BigQuery Integration**: Direct connection to Google Cloud analytics database
- **Smart Caching**: TanStack Query for efficient data fetching and cache management
- **Number Formatting**: Consistent English format (1,999.00) with abbreviated displays
- **Date Calculations**: Precise MTD logic with timezone-aware comparisons

## External Dependencies

### UI and Styling
- **Radix UI**: Provides unstyled, accessible UI primitives for complex components like dialogs, dropdowns, and form controls
- **Tailwind CSS**: Utility-first CSS framework for styling with custom design system variables
- **shadcn/ui**: Pre-built component library based on Radix UI primitives with Tailwind styling
- **Lucide React**: Icon library providing consistent iconography throughout the application

### Data Visualization
- **Recharts**: React charting library built on D3.js for creating responsive and interactive data visualizations
- **date-fns**: Date utility library for formatting and manipulating dates in charts and displays

### State Management and Data Fetching
- **TanStack React Query**: Powerful data synchronization library for React applications, handling server state, caching, and background updates
- **React Hook Form**: Form library for building and validating forms with minimal re-renders

### Database and Storage
- **Drizzle ORM**: Type-safe ORM configured for PostgreSQL, with migrations support
- **Neon Database**: Serverless PostgreSQL database service integration
- **Google BigQuery**: Analytics database for storing and querying large datasets (referenced in attached documentation)

### Development Tools
- **Vite**: Fast build tool and development server with React plugin support
- **TypeScript**: Type system providing compile-time type checking and improved developer experience
- **ESBuild**: Fast JavaScript bundler used for backend builds
- **Replit**: Development platform integration with runtime error handling and cartographer plugins

### Routing and Navigation
- **Wouter**: Lightweight client-side routing library for React applications

### Session Management
- **connect-pg-simple**: PostgreSQL session store for Express sessions (configured but not actively used in current implementation)

The application is designed to be scalable and maintainable, with clear separation of concerns, type safety, and modern development practices throughout the stack.

## Financial Metrics Framework

### Critical Distinction: Billing vs Collection vs Revenue

The HTV Group Analytics Dashboard tracks three distinct financial metrics:

**1. Billing (Facturation)**
- **Source Column:** `subscriptions` in `billing_consolidated` table
- **Definition:** Total amount billed/invoiced to customers each month
- **Current Implementation:** "Billing" page (entity='revenue' in code)
- **Key Metric:** Monthly Recurring Billing (MRB) - what we invoice, not necessarily what we collect
- **Use Case:** Understanding billing capacity and subscription commitments

**2. Collection (Encaissement)**
- **Source Column:** TBD (to be implemented)
- **Definition:** Actual payments received from customers
- **Status:** Planned for future implementation
- **Use Case:** Cash flow analysis, payment behavior tracking

**3. Revenue (Revenus)**
- **Source Column:** TBD (to be implemented)  
- **Definition:** Recognized revenue according to accounting principles
- **Status:** Planned for future implementation
- **Use Case:** Financial reporting, revenue recognition compliance

### Currency Considerations

**Tele Haiti (TH) Data:**
- All TH financial data is stored in **Haitian Gourdes (HTG)**
- **Requirement:** Must be converted to USD based on transaction date foreign exchange rates
- **Status:** ✅ FX conversion implemented (annual rates)
- **Impact:** All billing amounts now displayed in USD with automatic conversion

**FX Conversion Implementation:**
- Created `fx_rates_annual` table in BigQuery with annual HTG/USD rates (2020-2025)
- Annual rates used for simplicity: 2020 (~95), 2021 (~100), 2022 (~115), 2023 (~125), 2024/2025 (~131)
- All billing queries automatically convert TH amounts using: `subscriptions / htg_per_usd`
- AH and HN amounts remain unchanged (already in USD)

### Database Schema Notes

**billing_consolidated table structure:**
- `Brand`: Entity identifier (AH=Access Haiti, HN=Hainet, TH=Tele Haiti)
- `trans_description`: Service descriptions (4G LTE, Corporate, VoIP, TV, etc.)
- `trans_type`: Transaction type
- `tariff`: Customer segment (RES=Residential/Retails, LOT/BIZ=Business)
- `payment_type`: Postpaid or Prepaid
- `status`: Account status (Active, Cancelled, etc.)
- `trans_date`: Transaction date
- `account_id`: Unique subscriber identifier
- `subscriptions`: **Monthly billing amount** (what we bill)
- `total_revenue`: Total revenue collected (different from billing)

## Recent Updates

### October 2025 - Billing Analysis Implementation

**Billing Page Launch:**
- Implemented dedicated billing analysis using `billing_consolidated.subscriptions` column
- Renamed from "Revenue" to "Billing" to reflect accurate metric (facturation vs revenus)
- Overview KPIs: Total MRR Billed, Active Subscribers, ARPU
- Breakdown by entity (AH, HN, TH) with payment type and tariff segmentation
- Service-level billing analysis showing top 30 services

**Data Accuracy:**
- Switched from `total_revenue` to `subscriptions` column for billing metrics
- Confirmed distinction between billed amounts and collected revenue
- ✅ **Validated**: billing_consolidated contains **only MRC (Subscription)**, no OTC charges
- ✅ Implemented TH currency conversion (HTG to USD) using annual FX rates

**FX Conversion Results:**
- Before: MRR Total $58M (mixed HTG/USD), TH ~20M Gourdes
- After: MRR Total $9M USD (all unified), TH ~$154K USD
- Conversion uses `fx_rates_annual` table with yearly average rates
- Script available: `server/setup-fx-rates.ts` to update rates as needed

**Year-over-Year (YoY) Analysis:**
- Added `/api/analytics/revenue/year-over-year` endpoint
- Compares billing, subscribers, and ARPU across years (2020-2025)
- Frontend component with:
  - Bar charts showing annual billing and subscriber evolution
  - Line chart tracking ARPU trends over time
  - Summary cards for recent years with growth percentages
- All TH amounts automatically converted to USD using FX rates

**Churn Analysis Implementation:**
- Added `/api/analytics/revenue/churn` endpoint with improved calculation
- **Churn Logic**: Customers active in previous month but not in current month
- Metrics tracked:
  - Overall churn rate (month-over-month)
  - New customers acquired this month
  - Lost customers (churned) this month
  - Net change (new - lost)
- Frontend component displays:
  - KPI cards: Churn rate, lost customers, new customers, net change
  - Monthly churn trend (last 12 months) with line chart
  - Churn by entity (AH, HN, TH) with bar chart comparison
- Note: Current month data may show as incomplete until month end

### September 2025 - Major Analytics Enhancements

**Month-to-Date (MTD) Performance Analysis:**
- Implemented equitable period comparison logic
- Added `/api/analytics/:entity/mtd-performance` endpoint
- BigQuery queries with date filtering for fair comparison (e.g., Sept 1-9 vs Aug 1-9)
- Enhanced UI showing both current and previous period values
- Real-time calculation of daily averages based on actual days elapsed

**Responsive Chart Optimization:**
- Mobile charts show last 12 months only for better readability
- Desktop charts display complete historical dataset
- Geographic charts limited to top 6 departments on mobile
- Automatic data filtering based on screen size detection

**User Experience Improvements:**
- Number formatting standardized to English format (1,999.00) across entire application
- Chart readability enhanced with abbreviated formats ($1.5M, 25.3K)
- Mobile-first carousel implementation for KPIs with touch gestures
- Improved axis labels with inclined text to prevent overlap

**Technical Implementation:**
- Created `useMediaQuery` and `useIsMobile` hooks for responsive behavior
- Enhanced BigQuery service with MTD-specific queries
- Improved chart spacing and typography for mobile devices
- Added comprehensive error handling for MTD data fetching

**Data Sources:**
- Primary: `prepaid_alez.prepaid_consolidated` for global metrics
- Secondary: `prepaid_alez.sales_alez` for new sales analytics
- MTD calculations use precise date extraction with `EXTRACT()` functions
- All data displayed in English number format for consistency
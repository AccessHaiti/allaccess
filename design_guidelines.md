# HTV Group Analytics Dashboard Design Guidelines

## Design Approach
**System:** Material Design principles adapted for business intelligence applications, prioritizing data density, scanability, and professional corporate aesthetics similar to Power BI and Tableau dashboards.

**Key Principles:**
- Information hierarchy over decoration
- Maximum data-ink ratio
- Professional corporate restraint
- Instant metric comprehension

## Typography System
**Font Family:** Inter (Google Fonts) - excellent for numerical data readability
- Dashboard Title: 2xl, semibold (600)
- Section Headers: lg, semibold (600)
- Metric Labels: sm, medium (500), uppercase tracking
- Metric Values: 3xl-4xl, bold (700) for primary KPIs
- Card Titles: base, semibold (600)
- Body/Descriptions: sm, regular (400)
- Table Headers: xs, medium (500), uppercase
- Table Data: sm, regular (400)

## Layout System
**Spacing Primitives:** Tailwind units 2, 4, 6, 8, 12 for consistent rhythm
- Card padding: p-6
- Card gaps: gap-6 in grids
- Section spacing: mb-8
- Inner component spacing: gap-4
- Tight spacing for related metrics: gap-2

**Grid Structure:**
- Main container: max-w-[1600px] mx-auto px-6 py-8
- KPI Cards: grid-cols-1 md:grid-cols-2 lg:grid-cols-4
- Chart Sections: grid-cols-1 lg:grid-cols-2 for side-by-side comparisons
- Full-width tables and detailed charts when needed

## Component Library

**Sidebar Navigation (Left, Fixed):**
- Width: 64 (icons only) or 256px (expanded with labels)
- HTV Group logo at top (p-6)
- Entity switcher buttons (Alèz, Hainet, Tele Haiti) with active states
- Main nav items with icons: Dashboard, Revenue, Subscribers, Network, Reports
- Collapsible on mobile (hamburger menu)

**Top Bar:**
- Height: 16 (64px)
- Date range selector (dropdown)
- Refresh button with last updated timestamp
- Export/Download options
- User profile/settings

**KPI Cards:**
- Metric name (label) at top
- Large numerical value (center-aligned)
- Percentage change with up/down indicator and small trend sparkline
- Compact footprint, elevation shadow-md
- Rounded corners (rounded-lg)

**Chart Cards:**
- Card wrapper with title and period selector
- Recharts library integration:
  - Line charts for trends (Revenue over time)
  - Bar charts for comparisons (Entity performance)
  - Area charts for cumulative metrics
  - Pie/Donut for distribution (Subscriber segments)
- Legend positioned top-right inside card
- Axis labels: xs font, muted
- Grid lines: subtle, dotted
- Height: 80-96 (320-384px)

**Data Tables:**
- Sticky header row
- Alternating row backgrounds for readability
- Right-align numerical columns
- Left-align text columns
- Row hover states (subtle)
- Sortable column headers with icons
- Pagination footer for large datasets

**Entity Comparison Section:**
- Three-column grid showing Alèz, Hainet, Tele Haiti side-by-side
- Identical metric cards for direct comparison
- Highlight best/worst performers

**Performance Indicators:**
- Small circular or rectangular badges
- Green for positive trends (revenue up, churn down)
- Red for negative alerts
- Gray for neutral/stable metrics
- Positioned next to metric values

## Accessibility
- Sufficient contrast ratios for all text (WCAG AA minimum)
- Clear focus indicators on interactive elements
- Keyboard navigation for all functions
- Screen reader labels for charts and icons
- Data table markup with proper headers

## Images
**No hero images required.** This is a data dashboard - visuals come from charts and metrics, not photography. Only icons from Heroicons (outline style for navigation, solid for indicators).

**Dashboard Layout Flow:**
1. Top Bar with controls
2. KPI Summary Cards (4-across row)
3. Primary Chart Section (Revenue/Growth trends, full-width or 2-column)
4. Entity Comparison Grid (3-column)
5. Detailed Metrics Table
6. Secondary Charts (Network performance, subscriber analytics, 2-column grid)

**Critical Success Factors:**
- Numbers must be instantly readable at a glance
- Visual hierarchy guides eye to most important metrics first
- Consistent card structure throughout
- Responsive down to tablet (mobile shows stacked single column)
- Loading states for charts (skeleton screens)
- No unnecessary animations - data updates should be smooth but not distracting
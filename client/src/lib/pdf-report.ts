import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface RevenueOverviewData {
  totalMRR: number;
  totalSubscribers: number;
  overallARPU: number;
  totalChurnRate: number;
  activeSubscriptions: number;
  totalRevenue: number;
  period: string;
}

interface EntityRevenueData {
  brand: string;
  paymentType: string;
  tariff: string;
  subscribers: number;
  revenue: number;
  arpu: number;
}

interface ServiceRevenueData {
  service: string;
  brand: string;
  subscribers: number;
  revenue: number;
  arpu: number;
  transactions: number;
}

interface ChurnDataType {
  overallChurnRate: number;
  newCustomers: number;
  lostCustomers: number;
  activeCustomers: number;
  previousMonthActive: number;
  churnByBrand: Array<{
    brand: string;
    previousActive: number;
    currentActive: number;
    churned: number;
    churnRate: number;
  }>;
  monthlyChurnTrend: Array<{
    month: string;
    currentActive: number;
    lostCustomers: number;
    newCustomers: number;
    churnRate: number;
  }>;
}

interface YoYData {
  year: number;
  brand: string;
  totalSubscribers: number;
  activeSubscribers: number;
  totalBilling: number;
  arpu: number;
}

const COLORS = {
  primary: [30, 64, 175] as [number, number, number],
  primaryLight: [59, 130, 246] as [number, number, number],
  dark: [15, 23, 42] as [number, number, number],
  gray: [100, 116, 139] as [number, number, number],
  lightGray: [241, 245, 249] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  green: [22, 163, 74] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  accent: [99, 102, 241] as [number, number, number],
};

const fmt = (num: number): string =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(num);

const fmtCurrency = (num: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);

const fmtPeriod = (period: string): string => {
  if (!period) return "";
  const [year, month] = period.split("-");
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
};

function drawHeader(doc: jsPDF, period: string) {
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, 210, 42, "F");

  doc.setFillColor(...COLORS.primaryLight);
  doc.rect(0, 42, 210, 3, "F");

  doc.setTextColor(...COLORS.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("HTV Group", 15, 18);

  doc.setFontSize(13);
  doc.setFont("helvetica", "normal");
  doc.text("Billing Analytics Report", 15, 28);

  doc.setFontSize(9);
  doc.text(fmtPeriod(period), 15, 36);

  const today = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  doc.setFontSize(9);
  doc.text(`Generated: ${today}`, 195, 36, { align: "right" });

  doc.setTextColor(...COLORS.dark);
}

function drawSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFillColor(...COLORS.primary);
  doc.rect(15, y, 3, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...COLORS.dark);
  doc.text(title, 22, y + 6.5);

  doc.setDrawColor(...COLORS.lightGray);
  doc.setLineWidth(0.5);
  doc.line(15, y + 11, 195, y + 11);

  return y + 16;
}

function drawKPICards(doc: jsPDF, overview: RevenueOverviewData, y: number): number {
  const cards = [
    { label: "Monthly Recurring Billing", value: fmtCurrency(overview.totalMRR), color: COLORS.primary },
    { label: "Active Subscribers", value: fmt(overview.activeSubscriptions), color: COLORS.green },
    { label: "ARPU", value: fmtCurrency(overview.overallARPU), color: COLORS.accent },
    { label: "Churn Rate", value: `${overview.totalChurnRate.toFixed(2)}%`, color: overview.totalChurnRate > 2 ? COLORS.red : COLORS.green },
  ];

  const cardW = 42;
  const gap = 4;
  const startX = 15;

  cards.forEach((card, i) => {
    const x = startX + i * (cardW + gap);

    doc.setFillColor(...COLORS.lightGray);
    doc.roundedRect(x, y, cardW, 24, 2, 2, "F");

    doc.setFillColor(...card.color);
    doc.rect(x, y, cardW, 3, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.gray);
    doc.text(card.label, x + cardW / 2, y + 10, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...card.color);
    doc.text(card.value, x + cardW / 2, y + 19, { align: "center" });
  });

  doc.setTextColor(...COLORS.dark);
  return y + 30;
}

function drawEntityTable(
  doc: jsPDF,
  entityData: EntityRevenueData[],
  y: number
): number {
  const brandMap = new Map<string, { revenue: number; subscribers: number; rows: EntityRevenueData[] }>();
  entityData.forEach((item) => {
    const existing = brandMap.get(item.brand) || { revenue: 0, subscribers: 0, rows: [] };
    existing.revenue += item.revenue;
    existing.subscribers += item.subscribers;
    existing.rows.push(item);
    brandMap.set(item.brand, existing);
  });

  const totalRevenue = entityData.reduce((sum, r) => sum + r.revenue, 0);

  const tableData = Array.from(brandMap.entries()).map(([brand, data]) => [
    brand,
    fmt(data.subscribers),
    fmtCurrency(data.revenue),
    fmtCurrency(data.subscribers > 0 ? data.revenue / data.subscribers : 0),
    `${totalRevenue > 0 ? ((data.revenue / totalRevenue) * 100).toFixed(1) : 0}%`,
  ]);

  const totalSubs = entityData.reduce((s, r) => s + r.subscribers, 0);
  tableData.push([
    "TOTAL",
    fmt(totalSubs),
    fmtCurrency(totalRevenue),
    fmtCurrency(totalSubs > 0 ? totalRevenue / totalSubs : 0),
    "100%",
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15, bottom: 20 },
    head: [["Entity", "Subscribers", "Billing", "ARPU", "Share"]],
    body: tableData,
    theme: "grid",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: "bold",
      fontSize: 9,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 9,
      textColor: COLORS.dark,
    },
    columnStyles: {
      0: { fontStyle: "bold", halign: "center" },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "center" },
    },
    alternateRowStyles: {
      fillColor: COLORS.lightGray,
    },
    didParseCell: (data) => {
      if (data.row.index === tableData.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = [219, 234, 254];
      }
    },
    ...getAutoTablePageHook(),
  });

  return (doc as any).lastAutoTable.finalY + 8;
}

function drawEntityDetailTable(
  doc: jsPDF,
  entityData: EntityRevenueData[],
  y: number
): number {
  const tableData = entityData.map((item) => [
    item.brand,
    item.paymentType,
    item.tariff,
    fmt(item.subscribers),
    fmtCurrency(item.revenue),
    fmtCurrency(item.arpu),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15, bottom: 20 },
    head: [["Entity", "Payment Type", "Segment", "Subscribers", "Billing", "ARPU"]],
    body: tableData,
    theme: "grid",
    headStyles: {
      fillColor: COLORS.accent,
      textColor: COLORS.white,
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 8,
      textColor: COLORS.dark,
    },
    columnStyles: {
      0: { fontStyle: "bold", halign: "center" },
      1: { halign: "center" },
      2: { halign: "center" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
    alternateRowStyles: {
      fillColor: COLORS.lightGray,
    },
    ...getAutoTablePageHook(),
  });

  return (doc as any).lastAutoTable.finalY + 8;
}

function drawServiceTable(
  doc: jsPDF,
  serviceData: ServiceRevenueData[],
  y: number
): number {
  const top20 = serviceData.slice(0, 20);
  const tableData = top20.map((item) => [
    item.service.length > 40 ? item.service.substring(0, 37) + "..." : item.service,
    item.brand,
    fmt(item.subscribers),
    fmtCurrency(item.revenue),
    fmtCurrency(item.arpu),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15, bottom: 20 },
    head: [["Service Plan", "Entity", "Subscribers", "Billing", "ARPU"]],
    body: tableData,
    theme: "grid",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: COLORS.dark,
    },
    columnStyles: {
      0: { cellWidth: 70 },
      1: { halign: "center", cellWidth: 18 },
      2: { halign: "right", cellWidth: 25 },
      3: { halign: "right", cellWidth: 28 },
      4: { halign: "right", cellWidth: 22 },
    },
    alternateRowStyles: {
      fillColor: COLORS.lightGray,
    },
    ...getAutoTablePageHook(),
  });

  return (doc as any).lastAutoTable.finalY + 8;
}

function drawChurnSection(
  doc: jsPDF,
  churnData: ChurnDataType,
  y: number
): number {
  const netChange = churnData.newCustomers - churnData.lostCustomers;

  const items = [
    { label: "Churn Rate", value: `${churnData.overallChurnRate.toFixed(2)}%`, color: COLORS.red },
    { label: "Lost Customers", value: fmt(churnData.lostCustomers), color: COLORS.red },
    { label: "New Customers", value: fmt(churnData.newCustomers), color: COLORS.green },
    { label: "Net Change", value: `${netChange >= 0 ? "+" : ""}${fmt(netChange)}`, color: netChange >= 0 ? COLORS.green : COLORS.red },
  ];

  const cardW = 42;
  const gap = 4;
  items.forEach((item, i) => {
    const x = 15 + i * (cardW + gap);
    doc.setFillColor(...COLORS.lightGray);
    doc.roundedRect(x, y, cardW, 18, 2, 2, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.gray);
    doc.text(item.label, x + cardW / 2, y + 7, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...item.color);
    doc.text(item.value, x + cardW / 2, y + 14.5, { align: "center" });
  });

  doc.setTextColor(...COLORS.dark);
  y += 24;

  if (churnData.churnByBrand.length > 0) {
    const brandData = churnData.churnByBrand.map((b) => [
      b.brand,
      fmt(b.previousActive),
      fmt(b.currentActive),
      fmt(b.churned),
      `${b.churnRate.toFixed(2)}%`,
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15, bottom: 20 },
      head: [["Entity", "Previous Active", "Current Active", "Churned", "Churn Rate"]],
      body: brandData,
      theme: "grid",
      headStyles: {
        fillColor: COLORS.red,
        textColor: COLORS.white,
        fontStyle: "bold",
        fontSize: 8,
        halign: "center",
      },
      bodyStyles: {
        fontSize: 8,
        textColor: COLORS.dark,
        halign: "center",
      },
      alternateRowStyles: { fillColor: COLORS.lightGray },
      ...getAutoTablePageHook(),
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  if (churnData.monthlyChurnTrend.length > 0) {
    const trendData = churnData.monthlyChurnTrend.map((t) => [
      t.month,
      fmt(t.currentActive),
      fmt(t.newCustomers),
      fmt(t.lostCustomers),
      `${t.churnRate.toFixed(2)}%`,
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15, bottom: 20 },
      head: [["Month", "Active", "New", "Lost", "Churn Rate"]],
      body: trendData,
      theme: "grid",
      headStyles: {
        fillColor: COLORS.amber,
        textColor: COLORS.white,
        fontStyle: "bold",
        fontSize: 8,
        halign: "center",
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: COLORS.dark,
        halign: "center",
      },
      alternateRowStyles: { fillColor: COLORS.lightGray },
      ...getAutoTablePageHook(),
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  return y;
}

function drawYoYTable(doc: jsPDF, yoyData: YoYData[], y: number): number {
  const years = Array.from(new Set(yoyData.map((d) => d.year))).sort();
  const brands = Array.from(new Set(yoyData.map((d) => d.brand))).sort();

  const tableData: string[][] = [];
  years.forEach((year) => {
    brands.forEach((brand) => {
      const row = yoyData.find((d) => d.year === year && d.brand === brand);
      if (row) {
        tableData.push([
          String(year),
          brand,
          fmt(row.totalSubscribers),
          fmtCurrency(row.totalBilling),
          fmtCurrency(row.arpu),
        ]);
      }
    });
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15, bottom: 20 },
    head: [["Year", "Entity", "Subscribers", "Annual Billing", "ARPU"]],
    body: tableData,
    theme: "grid",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: COLORS.dark,
    },
    columnStyles: {
      0: { halign: "center", fontStyle: "bold" },
      1: { halign: "center" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
    alternateRowStyles: { fillColor: COLORS.lightGray },
    ...getAutoTablePageHook(),
  });

  return (doc as any).lastAutoTable.finalY + 8;
}

function drawFooter(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    doc.setFillColor(...COLORS.lightGray);
    doc.rect(0, 282, 210, 15, "F");

    doc.setDrawColor(...COLORS.primary);
    doc.setLineWidth(0.5);
    doc.line(15, 282, 195, 282);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.gray);
    doc.text("HTV Group - Confidential", 15, 289);
    doc.text(`Page ${i} of ${pageCount}`, 195, 289, { align: "right" });
    doc.text("Alez | Hainet | Tele Haiti", 105, 289, { align: "center" });
  }
}

function drawPageHeader(doc: jsPDF) {
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, 210, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.white);
  doc.text("HTV Group - Billing Analytics Report", 15, 7);
  doc.setTextColor(...COLORS.dark);
}

function getAutoTablePageHook() {
  return {
    didDrawPage: (data: any) => {
      if (data.pageNumber > 1 || data.pageCount > 1) {
        const doc = data.doc as jsPDF;
        drawPageHeader(doc);
      }
    },
  };
}

function checkPageBreak(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > 270) {
    doc.addPage();
    drawPageHeader(doc);
    return 18;
  }
  return y;
}

export async function generateBillingReport(): Promise<void> {
  const [overviewRes, entityRes, serviceRes, churnRes, yoyRes] =
    await Promise.all([
      fetch("/api/analytics/revenue/overview").then((r) => r.json()),
      fetch("/api/analytics/revenue/by-entity").then((r) => r.json()),
      fetch("/api/analytics/revenue/by-service").then((r) => r.json()),
      fetch("/api/analytics/revenue/churn").then((r) => r.json()),
      fetch("/api/analytics/revenue/year-over-year").then((r) => r.json()),
    ]);

  const overview = overviewRes as RevenueOverviewData;
  const entityData = entityRes as EntityRevenueData[];
  const serviceData = serviceRes as ServiceRevenueData[];
  const churnData = churnRes as ChurnDataType;
  const yoyData = yoyRes as YoYData[];

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  drawHeader(doc, overview.period);

  let y = 52;

  y = drawSectionTitle(doc, "Key Performance Indicators", y);
  y = drawKPICards(doc, overview, y);

  y = checkPageBreak(doc, y, 50);
  y = drawSectionTitle(doc, "Billing by Entity - Summary", y);
  y = drawEntityTable(doc, entityData, y);

  y = checkPageBreak(doc, y, 40);
  y = drawSectionTitle(doc, "Billing by Entity - Detailed Breakdown", y);
  y = drawEntityDetailTable(doc, entityData, y);

  y = checkPageBreak(doc, y, 80);
  y = drawSectionTitle(doc, "Top Service Plans", y);
  y = drawServiceTable(doc, serviceData, y);

  y = checkPageBreak(doc, y, 60);
  y = drawSectionTitle(doc, "Churn Analysis", y);
  y = drawChurnSection(doc, churnData, y);

  y = checkPageBreak(doc, y, 80);
  y = drawSectionTitle(doc, "Year-over-Year Comparison", y);
  y = drawYoYTable(doc, yoyData, y);

  drawFooter(doc);

  const period = overview.period || "report";
  doc.save(`HTV_Billing_Report_${period}.pdf`);
}

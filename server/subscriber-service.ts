import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { createRequire } from 'module';
const require2 = createRequire(import.meta.url);
const XLSX = require2('xlsx');

interface SubscriberRecord {
  accountId: string;
  city: string;
  department: string;
  serviceStatus: string;
  planValue: number;
  paymentType: string;
  company: string;
  servicePlan: string;
}

interface ExcelRevenue {
  month: string;
  ahRevenue: number;
  hnRevenue: number;
  thRevenue: number;
  totalRevenue: number;
  ahChurnPct: number;
  hnChurnPct: number;
  thChurnPct: number;
  totalChurnPct: number;
  ahARPU: number;
  hnARPU: number;
  thARPU: number;
  htvARPU: number;
}

interface DepartmentRevenue {
  department: string;
  activeAccounts: number;
  onHoldAccounts: number;
  cancelledAccounts: number;
  totalAccounts: number;
  activeMRR: number;
  atRiskMRR: number;
  avgARPU: number;
  prepaidPct: number;
  topPlans: Array<{ plan: string; count: number; revenue: number }>;
}

interface EntityRevenue {
  entity: string;
  activeAccounts: number;
  totalAccounts: number;
  activeMRR: number;
  onHoldMRR: number;
  churnedAccounts: number;
}

const DEPT_NORMALIZE: Record<string, string> = {
  'Ouest': 'Ouest',
  'ouest': 'Ouest',
  'Port au Prince': 'Ouest',
  'port au prince': 'Ouest',
  'Artibonite': 'Artibonite',
  'artibonite': 'Artibonite',
  'Nord': 'Nord',
  'nord': 'Nord',
  'Sud': 'Sud',
  'sud': 'Sud',
  'Centre': 'Centre',
  'centre': 'Centre',
  'Sud-Est': 'Sud-Est',
  'sud-est': 'Sud-Est',
  'Nippes': 'Nippes',
  'nippes': 'Nippes',
  "Grand'Anse": "Grand'Anse",
  "grand'anse": "Grand'Anse",
  'GrandAnse': "Grand'Anse",
  'grandanse': "Grand'Anse",
  'Nord-Ouest': 'Nord-Ouest',
  'nord-ouest': 'Nord-Ouest',
  'Nord-Est': 'Nord-Est',
  'nord-est': 'Nord-Est',
};

const COMPANY_MAP: Record<string, string> = {
  'AH': 'Access Haiti',
  'HN': 'Hainet',
  'TH': 'Tele Haiti',
};

const EXCEL_ROW_MAP = {
  ahRevenue: 122,
  hnRevenue: 227,
  thRevenue: 243,
  totalRevenue: 279,
  ahChurnPct: 119,
  hnChurnPct: 224,
  thChurnPct: 241,
  totalChurnPct: 268,
  ahARPU: 123,
  hnARPU: 228,
  thARPU: 244,
  htvARPU: 281,
};

class SubscriberService {
  private records: SubscriberRecord[] = [];
  private loaded = false;
  private excelData: ExcelRevenue[] = [];
  private excelLoaded = false;

  loadExcelData() {
    if (this.excelLoaded) return;
    const filePath = path.join(process.cwd(), 'attached_assets', 'HTV_Subcriber_ARPU_Report_February_2026_1770784152304.xlsx');
    if (!fs.existsSync(filePath)) {
      console.error('Excel ARPU report not found:', filePath);
      return;
    }

    const wb = XLSX.readFile(filePath);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');

    const dateColumns: Array<{ col: number; date: Date }> = [];
    for (let col = 1; col <= range.e.c; col++) {
      const cell = ws[XLSX.utils.encode_cell({ r: 0, c: col })];
      if (cell && cell.t === 'n' && cell.v > 40000) {
        const date = XLSX.SSF.parse_date_code(cell.v);
        dateColumns.push({ col, date: new Date(date.y, date.m - 1, date.d) });
      }
    }

    for (const { col, date } of dateColumns) {
      const getVal = (row: number): number => {
        const cell = ws[XLSX.utils.encode_cell({ r: row - 1, c: col })];
        return cell && typeof cell.v === 'number' ? cell.v : 0;
      };

      const monthStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      this.excelData.push({
        month: monthStr,
        ahRevenue: getVal(EXCEL_ROW_MAP.ahRevenue),
        hnRevenue: getVal(EXCEL_ROW_MAP.hnRevenue),
        thRevenue: getVal(EXCEL_ROW_MAP.thRevenue),
        totalRevenue: getVal(EXCEL_ROW_MAP.totalRevenue),
        ahChurnPct: getVal(EXCEL_ROW_MAP.ahChurnPct),
        hnChurnPct: getVal(EXCEL_ROW_MAP.hnChurnPct),
        thChurnPct: getVal(EXCEL_ROW_MAP.thChurnPct),
        totalChurnPct: getVal(EXCEL_ROW_MAP.totalChurnPct),
        ahARPU: getVal(EXCEL_ROW_MAP.ahARPU),
        hnARPU: getVal(EXCEL_ROW_MAP.hnARPU),
        thARPU: getVal(EXCEL_ROW_MAP.thARPU),
        htvARPU: getVal(EXCEL_ROW_MAP.htvARPU),
      });
    }

    this.excelData.sort((a, b) => a.month.localeCompare(b.month));
    this.excelLoaded = true;
    console.log(`✅ Excel ARPU data loaded: ${this.excelData.length} months`);
  }

  getLatestExcelRevenue(): ExcelRevenue | null {
    this.loadExcelData();
    if (this.excelData.length === 0) return null;
    return this.excelData[this.excelData.length - 1];
  }

  getExcelRevenueByMonth(month: string): ExcelRevenue | null {
    this.loadExcelData();
    return this.excelData.find(d => d.month === month) || null;
  }

  getAllExcelRevenue(): ExcelRevenue[] {
    this.loadExcelData();
    return this.excelData;
  }

  loadData() {
    if (this.loaded) return;
    const filePath = path.join(process.cwd(), 'attached_assets', 'Dual_21_ALL_(1)_1770821780206.txt');
    if (!fs.existsSync(filePath)) {
      console.error('Subscriber data file not found:', filePath);
      return;
    }

    const raw = fs.readFileSync(filePath, 'utf-8');
    const rows = parse(raw, {
      columns: true,
      skip_empty_lines: true,
      relax_quotes: true,
      relax_column_count: true,
    }) as Record<string, string>[];

    for (const row of rows) {
      const dept = (row['sub_state'] || '').trim();
      const normalizedDept = DEPT_NORMALIZE[dept] || DEPT_NORMALIZE[dept.toLowerCase()] || dept;
      const company = row['COMPANY'] || '';
      const planValue = parseFloat(row['plan_value'] || '0') || 0;

      this.records.push({
        accountId: row['bs_account_id'] || '',
        city: row['sub_city'] || '',
        department: normalizedDept,
        serviceStatus: row['service_status'] || '',
        planValue,
        paymentType: row['payment_type'] || '',
        company,
        servicePlan: row['service_plan'] || '',
      });
    }

    this.loaded = true;
    console.log(`✅ Subscriber service loaded: ${this.records.length} records`);
  }

  getSummary() {
    this.loadData();
    this.loadExcelData();
    const active = this.records.filter(r => r.serviceStatus === 'Active');
    const activePaying = active.filter(r => r.planValue > 0);
    const activeFree = active.filter(r => r.planValue === 0);
    const onHold = this.records.filter(r => r.serviceStatus === 'On-Hold');
    const onHoldPaying = onHold.filter(r => r.planValue > 0);
    const cancelled = this.records.filter(r => r.serviceStatus === 'Cancelled');

    const latest = this.getLatestExcelRevenue();
    const totalMRR = latest ? latest.totalRevenue : 0;
    const onHoldMRR = 0;

    return {
      totalAccounts: this.records.length,
      activeAccounts: activePaying.length,
      activeFreeAccounts: activeFree.length,
      onHoldAccounts: onHold.length,
      onHoldPayingAccounts: onHoldPaying.length,
      cancelledAccounts: cancelled.length,
      totalMRR,
      onHoldMRR,
      atRiskMRR: onHoldMRR,
      dataMonth: latest ? latest.month : 'unknown',
    };
  }

  getRevenueByDepartment(): DepartmentRevenue[] {
    this.loadData();
    this.loadExcelData();
    const deptMap = new Map<string, SubscriberRecord[]>();

    for (const r of this.records) {
      const dept = r.department;
      if (!dept || dept === 'na' || dept === '' || dept === ' ') continue;
      const haitiDepts = ['Ouest', 'Artibonite', 'Nord', 'Sud', 'Centre', 'Sud-Est', 'Nippes', "Grand'Anse", 'Nord-Ouest', 'Nord-Est'];
      const mappedDept = haitiDepts.includes(dept) ? dept : 'Diaspora/Other';
      if (!deptMap.has(mappedDept)) deptMap.set(mappedDept, []);
      deptMap.get(mappedDept)!.push(r);
    }

    const latest = this.getLatestExcelRevenue();
    const excelTotal = latest ? latest.totalRevenue : 0;
    const grossTotal = this.records
      .filter(r => r.serviceStatus === 'Active' && r.planValue > 0)
      .reduce((s, r) => s + r.planValue, 0);
    const revenueRatio = grossTotal > 0 ? excelTotal / grossTotal : 1;

    const results: DepartmentRevenue[] = [];

    for (const [dept, records] of Array.from(deptMap.entries())) {
      const active = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Active' && r.planValue > 0);
      const onHold = records.filter((r: SubscriberRecord) => r.serviceStatus === 'On-Hold' && r.planValue > 0);
      const cancelled = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Cancelled');
      const grossMRR = active.reduce((s: number, r: SubscriberRecord) => s + r.planValue, 0);
      const activeMRR = grossMRR * revenueRatio;
      const grossAtRisk = onHold.reduce((s: number, r: SubscriberRecord) => s + r.planValue, 0);
      const atRiskMRR = grossAtRisk * revenueRatio;
      const prepaidCount = active.filter((r: SubscriberRecord) => r.paymentType === 'Prepaid').length;

      const planCounts = new Map<string, { count: number; revenue: number }>();
      for (const r of active) {
        const plans = r.servicePlan.split(';').map((p: string) => p.trim().replace(/\(\d+\)$/, '').trim());
        for (const p of plans) {
          if (!p) continue;
          const existing = planCounts.get(p) || { count: 0, revenue: 0 };
          existing.count++;
          planCounts.set(p, existing);
        }
      }
      const topPlans = Array.from(planCounts.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 5)
        .map(([plan, data]) => ({ plan, count: data.count, revenue: data.revenue }));

      results.push({
        department: dept,
        activeAccounts: active.length,
        onHoldAccounts: onHold.length,
        cancelledAccounts: cancelled.length,
        totalAccounts: records.length,
        activeMRR,
        atRiskMRR,
        avgARPU: active.length > 0 ? activeMRR / active.length : 0,
        prepaidPct: active.length > 0 ? (prepaidCount / active.length) * 100 : 0,
        topPlans,
      });
    }

    return results.sort((a, b) => b.activeMRR - a.activeMRR);
  }

  getRevenueByEntity(): (EntityRevenue & { activeFreeAccounts: number })[] {
    this.loadData();
    this.loadExcelData();
    const entityMap = new Map<string, SubscriberRecord[]>();

    for (const r of this.records) {
      const entity = COMPANY_MAP[r.company] || r.company;
      if (!entityMap.has(entity)) entityMap.set(entity, []);
      entityMap.get(entity)!.push(r);
    }

    const latest = this.getLatestExcelRevenue();
    const excelEntityRevenue: Record<string, number> = {
      'Access Haiti': latest ? latest.ahRevenue : 0,
      'Hainet': latest ? latest.hnRevenue : 0,
      'Tele Haiti': latest ? latest.thRevenue : 0,
    };

    return Array.from(entityMap.entries()).map(([entity, records]) => {
      const active = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Active' && r.planValue > 0);
      const activeFree = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Active' && r.planValue === 0);
      const onHold = records.filter((r: SubscriberRecord) => r.serviceStatus === 'On-Hold' && r.planValue > 0);
      const cancelled = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Cancelled');
      return {
        entity,
        activeAccounts: active.length,
        activeFreeAccounts: activeFree.length,
        totalAccounts: records.length,
        activeMRR: excelEntityRevenue[entity] || 0,
        onHoldMRR: 0,
        churnedAccounts: cancelled.length,
      };
    }).sort((a, b) => b.activeMRR - a.activeMRR);
  }

  getCityRevenue(department?: string): Array<{ city: string; department: string; activeAccounts: number; mrr: number }> {
    this.loadData();
    this.loadExcelData();

    const latest = this.getLatestExcelRevenue();
    const excelTotal = latest ? latest.totalRevenue : 0;
    const grossTotal = this.records
      .filter(r => r.serviceStatus === 'Active' && r.planValue > 0)
      .reduce((s, r) => s + r.planValue, 0);
    const revenueRatio = grossTotal > 0 ? excelTotal / grossTotal : 1;

    const cityMap = new Map<string, { department: string; active: number; mrr: number }>();

    for (const r of this.records) {
      if (r.serviceStatus !== 'Active') continue;
      if (department && r.department !== department) continue;
      const city = r.city || 'Unknown';
      const existing = cityMap.get(city) || { department: r.department, active: 0, mrr: 0 };
      existing.active++;
      existing.mrr += r.planValue * revenueRatio;
      cityMap.set(city, existing);
    }

    return Array.from(cityMap.entries())
      .map(([city, data]) => ({ city, department: data.department, activeAccounts: data.active, mrr: data.mrr }))
      .sort((a, b) => b.mrr - a.mrr)
      .slice(0, 30);
  }
}

export const subscriberService = new SubscriberService();

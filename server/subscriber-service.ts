import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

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

const TH_HTG_TO_USD_RATE = 131;

class SubscriberService {
  private records: SubscriberRecord[] = [];
  private loaded = false;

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
      let planValue = parseFloat(row['sale_amount'] || '0') || 0;
      if (company === 'TH') {
        planValue = planValue / TH_HTG_TO_USD_RATE;
      }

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
    const active = this.records.filter(r => r.serviceStatus === 'Active');
    const activePaying = active.filter(r => r.planValue > 0);
    const activeFree = active.filter(r => r.planValue === 0);
    const onHold = this.records.filter(r => r.serviceStatus === 'On-Hold');
    const onHoldPaying = onHold.filter(r => r.planValue > 0);
    const cancelled = this.records.filter(r => r.serviceStatus === 'Cancelled');

    return {
      totalAccounts: this.records.length,
      activeAccounts: activePaying.length,
      activeFreeAccounts: activeFree.length,
      onHoldAccounts: onHold.length,
      onHoldPayingAccounts: onHoldPaying.length,
      cancelledAccounts: cancelled.length,
      totalMRR: activePaying.reduce((s, r) => s + r.planValue, 0),
      onHoldMRR: onHoldPaying.reduce((s, r) => s + r.planValue, 0),
      atRiskMRR: onHoldPaying.reduce((s, r) => s + r.planValue, 0),
    };
  }

  getRevenueByDepartment(): DepartmentRevenue[] {
    this.loadData();
    const deptMap = new Map<string, SubscriberRecord[]>();

    for (const r of this.records) {
      const dept = r.department;
      if (!dept || dept === 'na' || dept === '' || dept === ' ') continue;
      const haitiDepts = ['Ouest', 'Artibonite', 'Nord', 'Sud', 'Centre', 'Sud-Est', 'Nippes', "Grand'Anse", 'Nord-Ouest', 'Nord-Est'];
      const mappedDept = haitiDepts.includes(dept) ? dept : 'Diaspora/Other';
      if (!deptMap.has(mappedDept)) deptMap.set(mappedDept, []);
      deptMap.get(mappedDept)!.push(r);
    }

    const results: DepartmentRevenue[] = [];

    for (const [dept, records] of Array.from(deptMap.entries())) {
      const active = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Active' && r.planValue > 0);
      const onHold = records.filter((r: SubscriberRecord) => r.serviceStatus === 'On-Hold' && r.planValue > 0);
      const cancelled = records.filter((r: SubscriberRecord) => r.serviceStatus === 'Cancelled');
      const activeMRR = active.reduce((s: number, r: SubscriberRecord) => s + r.planValue, 0);
      const atRiskMRR = onHold.reduce((s: number, r: SubscriberRecord) => s + r.planValue, 0);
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

  getRevenueByEntity(): EntityRevenue[] {
    this.loadData();
    const entityMap = new Map<string, SubscriberRecord[]>();

    for (const r of this.records) {
      const entity = COMPANY_MAP[r.company] || r.company;
      if (!entityMap.has(entity)) entityMap.set(entity, []);
      entityMap.get(entity)!.push(r);
    }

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
        activeMRR: active.reduce((s: number, r: SubscriberRecord) => s + r.planValue, 0),
        onHoldMRR: onHold.reduce((s: number, r: SubscriberRecord) => s + r.planValue, 0),
        churnedAccounts: cancelled.length,
      };
    }).sort((a, b) => b.activeMRR - a.activeMRR);
  }

  getCityRevenue(department?: string): Array<{ city: string; department: string; activeAccounts: number; mrr: number }> {
    this.loadData();
    const cityMap = new Map<string, { department: string; active: number; mrr: number }>();

    for (const r of this.records) {
      if (r.serviceStatus !== 'Active') continue;
      if (department && r.department !== department) continue;
      const city = r.city || 'Unknown';
      const existing = cityMap.get(city) || { department: r.department, active: 0, mrr: 0 };
      existing.active++;
      existing.mrr += r.planValue;
      cityMap.set(city, existing);
    }

    return Array.from(cityMap.entries())
      .map(([city, data]) => ({ city, department: data.department, activeAccounts: data.active, mrr: data.mrr }))
      .sort((a, b) => b.mrr - a.mrr)
      .slice(0, 30);
  }
}

export const subscriberService = new SubscriberService();

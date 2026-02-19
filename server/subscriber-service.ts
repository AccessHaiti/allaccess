import { BigQuery } from '@google-cloud/bigquery';
import * as fs from 'fs';
import * as path from 'path';

interface SubscriberSummary {
  totalAccounts: number;
  activeAccounts: number;
  activeFreeAccounts: number;
  onHoldAccounts: number;
  onHoldPayingAccounts: number;
  cancelledAccounts: number;
  totalMRR: number;
  onHoldMRR: number;
  atRiskMRR: number;
  dataMonth: string;
  averageChurn: number;
}

interface EntityRevenue {
  entity: string;
  activeAccounts: number;
  activeFreeAccounts: number;
  totalAccounts: number;
  activeMRR: number;
  onHoldMRR: number;
  churnedAccounts: number;
  churnRate: number;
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

const COMPANY_MAP: Record<string, string> = {
  'AH': 'Access Haiti',
  'HN': 'Hainet',
  'TH': 'Tele Haiti',
};

const FX_CTE = `
  fx_rates AS (
    SELECT 2020 as year, 95.0 as htg_per_usd UNION ALL
    SELECT 2021, 100.0 UNION ALL
    SELECT 2022, 115.0 UNION ALL
    SELECT 2023, 125.0 UNION ALL
    SELECT 2024, 131.0 UNION ALL
    SELECT 2025, 131.0 UNION ALL
    SELECT 2026, 131.0
  )
`;

const PROJECT_ID = 'looker-studio-htv';
const VW_ACCOUNT = 'IH_HTV_JPC.vw_Account_Info';
const VW_BILLING = 'IH_HTV_JPC.vw_Billing_Consolidated';

interface ArpuReportEntry {
  period: string;
  htv_total_revenue: number;
  htv_total_subs: number;
  htv_overall_arpu: number;
  ah_total_revenue: number;
  ah_total_subs: number;
  hn_total_revenue: number;
  hn_total_subs: number;
  th_total_revenue: number;
  th_total_subs: number;
  htv_total_churn: number;
  ah_total_churn: number;
  hn_total_churn: number;
  th_total_churn: number;
}

class SubscriberService {
  private bigquery: BigQuery | null = null;
  private arpuReport: ArpuReportEntry[] | null = null;
  private cache: {
    summary: SubscriberSummary | null;
    byEntity: EntityRevenue[] | null;
    byDepartment: DepartmentRevenue[] | null;
    lastRefresh: number;
  } = { summary: null, byEntity: null, byDepartment: null, lastRefresh: 0 };

  private loadArpuReport(): ArpuReportEntry[] {
    if (this.arpuReport) return this.arpuReport;
    const dataPath = path.join(process.cwd(), 'server', 'htv-arpu-report.json');
    this.arpuReport = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    return this.arpuReport!;
  }

  private getLatestCompleteMonth(): ArpuReportEntry | null {
    const report = this.loadArpuReport();
    const now = new Date();
    const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const completedMonths = report.filter(r => r.period < currentPeriod && r.htv_total_revenue != null);
    return completedMonths.length > 0 ? completedMonths[completedMonths.length - 1] : null;
  }

  private CACHE_TTL = 4 * 60 * 60 * 1000; // 4 hours

  private initializeBigQuery() {
    if (this.bigquery) return;
    const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (!credentials) throw new Error('BigQuery credentials not configured');

    let keyFile;
    try {
      keyFile = JSON.parse(credentials);
    } catch {
      try {
        keyFile = JSON.parse(Buffer.from(credentials, 'base64').toString('utf-8'));
      } catch {
        const cleaned = credentials.trim().replace(/\s+/g, ' ');
        keyFile = JSON.parse(cleaned);
      }
    }

    this.bigquery = new BigQuery({ projectId: PROJECT_ID, credentials: keyFile });
  }

  private isCacheValid(): boolean {
    if (!this.cache.summary) return false;
    const now = Date.now();
    const age = now - this.cache.lastRefresh;
    if (age > this.CACHE_TTL) return false;
    const refreshHour = 5;
    const lastRefreshDate = new Date(this.cache.lastRefresh);
    const todayRefresh = new Date();
    todayRefresh.setHours(refreshHour, 0, 0, 0);
    if (now >= todayRefresh.getTime() && lastRefreshDate < todayRefresh) return false;
    return true;
  }

  async loadData() {
    if (this.isCacheValid()) return;
    this.initializeBigQuery();
    console.log('🔄 Refreshing subscriber data from BigQuery...');

    try {
      await Promise.all([
        this.loadSummary(),
        this.loadByEntity(),
        this.loadByDepartment(),
      ]);
      this.cache.lastRefresh = Date.now();
      console.log('✅ Subscriber data refreshed from BigQuery');
    } catch (error) {
      console.error('❌ Failed to refresh subscriber data from BigQuery:', error);
      if (this.cache.summary) {
        console.log('⚠️ Using stale cache data');
        return;
      }
      throw error;
    }
  }

  private async loadSummary() {
    const accountQuery = `
      SELECT
        COUNT(*) as total_accounts,
        COUNTIF(service_status = 'Active' AND plan_value > 0) as active_paying,
        COUNTIF(service_status = 'Active' AND (plan_value = 0 OR plan_value IS NULL)) as active_free,
        COUNTIF(service_status = 'On-Hold') as on_hold,
        COUNTIF(service_status = 'On-Hold' AND plan_value > 0) as on_hold_paying,
        COUNTIF(service_status = 'Cancelled') as cancelled
      FROM \`${PROJECT_ID}.${VW_ACCOUNT}\`
    `;

    const mrrQuery = `
      WITH ${FX_CTE},
      monthly_totals AS (
        SELECT
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as unique_accounts
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND status = 'Active'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
        GROUP BY period
        ORDER BY period DESC
      ),
      best_month AS (
        SELECT period
        FROM monthly_totals
        ORDER BY unique_accounts DESC
        LIMIT 1
      )
      SELECT
        bm.period as data_month,
        SUM(CASE
          WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0)
          ELSE b.amount
        END) as total_mrr,
        SUM(CASE
          WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0)
          ELSE b.amount
        END) as total_mrr_all_status,
        COUNT(DISTINCT b.account_id) as billing_subscribers
      FROM \`${PROJECT_ID}.${VW_BILLING}\` b
      LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM TIMESTAMP(b.CHARGED_TIME)) = fx.year
      CROSS JOIN best_month bm
      WHERE FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) = bm.period
        AND b.trans_type = 'Subscription'
        AND b.status = 'Active'
      GROUP BY bm.period
    `;

    const onHoldMrrQuery = `
      WITH ${FX_CTE},
      monthly_totals AS (
        SELECT
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as unique_accounts
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
        GROUP BY period
        ORDER BY period DESC
      ),
      best_month AS (
        SELECT period
        FROM monthly_totals
        ORDER BY unique_accounts DESC
        LIMIT 1
      )
      SELECT
        SUM(CASE
          WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0)
          ELSE b.amount
        END) as on_hold_mrr
      FROM \`${PROJECT_ID}.${VW_BILLING}\` b
      LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM TIMESTAMP(b.CHARGED_TIME)) = fx.year
      CROSS JOIN best_month bm
      WHERE FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) = bm.period
        AND b.trans_type = 'Subscription'
        AND b.status = 'On-Hold'
    `;

    const churnQuery = `
      WITH monthly_subs AS (
        SELECT
          HTV_Company as company,
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as subs
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND status = 'Active'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 365 DAY)
          AND FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) < FORMAT_DATE('%Y-%m', CURRENT_DATE())
        GROUP BY company, period
      ),
      churn_calc AS (
        SELECT
          curr.company,
          curr.period,
          prev.subs as prev_subs,
          curr.subs as curr_subs,
          SAFE_DIVIDE(GREATEST(prev.subs - curr.subs, 0), prev.subs) * 100 as churn_rate
        FROM monthly_subs curr
        JOIN monthly_subs prev ON curr.company = prev.company
          AND curr.period = FORMAT_DATE('%Y-%m', DATE_ADD(PARSE_DATE('%Y-%m', prev.period), INTERVAL 1 MONTH))
        WHERE prev.subs > 0
      )
      SELECT
        company as COMPANY,
        AVG(churn_rate) as avg_churn
      FROM churn_calc
      GROUP BY company
    `;

    const [[accountRows], [mrrRows], [onHoldRows], [churnRows]] = await Promise.all([
      this.bigquery!.query({ query: accountQuery }),
      this.bigquery!.query({ query: mrrQuery }),
      this.bigquery!.query({ query: onHoldMrrQuery }),
      this.bigquery!.query({ query: churnQuery }),
    ]);

    const acct = accountRows[0] || {};
    const mrr = mrrRows[0] || {};
    const onHoldMrr = parseFloat(onHoldRows[0]?.on_hold_mrr) || 0;

    const churnByEntity: Record<string, number> = {};
    for (const row of churnRows) {
      churnByEntity[row.COMPANY] = parseFloat(row.avg_churn) || 0;
    }
    const churnValues = Object.values(churnByEntity);
    const avgChurn = churnValues.length > 0 ? churnValues.reduce((a, b) => a + b, 0) / churnValues.length : 0;

    const refMonth = this.getLatestCompleteMonth();
    const totalMRR = refMonth ? refMonth.htv_total_revenue : (parseFloat(mrr.total_mrr) || 0);
    const uniqueAccounts = parseInt(mrr.billing_subscribers) || 0;
    const dataMonth = refMonth ? refMonth.period : (mrr.data_month || 'unknown');
    const refChurn = refMonth ? (refMonth.htv_total_churn * 100) : avgChurn;

    console.log(`📊 CEO data (JSON ref MRR, BQ unique accounts): MRR=$${totalMRR.toFixed(0)}, Unique Accounts=${uniqueAccounts}, Month=${dataMonth}, Churn=${refChurn.toFixed(2)}%`);

    this.cache.summary = {
      totalAccounts: parseInt(acct.total_accounts) || 0,
      activeAccounts: uniqueAccounts,
      activeFreeAccounts: parseInt(acct.active_free) || 0,
      onHoldAccounts: parseInt(acct.on_hold) || 0,
      onHoldPayingAccounts: parseInt(acct.on_hold_paying) || 0,
      cancelledAccounts: parseInt(acct.cancelled) || 0,
      totalMRR,
      onHoldMRR: onHoldMrr,
      atRiskMRR: onHoldMrr,
      dataMonth,
      averageChurn: refChurn,
    };
  }

  private async loadByEntity() {
    const query = `
      WITH ${FX_CTE},
      monthly_totals AS (
        SELECT
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as unique_accounts
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND status = 'Active'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
        GROUP BY period
      ),
      best_month AS (
        SELECT period FROM monthly_totals ORDER BY unique_accounts DESC LIMIT 1
      ),
      entity_mrr AS (
        SELECT
          b.HTV_Company as company,
          SUM(CASE
            WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0)
            ELSE b.amount
          END) as active_mrr
        FROM \`${PROJECT_ID}.${VW_BILLING}\` b
        LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM TIMESTAMP(b.CHARGED_TIME)) = fx.year
        CROSS JOIN best_month bm
        WHERE FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) = bm.period
          AND b.trans_type = 'Subscription'
          AND b.status = 'Active'
        GROUP BY b.HTV_Company
      ),
      entity_on_hold AS (
        SELECT
          b.HTV_Company as company,
          SUM(CASE
            WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0)
            ELSE b.amount
          END) as on_hold_mrr
        FROM \`${PROJECT_ID}.${VW_BILLING}\` b
        LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM TIMESTAMP(b.CHARGED_TIME)) = fx.year
        CROSS JOIN best_month bm
        WHERE FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) = bm.period
          AND b.trans_type = 'Subscription'
          AND b.status = 'On-Hold'
        GROUP BY b.HTV_Company
      ),
      entity_accounts AS (
        SELECT
          COMPANY,
          COUNTIF(service_status = 'Active' AND plan_value > 0) as active_paying,
          COUNTIF(service_status = 'Active' AND (plan_value = 0 OR plan_value IS NULL)) as active_free,
          COUNT(*) as total_accounts,
          COUNTIF(service_status = 'Cancelled') as cancelled
        FROM \`${PROJECT_ID}.${VW_ACCOUNT}\`
        GROUP BY COMPANY
      ),
      billing_churn AS (
        SELECT
          HTV_Company as company,
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as subs
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND status = 'Active'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 365 DAY)
          AND FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) < FORMAT_DATE('%Y-%m', CURRENT_DATE())
        GROUP BY company, period
      ),
      churn_pairs AS (
        SELECT
          curr.company,
          SAFE_DIVIDE(GREATEST(prev.subs - curr.subs, 0), prev.subs) * 100 as churn_rate
        FROM billing_churn curr
        JOIN billing_churn prev ON curr.company = prev.company
          AND curr.period = FORMAT_DATE('%Y-%m', DATE_ADD(PARSE_DATE('%Y-%m', prev.period), INTERVAL 1 MONTH))
        WHERE prev.subs > 0
      ),
      entity_churn AS (
        SELECT company as COMPANY, AVG(churn_rate) as churn_rate
        FROM churn_pairs
        GROUP BY company
      )
      SELECT
        ea.COMPANY,
        ea.active_paying,
        ea.active_free,
        ea.total_accounts,
        ea.cancelled,
        COALESCE(em.active_mrr, 0) as active_mrr,
        COALESCE(eoh.on_hold_mrr, 0) as on_hold_mrr,
        COALESCE(ec.churn_rate, 0) as churn_rate
      FROM entity_accounts ea
      LEFT JOIN entity_mrr em ON ea.COMPANY = em.company
      LEFT JOIN entity_on_hold eoh ON ea.COMPANY = eoh.company
      LEFT JOIN entity_churn ec ON ea.COMPANY = ec.COMPANY
      ORDER BY active_mrr DESC
    `;

    const [rows] = await this.bigquery!.query({ query });

    const refMonth = this.getLatestCompleteMonth();
    const entityRefMap: Record<string, { revenue: number; churn: number }> = {};
    if (refMonth) {
      entityRefMap['AH'] = { revenue: refMonth.ah_total_revenue, churn: (refMonth.ah_total_churn || 0) * 100 };
      entityRefMap['HN'] = { revenue: refMonth.hn_total_revenue, churn: (refMonth.hn_total_churn || 0) * 100 };
      entityRefMap['TH'] = { revenue: refMonth.th_total_revenue, churn: (refMonth.th_total_churn || 0) * 100 };
    }

    const entityBillingAccounts = await this.getEntityBillingAccounts();

    this.cache.byEntity = rows.map((row: any) => {
      const ref = entityRefMap[row.COMPANY];
      const billingAccts = entityBillingAccounts[row.COMPANY] || 0;
      return {
        entity: COMPANY_MAP[row.COMPANY] || row.COMPANY,
        activeAccounts: billingAccts || parseInt(row.active_paying) || 0,
        activeFreeAccounts: parseInt(row.active_free) || 0,
        totalAccounts: parseInt(row.total_accounts) || 0,
        activeMRR: ref ? ref.revenue : (parseFloat(row.active_mrr) || 0),
        onHoldMRR: parseFloat(row.on_hold_mrr) || 0,
        churnedAccounts: parseInt(row.cancelled) || 0,
        churnRate: ref ? ref.churn : (parseFloat(row.churn_rate) || 0),
      };
    });
  }

  private async getEntityBillingAccounts(): Promise<Record<string, number>> {
    const query = `
      WITH monthly_totals AS (
        SELECT
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as unique_accounts
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND status = 'Active'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
        GROUP BY period
        ORDER BY period DESC
      ),
      best_month AS (
        SELECT period FROM monthly_totals ORDER BY unique_accounts DESC LIMIT 1
      )
      SELECT
        HTV_Company,
        COUNT(DISTINCT account_id) as unique_accounts
      FROM \`${PROJECT_ID}.${VW_BILLING}\` b
      CROSS JOIN best_month bm
      WHERE FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) = bm.period
        AND b.trans_type = 'Subscription'
        AND b.status = 'Active'
      GROUP BY HTV_Company
    `;
    const [rows] = await this.bigquery!.query({ query });
    const result: Record<string, number> = {};
    for (const row of rows) {
      result[row.HTV_Company] = parseInt(row.unique_accounts) || 0;
    }
    return result;
  }

  private async loadByDepartment() {
    const query = `
      WITH ${FX_CTE},
      monthly_totals AS (
        SELECT
          FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(CHARGED_TIME)) as period,
          COUNT(DISTINCT account_id) as unique_accounts
        FROM \`${PROJECT_ID}.${VW_BILLING}\`
        WHERE trans_type = 'Subscription'
          AND status = 'Active'
          AND TIMESTAMP(CHARGED_TIME) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 90 DAY)
        GROUP BY period
      ),
      best_month AS (
        SELECT period FROM monthly_totals ORDER BY unique_accounts DESC LIMIT 1
      ),
      dept_billing AS (
        SELECT
          b.department,
          SUM(CASE
            WHEN b.status = 'Active' THEN
              CASE WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0) ELSE b.amount END
            ELSE 0
          END) as active_mrr,
          SUM(CASE
            WHEN b.status = 'On-Hold' THEN
              CASE WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0) ELSE b.amount END
            ELSE 0
          END) as at_risk_mrr,
          COUNT(DISTINCT CASE WHEN b.status = 'Active' THEN b.account_id END) as billing_accounts,
          COUNTIF(b.payment_type = 'Prepaid' AND b.status = 'Active') as prepaid_count,
          COUNTIF(b.status = 'Active') as total_txns
        FROM \`${PROJECT_ID}.${VW_BILLING}\` b
        LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM TIMESTAMP(b.CHARGED_TIME)) = fx.year
        CROSS JOIN best_month bm
        WHERE FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) = bm.period
          AND b.trans_type = 'Subscription'
          AND b.status IN ('Active', 'On-Hold')
          AND b.department IS NOT NULL AND b.department != ''
        GROUP BY b.department
      ),
      dept_accounts AS (
        SELECT
          sub_state as department,
          COUNTIF(service_status = 'Active' AND plan_value > 0) as active_accounts,
          COUNTIF(service_status = 'On-Hold') as on_hold_accounts,
          COUNTIF(service_status = 'Cancelled') as cancelled_accounts,
          COUNT(*) as total_accounts
        FROM \`${PROJECT_ID}.${VW_ACCOUNT}\`
        WHERE sub_state IS NOT NULL AND sub_state != ''
        GROUP BY sub_state
      )
      SELECT
        COALESCE(da.department, db.department) as department,
        COALESCE(da.active_accounts, 0) as active_accounts,
        COALESCE(da.on_hold_accounts, 0) as on_hold_accounts,
        COALESCE(da.cancelled_accounts, 0) as cancelled_accounts,
        COALESCE(da.total_accounts, 0) as total_accounts,
        COALESCE(db.active_mrr, 0) as active_mrr,
        COALESCE(db.at_risk_mrr, 0) as at_risk_mrr,
        COALESCE(db.billing_accounts, 0) as billing_accounts,
        SAFE_DIVIDE(COALESCE(db.prepaid_count, 0), COALESCE(db.total_txns, 1)) * 100 as prepaid_pct
      FROM dept_accounts da
      FULL OUTER JOIN dept_billing db ON da.department = db.department
      WHERE COALESCE(da.department, db.department) IS NOT NULL
      ORDER BY active_mrr DESC
    `;

    const [rows] = await this.bigquery!.query({ query });

    this.cache.byDepartment = rows.map((row: any) => {
      const activeAccounts = parseInt(row.active_accounts) || 0;
      const activeMRR = parseFloat(row.active_mrr) || 0;
      return {
        department: row.department || 'Unknown',
        activeAccounts,
        onHoldAccounts: parseInt(row.on_hold_accounts) || 0,
        cancelledAccounts: parseInt(row.cancelled_accounts) || 0,
        totalAccounts: parseInt(row.total_accounts) || 0,
        activeMRR,
        atRiskMRR: parseFloat(row.at_risk_mrr) || 0,
        avgARPU: activeAccounts > 0 ? activeMRR / activeAccounts : 0,
        prepaidPct: parseFloat(row.prepaid_pct) || 0,
        topPlans: [],
      };
    });
  }

  getSummary(): SubscriberSummary {
    if (!this.cache.summary) {
      return {
        totalAccounts: 0, activeAccounts: 0, activeFreeAccounts: 0,
        onHoldAccounts: 0, onHoldPayingAccounts: 0, cancelledAccounts: 0,
        totalMRR: 0, onHoldMRR: 0, atRiskMRR: 0, dataMonth: 'loading', averageChurn: 0,
      };
    }
    return this.cache.summary;
  }

  getRevenueByEntity(): EntityRevenue[] {
    return this.cache.byEntity || [];
  }

  getRevenueByDepartment(): DepartmentRevenue[] {
    return this.cache.byDepartment || [];
  }

  async getMonthlyRevenueForCorrelation(): Promise<Array<{ month: string; totalMRR: number; ah: number; hn: number; th: number }>> {
    this.initializeBigQuery();
    const query = `
      WITH ${FX_CTE}
      SELECT
        FORMAT_TIMESTAMP('%Y-%m', TIMESTAMP(b.CHARGED_TIME)) as month,
        SUM(CASE
          WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0)
          ELSE b.amount
        END) as total_mrr,
        SUM(CASE WHEN b.HTV_Company = 'AH' THEN b.amount ELSE 0 END) as ah,
        SUM(CASE WHEN b.HTV_Company = 'HN' THEN b.amount ELSE 0 END) as hn,
        SUM(CASE WHEN b.HTV_Company = 'TH' THEN b.amount / COALESCE(fx.htg_per_usd, 131.0) ELSE 0 END) as th
      FROM \`${PROJECT_ID}.${VW_BILLING}\` b
      LEFT JOIN fx_rates fx ON EXTRACT(YEAR FROM TIMESTAMP(b.CHARGED_TIME)) = fx.year
      WHERE b.trans_type = 'Subscription'
        AND b.status = 'Active'
        AND TIMESTAMP(b.CHARGED_TIME) >= TIMESTAMP('2024-06-01')
      GROUP BY month
      ORDER BY month
    `;
    const [rows] = await this.bigquery!.query({ query });
    return rows.map((r: any) => ({
      month: r.month,
      totalMRR: parseFloat(r.total_mrr) || 0,
      ah: parseFloat(r.ah) || 0,
      hn: parseFloat(r.hn) || 0,
      th: parseFloat(r.th) || 0,
    }));
  }
}

export const subscriberService = new SubscriberService();

import { BigQuery } from '@google-cloud/bigquery';

interface FXRate {
  date: string;
  htg_per_usd: number;
}

class FXRatesFetcher {
  private bigquery: BigQuery | null = null;
  private projectId: string;
  private datasetId: string = 'billing_data_dataset';
  private tableId: string = 'fx_rates';

  constructor() {
    this.projectId = 'looker-studio-htv';
  }

  async initialize() {
    const credentialsJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    
    if (!credentialsJson) {
      throw new Error('GOOGLE_APPLICATION_CREDENTIALS_JSON not found');
    }

    const credentials = JSON.parse(credentialsJson);
    this.bigquery = new BigQuery({
      projectId: this.projectId,
      credentials: credentials,
    });

    console.log('✅ BigQuery initialized for FX rates fetcher');
  }

  async fetchFXRates(startDate: string, endDate: string): Promise<FXRate[]> {
    const url = 'https://api.exchangerate.host/timeseries';
    const params = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
      base: 'USD',
      symbols: 'HTG'
    });

    try {
      console.log(`Fetching FX rates from ${startDate} to ${endDate}...`);
      const response = await fetch(`${url}?${params}`);
      const data = await response.json();

      if (!data.success || !data.rates) {
        throw new Error(`API returned error: ${JSON.stringify(data)}`);
      }

      const rates: FXRate[] = [];
      for (const [date, values] of Object.entries(data.rates)) {
        if (typeof values === 'object' && values !== null && 'HTG' in values) {
          rates.push({
            date: date,
            htg_per_usd: (values as { HTG: number }).HTG
          });
        }
      }

      console.log(`✅ Fetched ${rates.length} FX rates`);
      return rates;
    } catch (error) {
      console.error('Error fetching FX rates:', error);
      throw error;
    }
  }

  async createFXTable() {
    if (!this.bigquery) {
      throw new Error('BigQuery not initialized');
    }

    const schema = [
      { name: 'date', type: 'DATE', mode: 'REQUIRED' },
      { name: 'htg_per_usd', type: 'FLOAT64', mode: 'REQUIRED' },
      { name: 'usd_per_htg', type: 'FLOAT64', mode: 'REQUIRED' },
      { name: 'created_at', type: 'TIMESTAMP', mode: 'REQUIRED' }
    ];

    try {
      const dataset = this.bigquery.dataset(this.datasetId);
      const [table] = await dataset.createTable(this.tableId, { schema });
      console.log(`✅ Table ${this.tableId} created successfully`);
      return table;
    } catch (error: any) {
      if (error.code === 409) {
        console.log(`Table ${this.tableId} already exists`);
      } else {
        console.error('Error creating table:', error);
        throw error;
      }
    }
  }

  async insertFXRates(rates: FXRate[]) {
    if (!this.bigquery) {
      throw new Error('BigQuery not initialized');
    }

    const rows = rates.map(rate => ({
      date: rate.date,
      htg_per_usd: rate.htg_per_usd,
      usd_per_htg: 1 / rate.htg_per_usd,
      created_at: new Date().toISOString()
    }));

    try {
      const dataset = this.bigquery.dataset(this.datasetId);
      const table = dataset.table(this.tableId);
      
      await table.insert(rows);
      console.log(`✅ Inserted ${rows.length} FX rates into BigQuery`);
    } catch (error) {
      console.error('Error inserting FX rates:', error);
      throw error;
    }
  }

  async fetchAndStoreAllRates() {
    await this.initialize();
    await this.createFXTable();

    const startYear = 2020;
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();

    const allRates: FXRate[] = [];

    for (let year = startYear; year <= currentYear; year++) {
      const startDate = `${year}-01-01`;
      const endDate = year === currentYear 
        ? currentDate.toISOString().split('T')[0]
        : `${year}-12-31`;

      const rates = await this.fetchFXRates(startDate, endDate);
      allRates.push(...rates);

      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`\nTotal rates fetched: ${allRates.length}`);
    console.log(`Date range: ${allRates[0]?.date} to ${allRates[allRates.length - 1]?.date}`);

    if (allRates.length > 0) {
      await this.insertFXRates(allRates);
      console.log('\n✅ All FX rates stored successfully!');
    }
  }
}

export default FXRatesFetcher;

const isMainModule = import.meta.url === `file://${process.argv[1]}`;

if (isMainModule) {
  const fetcher = new FXRatesFetcher();
  fetcher.fetchAndStoreAllRates()
    .then(() => {
      console.log('\n🎉 FX rates sync completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ FX rates sync failed:', error);
      process.exit(1);
    });
}

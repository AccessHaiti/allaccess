import { BigQuery } from '@google-cloud/bigquery';

async function checkTable() {
  const projectId = 'looker-studio-htv';
  const datasetId = 'billing_data_dataset';
  
  const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  let keyFile;
  try {
    keyFile = JSON.parse(credentials!);
  } catch (e: any) {
    try {
      keyFile = JSON.parse(Buffer.from(credentials!, 'base64').toString('utf-8'));
    } catch {
      keyFile = JSON.parse(credentials!.trim().replace(/\s+/g, ' '));
    }
  }
  
  const bigquery = new BigQuery({ projectId, credentials: keyFile });

  const [metadata] = await bigquery.dataset(datasetId).table('sales_htv').getMetadata();
  
  console.log('\nSales_HTV Schema:');
  metadata.schema.fields.forEach((field: any) => {
    console.log(`  ${field.name}: ${field.type}${field.mode ? ` (${field.mode})` : ''}`);
  });
}

checkTable().catch(console.error);

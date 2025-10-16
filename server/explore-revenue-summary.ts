import { BigQuery } from '@google-cloud/bigquery';

async function exploreRevenueTable() {
  const projectId = 'looker-studio-htv';
  const datasetId = 'htv_analytics';
  
  const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credentials) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS_JSON is required');
  }
  
  let keyFile;
  try {
    keyFile = JSON.parse(credentials);
  } catch (error: any) {
    try {
      const decoded = Buffer.from(credentials, 'base64').toString('utf-8');
      keyFile = JSON.parse(decoded);
    } catch (error2) {
      const cleanedCredentials = credentials.trim().replace(/\s+/g, ' ');
      keyFile = JSON.parse(cleanedCredentials);
    }
  }
  
  const bigquery = new BigQuery({
    projectId,
    credentials: keyFile,
  });

  console.log('\n========== revenue_summary ==========');
  
  // Get table schema
  const [metadata] = await bigquery
    .dataset(datasetId)
    .table('revenue_summary')
    .getMetadata();
  
  console.log('\nSchema:');
  metadata.schema.fields.forEach((field: any) => {
    console.log(`  ${field.name}: ${field.type}`);
  });
  
  // Get sample data
  const query = `
    SELECT *
    FROM \`${projectId}.${datasetId}.revenue_summary\`
    ORDER BY date DESC
    LIMIT 5
  `;
  
  const [rows] = await bigquery.query({ query });
  console.log('\nSample data (most recent):');
  console.log(JSON.stringify(rows, null, 2));
  
  // Get row count
  const countQuery = `SELECT COUNT(*) as cnt FROM \`${projectId}.${datasetId}.revenue_summary\``;
  const [countRows] = await bigquery.query({ query: countQuery });
  console.log('\nTotal rows:', countRows[0].cnt);
}

exploreRevenueTable().catch(console.error);

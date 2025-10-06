import { BigQuery } from '@google-cloud/bigquery';

async function setupFXRates() {
  const credentialsJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  
  if (!credentialsJson) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS_JSON not found');
  }

  const credentials = JSON.parse(credentialsJson);
  const bigquery = new BigQuery({
    projectId: 'looker-studio-htv',
    credentials: credentials,
  });

  console.log('✅ BigQuery initialized');

  // Create table
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS \`looker-studio-htv.billing_data_dataset.fx_rates_annual\` (
      year INT64 NOT NULL,
      htg_per_usd FLOAT64 NOT NULL,
      usd_per_htg FLOAT64 NOT NULL
    )
  `;

  console.log('Creating fx_rates_annual table...');
  await bigquery.query(createTableQuery);
  console.log('✅ Table created or already exists');

  // Delete existing data
  const deleteQuery = `
    DELETE FROM \`looker-studio-htv.billing_data_dataset.fx_rates_annual\`
    WHERE year >= 2020
  `;
  
  console.log('Clearing existing data...');
  await bigquery.query(deleteQuery);
  console.log('✅ Existing data cleared');

  // Insert annual FX rates (approximations based on historical averages)
  const insertQuery = `
    INSERT INTO \`looker-studio-htv.billing_data_dataset.fx_rates_annual\` (year, htg_per_usd, usd_per_htg)
    VALUES
      (2020, 95.0, 0.010526),
      (2021, 100.0, 0.010000),
      (2022, 115.0, 0.008696),
      (2023, 125.0, 0.008000),
      (2024, 131.0, 0.007634),
      (2025, 131.0, 0.007634)
  `;

  console.log('Inserting FX rates...');
  await bigquery.query(insertQuery);
  console.log('✅ FX rates inserted successfully');

  // Verify data
  const verifyQuery = `
    SELECT * FROM \`looker-studio-htv.billing_data_dataset.fx_rates_annual\`
    ORDER BY year
  `;

  const [rows] = await bigquery.query(verifyQuery);
  console.log('\n📊 FX Rates in table:');
  console.table(rows);
  
  console.log('\n🎉 FX rates setup completed successfully!');
}

setupFXRates()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  });

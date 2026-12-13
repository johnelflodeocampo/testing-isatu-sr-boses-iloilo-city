const { Pool } = require('pg');
const { attachDatabasePool } = require('@vercel/functions');

const databaseUrl = process.env.DATABASE_URL?.trim();
if (
  !databaseUrl ||
  databaseUrl.includes('CHANGE_ME') ||
  databaseUrl.includes('YOUR_DATABASE_PASSWORD') ||
  databaseUrl.includes('YOUR_PROJECT_REF')
) {
  throw new Error(
    'Set DATABASE_URL to the PostgreSQL connection URI from Supabase Dashboard > Connect and replace its placeholders with your database password.',
  );
}

let parsedDatabaseUrl;
try {
  parsedDatabaseUrl = new URL(databaseUrl);
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL connection URI.');
}
if (!['postgres:', 'postgresql:'].includes(parsedDatabaseUrl.protocol)) {
  throw new Error(
    'DATABASE_URL must be a PostgreSQL connection URI from Supabase Dashboard > Connect. ' +
      'The Supabase HTTPS project URL and publishable/secret API keys are not PostgreSQL credentials.',
  );
}

const transactionPoolerSetting = process.env.DB_TRANSACTION_POOLER?.trim().toLowerCase();
if (transactionPoolerSetting && !['true', 'false'].includes(transactionPoolerSetting)) {
  throw new Error('DB_TRANSACTION_POOLER must be "true" or "false".');
}
const useTransactionPooler = transactionPoolerSetting === 'true';
if (useTransactionPooler && (
  parsedDatabaseUrl.port !== '6543'
  || !parsedDatabaseUrl.hostname.endsWith('.pooler.supabase.com')
  || !parsedDatabaseUrl.username.startsWith('boses_app.')
)) {
  throw new Error(
    'DB_TRANSACTION_POOLER=true requires a Supabase transaction-pooler URI on port 6543 ' +
      'authenticated as boses_app.<project-ref>.',
  );
}

const caContent = process.env.SUPABASE_DB_CA_CERT_CONTENT
  ?.trim()
  .replace(/^(['"])([\s\S]*)\1$/, '$2')
  ?.replace(/\\n/g, '\n')
  .trim();
if (!caContent) {
  throw new Error('Set SUPABASE_DB_CA_CERT_CONTENT to the Supabase database CA PEM.');
}
if (
  !caContent.includes('-----BEGIN CERTIFICATE-----')
  || !caContent.includes('-----END CERTIFICATE-----')
) {
  throw new Error('SUPABASE_DB_CA_CERT_CONTENT must contain a PEM certificate.');
}
const ssl = { ca: caContent, rejectUnauthorized: true };
const poolConnectionUrl = new URL(databaseUrl);
for (const parameter of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
  poolConnectionUrl.searchParams.delete(parameter);
}

const maxPoolSize = Number(process.env.DB_POOL_MAX || (process.env.VERCEL ? 1 : 2));
if (!Number.isInteger(maxPoolSize) || maxPoolSize < 1 || maxPoolSize > 20) {
  throw new Error('DB_POOL_MAX must be an integer between 1 and 20.');
}

const poolOptions = {
  connectionString: poolConnectionUrl.toString(),
  ssl,
  max: maxPoolSize,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10000,
};
if (!useTransactionPooler) poolOptions.options = '-c role=boses_app';

const pool = new Pool(poolOptions);
if (process.env.VERCEL) attachDatabasePool(pool);

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

module.exports = pool;

require("dotenv").config();
const { Sequelize } = require("sequelize");

const tenantDbNames = [
  "tenant_12345",
  "tenant_123456",
  "tenant_182028",
  "tenant_516020",
  "tenant_54321",
  "tenant_57562",
  "tenant_575626",
  "tenant_57663",
];

async function migrate(dbName) {
  const sequelize = new Sequelize(
    dbName,
    process.env.DB_USER,
    process.env.DB_PASS,
    { host: process.env.DB_HOST, port: process.env.DB_PORT, dialect: "postgres", logging: false }
  );

  try {
    await sequelize.authenticate();
    console.log(`\nConnected to ${dbName}`);

    await sequelize.query(`
      ALTER TABLE ledger_entries
        ADD COLUMN IF NOT EXISTS type VARCHAR(255) NOT NULL DEFAULT 'Expense'
    `);
    console.log(`  ✓ type column added to ${dbName} (existing rows backfilled as 'Expense')`);
  } catch (err) {
    if (err.message.includes("does not exist")) {
      console.log(`  - Skipping ${dbName} (table ledger_entries does not exist yet)`);
    } else {
      console.error(`  ✗ Error on ${dbName}:`, err.message);
    }
  } finally {
    await sequelize.close();
  }
}

(async () => {
  for (const name of tenantDbNames) {
    await migrate(name);
  }
  console.log("\nMigration complete for all tenants.");
})();

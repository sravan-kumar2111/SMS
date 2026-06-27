require("dotenv").config();
const { Sequelize, Op } = require("sequelize");

const tenantDbNames = [
  "tenant_30800",
  "tenant_30808",
  "tenant_ALC",
  "tenant_ALC vij",
  "tenant_Raji12",
  "tenant_Raji123",
  "tenant_SDMSMK123",
  "tenant_Sla96",
  "tenant_svu1",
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
      ALTER TABLE fee_concessions
        ADD COLUMN IF NOT EXISTS concession_type VARCHAR(255),
        ADD COLUMN IF NOT EXISTS amount_type VARCHAR(255) NOT NULL DEFAULT 'fixed',
        ADD COLUMN IF NOT EXISTS amount FLOAT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS applicable_on VARCHAR(255),
        ADD COLUMN IF NOT EXISTS reason TEXT,
        ADD COLUMN IF NOT EXISTS effective_from DATE,
        ADD COLUMN IF NOT EXISTS effective_until DATE
    `);
    console.log(`  ✓ New columns added to ${dbName}`);

    await sequelize.query(`
      ALTER TABLE fee_concessions
        DROP COLUMN IF EXISTS name,
        DROP COLUMN IF EXISTS code,
        DROP COLUMN IF EXISTS description,
        DROP COLUMN IF EXISTS "discountType",
        DROP COLUMN IF EXISTS "discountValue",
        DROP COLUMN IF EXISTS "applicableTo",
        DROP COLUMN IF EXISTS "validUntil"
    `);
    console.log(`  ✓ Old columns dropped from ${dbName}`);
  } catch (err) {
    if (err.message.includes('does not exist')) {
      console.log(`  - Skipping ${dbName} (table fee_concessions does not exist yet)`);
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

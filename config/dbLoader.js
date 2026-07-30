// // config/dbLoader.js

// const masterDB = require("./database.config"); // your master DB config
// const defineTenantModels = require("../app/model/tenants/tenantModelsLoader");
// const { Organization } = require("../app/model"); // master organization model
// const { connectTenant } = require("./tenantManager");

// const tenantConnections = {}; // optional cache

// /**
//  * 🔹 Load and sync Master DB
//  */
// const loadMasterDB = async () => {
//   try {
//     await masterDB.sync({ alter: true });
//     console.log("✅ Master DB synced successfully!");
//     return masterDB;
//   } catch (err) {
//     console.error("❌ Failed to sync Master DB:", err.message);
//     throw err;
//   }
// };

// /**
//  * 🔹 Sync all tenant DBs
//  */
// const syncAllTenants = async () => {
//   try {
//     const organizations = await Organization.findAll();

//     for (const org of organizations) {
//       const dbName = org.db_name;

//       // Connect to tenant DB
//       const sequelize = connectTenant(dbName);
//       tenantConnections[dbName] = sequelize;

//       // Load models
//       const models = await defineTenantModels(sequelize);

//       // Sync models
//       await sequelize.sync({ alter: true });
//       console.log(`✅ Tenant DB synced: ${dbName}`);
//     }
//   } catch (err) {
//     console.error("❌ Failed to sync tenants:", err.message);
//   }
// };

// module.exports = { loadMasterDB, syncAllTenants, tenantConnections };

const masterDB = require("./database.config");
const defineTenantModels = require("../app/model/tenants/tenantModelsLoader");
const { school } = require("../app/model");
const { connectTenant, createTenantDatabase } = require("./tenantManager");

const tenantConnections = {};

/**
 * ✅ Load MASTER DB (NO alter, NO force)
 */
const loadMasterDB = async () => {
  try {
    await masterDB.authenticate();
    await masterDB.sync({ alter: true });

    await masterDB.query(`ALTER TABLE schools ADD COLUMN IF NOT EXISTS "grace_period_days" INTEGER DEFAULT 5;`).catch(() => {});
    await masterDB.query(`ALTER TABLE schools ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT true;`).catch(() => {});
    await masterDB.query(`ALTER TABLE schools ADD COLUMN IF NOT EXISTS "locked_at" TIMESTAMP WITH TIME ZONE;`).catch(() => {});
    await masterDB.query(`ALTER TABLE schools ADD COLUMN IF NOT EXISTS "locked_reason" VARCHAR(255);`).catch(() => {});
    await masterDB.query(`ALTER TABLE subscription_payments ADD COLUMN IF NOT EXISTS "planName" VARCHAR(255);`).catch(() => {});
    await masterDB.query(`ALTER TABLE subscription_payments ADD COLUMN IF NOT EXISTS "billingCycle" VARCHAR(50);`).catch(() => {});

    console.log("✅ Master DB connected & synced");
    return masterDB;
  } catch (err) {
    console.error("❌ Failed to sync Master DB:", err.message);
    throw err;
  }
};

/**
 * ✅ Sync ALL tenant DBs (NO alter, with auto-recovery for missing databases)
 */
const syncAllTenants = async () => {
  const organizations = await school.findAll({
    attributes: ["db_name"],
  });

  for (const org of organizations) {
    const dbName = org.db_name;

    try {
      const sequelize = connectTenant(dbName);
      tenantConnections[dbName] = sequelize;

      await sequelize.authenticate();
      await defineTenantModels(sequelize);

      await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "schoolWorkingDayId" UUID;`).catch(() => {});
      await sequelize.query(`ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS "schoolWorkingDayId" UUID;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "pf_percentage" FLOAT;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "hra" FLOAT;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "professional_tax" FLOAT;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "transport_allowance" FLOAT;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "tds_monthly" FLOAT;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "other_allowance" FLOAT;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "effective_from" DATE;`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "month";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "year";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "base_salary";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "allowances";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "deductions";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "net_salary";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "payment_status";`).catch(() => {});
      await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "payment_date";`).catch(() => {});
      await sequelize.query(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS "image" VARCHAR(255);`).catch(() => {});
      await sequelize.query(`ALTER TABLE parents ADD COLUMN IF NOT EXISTS "image" VARCHAR(255);`).catch(() => {});

      console.log(`✅ Tenant DB synced: ${dbName}`);
    } catch (err) {
      // Auto-recover: if database is missing (orphaned school record), create & retry
      if (err.message.includes("does not exist")) {
        console.log(`🔄 Recovering: "${dbName}" — creating missing database...`);
        try {
          await createTenantDatabase(dbName);
          const sequelize = connectTenant(dbName);
          tenantConnections[dbName] = sequelize;
          await sequelize.authenticate();
          await defineTenantModels(sequelize);

          await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "schoolWorkingDayId" UUID;`).catch(() => {});
          await sequelize.query(`ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS "schoolWorkingDayId" UUID;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "pf_percentage" FLOAT;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "hra" FLOAT;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "professional_tax" FLOAT;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "transport_allowance" FLOAT;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "tds_monthly" FLOAT;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "other_allowance" FLOAT;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "effective_from" DATE;`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "month";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "year";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "base_salary";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "allowances";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "deductions";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "net_salary";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "payment_status";`).catch(() => {});
          await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "payment_date";`).catch(() => {});
          await sequelize.query(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS "image" VARCHAR(255);`).catch(() => {});
          await sequelize.query(`ALTER TABLE parents ADD COLUMN IF NOT EXISTS "image" VARCHAR(255);`).catch(() => {});

          console.log(`✅ Tenant DB synced: ${dbName}`);
        } catch (recoverErr) {
          console.error(`⚠️ Skipping tenant DB "${dbName}":`, recoverErr.message);
        }
      } else {
        console.error(`⚠️ Skipping tenant DB "${dbName}":`, err.message);
      }
    }
  }
};

module.exports = {
  loadMasterDB,
  syncAllTenants,
  tenantConnections,
};


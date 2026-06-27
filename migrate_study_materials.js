const { Sequelize } = require("sequelize");
require("dotenv").config();

const masterDB = new Sequelize(
  process.env.MASTER_DB,
  process.env.DB_USER,
  process.env.DB_PASS,
  { host: process.env.DB_HOST, port: process.env.DB_PORT, dialect: "postgres", logging: false }
);

async function migrate() {
  await masterDB.authenticate();
  console.log("Connected to master DB");

  const schools = await masterDB.query(`SELECT db_name FROM schools`, { type: Sequelize.QueryTypes.SELECT });

  for (const school of schools) {
    const dbName = school.db_name;
    console.log(`Migrating: ${dbName}`);
    const tenant = new Sequelize(dbName, process.env.DB_USER, process.env.DB_PASS, {
      host: process.env.DB_HOST, port: process.env.DB_PORT, dialect: "postgres", logging: false,
    });
    await tenant.authenticate();

    // Convert existing UUID columns to VARCHAR(255) if they're UUID type
    await tenant.query(`ALTER TABLE study_materials ALTER COLUMN class_id TYPE VARCHAR(255) USING class_id::VARCHAR;`);
    await tenant.query(`ALTER TABLE study_materials ALTER COLUMN section_id TYPE VARCHAR(255) USING section_id::VARCHAR;`);
    await tenant.query(`ALTER TABLE study_materials ALTER COLUMN subject_id TYPE VARCHAR(255) USING subject_id::VARCHAR;`);
    await tenant.query(`ALTER TABLE study_materials ALTER COLUMN teacher_id TYPE VARCHAR(255) USING teacher_id::VARCHAR;`);

    // Ensure new columns exist
    await tenant.query(`ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS upload_type VARCHAR(255);`);

    // Drop old columns
    await tenant.query(`ALTER TABLE study_materials DROP COLUMN IF EXISTS "className" CASCADE;`);
    await tenant.query(`ALTER TABLE study_materials DROP COLUMN IF EXISTS "subjectName" CASCADE;`);
    await tenant.query(`ALTER TABLE study_materials DROP COLUMN IF EXISTS section CASCADE;`);
    await tenant.query(`ALTER TABLE study_materials DROP COLUMN IF EXISTS download CASCADE;`);
    await tenant.query(`ALTER TABLE study_materials DROP COLUMN IF EXISTS open_link CASCADE;`);
    await tenant.query(`ALTER TABLE study_materials DROP COLUMN IF EXISTS school_code CASCADE;`);

    console.log(`Done: ${dbName}`);
    await tenant.close();
  }

  await masterDB.close();
  console.log("All tenants migrated");
}

migrate().catch(console.error);

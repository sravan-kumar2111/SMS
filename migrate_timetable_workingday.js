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

    await tenant.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "schoolWorkingDayId" UUID;`);

    console.log(`Done: ${dbName}`);
    await tenant.close();
  }

  await masterDB.close();
  console.log("All tenants migrated");
}

migrate().catch(console.error);

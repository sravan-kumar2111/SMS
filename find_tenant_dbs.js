require("dotenv").config();
const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.MASTER_DB,
  process.env.DB_USER,
  process.env.DB_PASS,
  { host: process.env.DB_HOST, port: process.env.DB_PORT, dialect: "postgres", logging: false }
);

async function main() {
  await sequelize.authenticate();
  const [tables] = await sequelize.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
  );
  console.log("Tables in master DB:");
  tables.forEach((t) => console.log(" -", t.table_name));

  console.log("\nLooking for tenant DB names...");
  const [dbs] = await sequelize.query(
    "SELECT datname FROM pg_database WHERE datistemplate = false AND datname != $1 ORDER BY datname",
    { bind: [process.env.MASTER_DB] }
  );
  if (dbs.length === 0) {
    console.log("No other databases found.");
  } else {
    dbs.forEach((r) => console.log(r.datname));
  }
  await sequelize.close();
}
main().catch((e) => console.error(e.message));

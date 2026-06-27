require("dotenv").config();
const { Client } = require("pg");

async function main() {
  const client = new Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    password: process.env.DB_PASS,
    port: process.env.DB_PORT,
    database: "postgres",
  });
  await client.connect();
  const res = await client.query(
    "SELECT datname FROM pg_database WHERE datname LIKE $1 ORDER BY datname",
    ["%vidya%"]
  );
  res.rows.forEach((r) => console.log(r.datname));
  await client.end();
}
main().catch((e) => console.error(e.message));

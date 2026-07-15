const { Client } = require("pg");
require("dotenv").config();

const masterDBName = process.env.MASTER_DB;

async function dropTenantDatabases() {
  const client = new Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    password: process.env.DB_PASS,
    port: process.env.DB_PORT,
    database: "postgres",
  });

  try {
    await client.connect();

    // Get all databases from the server
    const res = await client.query(
      `SELECT datname FROM pg_database WHERE datistemplate = false AND datname != $1 AND datname != 'postgres';`,
      [masterDBName]
    );

    if (res.rows.length === 0) {
      console.log("No tenant databases found.");
      await client.end();
      return;
    }

    console.log(`Found ${res.rows.length} tenant database(s) to drop.`);

    // Drop each database with a confirmation prompt
    for (const row of res.rows) {
      const dbName = row.datname;
      console.log(`Dropping database: ${dbName}`);
      // Terminate all connections to the database first
      await client.query(
        `SELECT pg_terminate_backend(pg_stat_activity.pid) FROM pg_stat_activity WHERE pg_stat_activity.datname = $1 AND pid <> pg_backend_pid()`,
        [dbName]
      );
      await client.query(`DROP DATABASE IF EXISTS "${dbName}"`);
      console.log(`Dropped database: ${dbName}`);
    }

    console.log('All tenant databases dropped successfully.');
  } catch (err) {
    console.error('Error dropping tenant databases:', err);
  } finally {
    await client.end();
  }
}
dropTenantDatabases();

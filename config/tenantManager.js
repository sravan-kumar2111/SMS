// // const { Sequelize } = require("sequelize");
// // const { execSync } = require("child_process");
// // require("dotenv").config();

// // const tenantConnections = {};

// // const createTenantDatabase = (dbName) => {
// //   try {
// //     execSync(
// //       `PGPASSWORD=${process.env.DB_PASS} createdb -h ${process.env.DB_HOST} -p ${process.env.DB_PORT} -U ${process.env.DB_USER} ${dbName}`,
// //       { stdio: "ignore" }
// //     );
// //     console.log(`✅ Tenant DB created: ${dbName}`);
// //   } catch (error) {
// //     if (error.message.includes("already exists")) {
// //       console.log(`ℹ️ Tenant DB already exists: ${dbName}`);
// //     } else {
// //       throw error;
// //     }
// //   }
// // };

// // const connectTenant = (dbName) => {
// //   if (tenantConnections[dbName]) return tenantConnections[dbName];

// //   const sequelize = new Sequelize(dbName, process.env.DB_USER, process.env.DB_PASS, {
// //     host: process.env.DB_HOST,
// //     port: process.env.DB_PORT,
// //     dialect: "postgres",
// //     logging: false,
// //   });

// //   tenantConnections[dbName] = sequelize;
// //   return sequelize;
// // };

// // module.exports = { createTenantDatabase, connectTenant };

// const { Sequelize } = require("sequelize");
// const { Client } = require("pg");
// require("dotenv").config();

// const tenantConnections = {};

// const createTenantDatabase = async (dbName) => {
//   const client = new Client({
//     user: process.env.DB_USER,
//     host: process.env.DB_HOST,
//     password: process.env.DB_PASS,
//     port: process.env.DB_PORT,
//     database: "postgres", // connect to default postgres DB to create others
//   });

//   try {
//     await client.connect();
//     const res = await client.query(`SELECT 1 FROM pg_database WHERE datname='${dbName}'`);
//     if (res.rowCount === 0) {
//       await client.query(`CREATE DATABASE "${dbName}";`);
//       console.log(`✅ Tenant DB created: ${dbName}`);
//     } else {
//       console.log(`ℹ️ Tenant DB already exists: ${dbName}`);
//     }
//   } catch (err) {
//     console.error("❌ Failed to create tenant DB:", err.message);
//     throw err;
//   } finally {
//     await client.end();
//   }
// };

// const connectTenant = (dbName) => {
//   if (tenantConnections[dbName]) return tenantConnections[dbName];

//   const sequelize = new Sequelize(dbName, process.env.DB_USER, process.env.DB_PASS, {
//     host: process.env.DB_HOST,
//     port: process.env.DB_PORT,
//     dialect: "postgres",
//     logging: false,
//   });

//   tenantConnections[dbName] = sequelize;
//   return sequelize;
// };

// module.exports = { createTenantDatabase, connectTenant };


const { Sequelize } = require("sequelize");
const { Client } = require("pg");
require("dotenv").config();

const tenantConnections = {};

/**
 * ✅ Create tenant database if not exists
 */
const createTenantDatabase = async (dbName) => {
  const client = new Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    password: process.env.DB_PASS,
    port: process.env.DB_PORT,
    database: "postgres",
  });

  try {
    await client.connect();
    const result = await client.query(
      `SELECT 1 FROM pg_database WHERE datname=$1`,
      [dbName]
    );

    if (result.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`✅ Tenant DB created: ${dbName}`);
    } else {
      console.log(`ℹ️ Tenant DB already exists: ${dbName}`);
    }
  } catch (err) {
    console.error("❌ Tenant DB creation failed:", err.message);
    throw err;
  } finally {
    await client.end();
  }
};

/**
 * ✅ Connect to tenant DB (cached)
 */
const connectTenant = (dbName) => {
  if (tenantConnections[dbName]) return tenantConnections[dbName];

  const sequelize = new Sequelize(
    dbName,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      dialect: "postgres",
      logging: false,

      pool: {
        max: 40,
        min: 5,
        acquire: 60000,
        idle: 10000,
      },
    }
  );

  tenantConnections[dbName] = sequelize;
  return sequelize;
};

module.exports = {
  createTenantDatabase,
  connectTenant,
};

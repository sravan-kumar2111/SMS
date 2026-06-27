


const { Sequelize } = require("sequelize");
require("dotenv").config();

const masterDB = new Sequelize(
  process.env.MASTER_DB,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: "postgres",
    logging: false,
    pool: {
      max: 30,
      min: 5,
      idle: 10000,
      acquire: 60000,
    },
  }
);

module.exports = masterDB;

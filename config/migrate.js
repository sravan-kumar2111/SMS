const { Umzug, SequelizeStorage } = require("umzug");
const path = require("path");
const logger = require("../core/logger")("migrate");

async function runMigrations(sequelize, dbName) {
  const umzug = new Umzug({
    migrations: {
      glob: path.join(__dirname, "migrations", "*.js"),
      resolve: (args) => {
        const migration = require(path.join(args.path));
        return {
          name: args.name,
          up: async () => migration.up({ sequelize: sequelize.query.bind(sequelize) }),
          down: async () => migration.down({ sequelize: sequelize.query.bind(sequelize) }),
        };
      },
    },
    context: { sequelize },
    storage: new SequelizeStorage({
      sequelize,
      modelName: "SequelizeMeta",
      tableName: "sequelize_meta",
    }),
    logger: {
      info: (msg) => logger.info({ dbName }, msg),
      warn: (msg) => logger.warn({ dbName }, msg),
      error: (msg) => logger.error({ dbName }, msg),
    },
  });

  const pending = await umzug.pending();
  if (pending.length === 0) {
    logger.debug({ dbName }, "No pending migrations");
    return;
  }

  logger.info({ dbName, count: pending.length }, "Running pending migrations");
  await umzug.up();
}

module.exports = { runMigrations };

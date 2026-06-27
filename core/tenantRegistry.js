const { connectTenant } = require("../config/tenantManager");
const defineTenantModels = require("../app/model/tenants/tenantModelsLoader");

const tenantRegistry = {};

async function getTenant(dbName) {
  if (tenantRegistry[dbName]) {
    tenantRegistry[dbName].lastUsed = Date.now();
    return tenantRegistry[dbName];
  }

  const sequelize = connectTenant(dbName);
  await sequelize.authenticate();

  await defineTenantModels(sequelize);

  tenantRegistry[dbName] = {
    sequelize,
    models: sequelize.models,
    lastUsed: Date.now(),
  };

  console.log(`🏢 Tenant Loaded: ${dbName}`);

  return tenantRegistry[dbName];
}

module.exports = {
  getTenant,
  tenantRegistry,
};
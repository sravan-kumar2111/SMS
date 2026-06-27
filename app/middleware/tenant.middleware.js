 
const { Organization } = require("../model");
const { connectTenant } = require("../../config/tenantManager");
const defineTenantModels = require("../model/tenants/tenantModelsLoader");
 
async function getTenantModels(organization_id) {
  const org = await Organization.findOne({ where: { id: organization_id } });
  if (!org) throw new Error("Organization not found");
 
  const tenantSequelize = connectTenant(org.db_name);
  return defineTenantModels(tenantSequelize);
}
 
module.exports = async (req, res, next) => {
  try {
    // ✅ Ensure req.user exists
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized - Missing user info" });
    }
 
    const { organization_id } = req.user;
    if (!organization_id) {
      return res.status(400).json({ message: "organization_id missing in token" });
    }
 
    // ✅ Dynamically connect to tenant DB
    const tenantModels = await getTenantModels(organization_id);
 
    // ✅ Attach tenant models for next handlers
    req.tenantModels = tenantModels;
    next();
 
  } catch (error) {
    console.error("Tenant middleware error:", error);
    res.status(500).json({
      message: "Tenant middleware failed",
      error: error.message,
    });
  }
};
 
 
 
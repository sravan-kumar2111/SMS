const { Organization } = require("../app/model");
const { getTenant } = require("./tenantRegistry");

module.exports = async (req, res, next) => {
  try {
    const { organization_id } = req.user;

    const org = await Organization.findByPk(organization_id);
    if (!org) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const tenant = await getTenant(org.db_name);

    req.tenantModels = tenant.models;

    next();
  } catch (err) {
    console.error("Context Load Error:", err);
    res.status(500).json({ message: "Tenant loading failed" });
  }
};
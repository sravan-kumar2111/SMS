const redisClient = require("../../config/redis");
const { connectTenant, createTenantDatabase } = require("../../config/tenantManager");
const defineTenantModels = require("../model/tenants/tenantModelsLoader");
const { school, Roles, Permissions, RolePermissions } = require("../model");
const { Op } = require("sequelize");

async function resolveRoleByName(roleName) {
  if (!roleName) return null;
  let role = await Roles.findOne({ where: { name: roleName }, attributes: ["id", "name"] });
  if (!role) {
    role = await Roles.findOne({ where: { name: { [Op.iLike]: roleName.trim() } }, attributes: ["id", "name"] });
  }
  if (!role) {
    const words = roleName.split(/\s+/).filter(w => w.length > 2);
    for (const word of words) {
      role = await Roles.findOne({ where: { name: { [Op.iLike]: `%${word}%` } }, attributes: ["id", "name"] });
      if (role) break;
    }
  }
  if (!role) {
    const allRoles = await Roles.findAll({ attributes: ["id", "name"], raw: true });
    const lowerUserRole = roleName.toLowerCase();
    for (const r of allRoles) {
      if (lowerUserRole.includes(r.name.toLowerCase())) {
        role = r;
        break;
      }
    }
  }
  return role;
}

async function buildContext(organization_id, userId, userType) {
  const org = await school.findByPk(organization_id);
  if (!org) {
    const err = new Error("Organization not found");
    err.statusCode = 401;
    err.userMessage = "Session expired. Please login again.";
    throw err;
  }

  let sequelize = connectTenant(org.db_name);
  try {
    await sequelize.authenticate();
  } catch (authErr) {
    if (authErr.message.includes("does not exist")) {
      console.log(`🔄 Recovering: "${org.db_name}" — creating missing database...`);
      await createTenantDatabase(org.db_name);
      sequelize = connectTenant(org.db_name);
      await sequelize.authenticate();
    } else {
      throw authErr;
    }
  }
  const tenantModels = await defineTenantModels(sequelize);
  const { Staff, Student } = tenantModels;

  const tenantUser = userType === "student"
    ? await Student.findByPk(userId)
    : await Staff.findByPk(userId);

  let role = null;
  let permissions = [];

  if (tenantUser && tenantUser.role) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantUser.role);
    if (isUUID) {
      role = await Roles.findByPk(tenantUser.role, { attributes: ["id", "name"] });
    } else {
      role = await resolveRoleByName(tenantUser.role);
    }
    if (role) {
      const rolePerms = await RolePermissions.findAll({
        where: { role_id: role.id },
        attributes: ["permission_id"],
      });
      const permissionIds = rolePerms.map((r) => r.permission_id);
      if (permissionIds.length) {
        const permissionRecords = await Permissions.findAll({
          where: { id: permissionIds },
          attributes: ["module", "action"],
        });
        const permMap = {};
        permissionRecords.forEach((p) => {
          if (!permMap[p.module]) permMap[p.module] = [];
          permMap[p.module].push(p.action);
        });
        permissions = Object.entries(permMap).map(([module, actions]) => ({ module, actions }));
      }
    }
  }

  // If user has an academicYearId in DB (from last selection), use it
  let academicYearId = tenantUser?.academicYearId || null;

  const context = {
    organization_id: org.id,
    school_id: tenantUser?.school_id || org.id,
    db_name: org.db_name,
    role: role ? { id: role.id, name: role.name } : null,
    permissions,
    academicYearId,
  };

  try {
    await redisClient.set(
      `tenant_ctx:${organization_id}:${userId}`,
      JSON.stringify(context),
      { EX: 60 * 60 * 24 }
    );
  } catch (redisErr) {
    console.error("❌ Redis set failed:", redisErr.message);
  }

  return { context, sequelize, tenantModels };
}

module.exports = async (req, res, next) => {
  if (req.context && req.tenantModels) {
    return next();
  }

  try {
    const { organization_id, id: userId } = req.user;

    if (!organization_id || !userId) {
      return res.status(401).json({
        status: false,
        message: "Invalid token",
      });
    }

    const cacheKey = `tenant_ctx:${organization_id}:${userId}`;
    let cached;
    try {
      cached = await redisClient.get(cacheKey);
    } catch (redisErr) {
      console.error("❌ Redis get failed:", redisErr.message);
    }

    let context, sequelize, tenantModels;

    if (!cached) {
      ({ context, sequelize, tenantModels } = await buildContext(organization_id, userId, req.user.type));
    } else {
      context = JSON.parse(cached);
      sequelize = connectTenant(context.db_name);
      tenantModels = await defineTenantModels(sequelize);
    }

    // The x-academic-year-id header (preferred) or legacy x-academic-year header is the
    // single source of truth for which academic year this request operates on — applied
    // on every request, cache hit or miss, so switching academic years never silently
    // falls back to a stale cached/DB-stored value.
    const headerAcademicYearId = req.headers["x-academic-year-id"] || req.headers["x-academic-year"];
    if (headerAcademicYearId) {
      context.academicYearId = headerAcademicYearId;
    }

    req.context = context;
    req.tenantModels = tenantModels;
    req.academicYearId = context.academicYearId;
    req.schoolId = context.school_id || context.organization_id;

    next();
  } catch (err) {
    console.error("loadContext error:", err.message);
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      status: false,
      message: err.userMessage || "Failed to load tenant context",
    });
  }
};

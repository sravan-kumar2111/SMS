

const Sequelize = require("sequelize");
const sequelize = require("../../config/database.config");

const Demo = require("./demo")(sequelize, Sequelize.DataTypes);
const ContactUs = require("./contactus")(sequelize, Sequelize.DataTypes);
const school = require("./schools")(sequelize, Sequelize.DataTypes);
const Roles = require("./roles")(sequelize, Sequelize.DataTypes);
const Permissions = require("./permissions")(sequelize, Sequelize.DataTypes);
const RolePermissions = require("./role_permissions")(sequelize, Sequelize.DataTypes);
const Marketing = require("./marketing")(sequelize, Sequelize.DataTypes);
const MarketingAttendance = require("./marketing_attendance")(sequelize, Sequelize.DataTypes);
const SchoolSubscription = require("./school_subscriptions")(sequelize, Sequelize.DataTypes);
const SuperAdmin = require("./super_admin")(sequelize, Sequelize.DataTypes);
const BillingPlans = require("./billing_plans")(sequelize, Sequelize.DataTypes);


// 🔗 Define Associations with unique aliases
// 1️⃣ Roles ↔ RolePermissions
Roles.hasMany(RolePermissions, {
  foreignKey: "role_id",
  as: "role_permissions",
  onDelete: "CASCADE",
});
RolePermissions.belongsTo(Roles, { foreignKey: "role_id", as: "role" });

// 2️⃣ Permissions ↔ RolePermissions
Permissions.hasMany(RolePermissions, {
  foreignKey: "permission_id",
  as: "permission_roles",
  onDelete: "CASCADE",
});
RolePermissions.belongsTo(Permissions, { foreignKey: "permission_id", as: "permission" });

// 3️⃣ Many-to-Many (Roles ↔ Permissions through RolePermissions)
Roles.belongsToMany(Permissions, {
  through: RolePermissions,
  foreignKey: "role_id",
  otherKey: "permission_id",
  as: "permissions",
});

Permissions.belongsToMany(Roles, {
  through: RolePermissions,
  foreignKey: "permission_id",
  otherKey: "role_id",
  as: "roles",
});

// ✅ Export all models and Sequelize instance
const db = { sequelize, Sequelize, Demo, ContactUs, school, Roles, Permissions, RolePermissions, Marketing, MarketingAttendance, SchoolSubscription, SuperAdmin, BillingPlans };
module.exports = db;



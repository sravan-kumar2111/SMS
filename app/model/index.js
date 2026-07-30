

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
const SubscriptionPayment = require("./subscription_payments")(sequelize, Sequelize.DataTypes);
const SuperAdmin = require("./super_admin")(sequelize, Sequelize.DataTypes);
const BillingPlans = require("./billing_plans")(sequelize, Sequelize.DataTypes);
const SupportTicket = require("./support_tickets")(sequelize, Sequelize.DataTypes);
const Announcement = require("./announcements")(sequelize, Sequelize.DataTypes);
const MarketingTarget = require("./marketing_target")(sequelize, Sequelize.DataTypes);
const MarketingVisit = require("./marketing_visit")(sequelize, Sequelize.DataTypes);
const MarketingLead = require("./marketing_lead")(sequelize, Sequelize.DataTypes);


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

// 🔗 School ↔ SchoolSubscription
school.belongsTo(SchoolSubscription, {
  foreignKey: "subscriptionId",
  as: "subscription",
});

SchoolSubscription.hasMany(school, {
  foreignKey: "subscriptionId",
  as: "schools",
});

// 🔗 School ↔ SubscriptionPayment
school.hasMany(SubscriptionPayment, {
  foreignKey: "schoolId",
  as: "payments",
});

SubscriptionPayment.belongsTo(school, {
  foreignKey: "schoolId",
  as: "school",
});

// 🔗 SupportTicket ↔ school
SupportTicket.belongsTo(school, { foreignKey: "schoolId", as: "school" });
school.hasMany(SupportTicket, { foreignKey: "schoolId", as: "supportTickets" });

// 🔗 Announcement ↔ school
Announcement.belongsTo(school, { foreignKey: "schoolId", as: "school" });
school.hasMany(Announcement, { foreignKey: "schoolId", as: "announcements" });

// 🔗 Marketing ↔ MarketingTarget
Marketing.hasMany(MarketingTarget, { foreignKey: "marketing_id", as: "targets" });
MarketingTarget.belongsTo(Marketing, { foreignKey: "marketing_id", as: "marketing" });

// 🔗 Marketing ↔ MarketingVisit
Marketing.hasMany(MarketingVisit, { foreignKey: "marketing_id", as: "visits" });
MarketingVisit.belongsTo(Marketing, { foreignKey: "marketing_id", as: "marketing" });

// 🔗 Marketing ↔ MarketingLead
Marketing.hasMany(MarketingLead, { foreignKey: "marketing_id", as: "leads" });
MarketingLead.belongsTo(Marketing, { foreignKey: "marketing_id", as: "marketing" });

// ✅ Export all models and Sequelize instance
const db = { sequelize, Sequelize, Demo, ContactUs, school, Roles, Permissions, RolePermissions, Marketing, MarketingAttendance, SchoolSubscription, SubscriptionPayment, SuperAdmin, BillingPlans, SupportTicket, Announcement, MarketingTarget, MarketingVisit, MarketingLead };
module.exports = db;



// // models/roles.js
// module.exports = (sequelize, DataTypes) => {
//   const Roles = sequelize.define(
//     "Roles",
//     {
//       id: {
//         type: DataTypes.UUID,
//         defaultValue: DataTypes.UUIDV4,
//         primaryKey: true,
//       },
//       name: {
//         type: DataTypes.STRING,
//         allowNull: false,
//         unique: true,
//       },
//       description: {
//         type: DataTypes.TEXT,
//         allowNull: true,
//       },
//       created_at: {
//         type: DataTypes.DATE,
//         defaultValue: DataTypes.NOW,
//       },
//       updated_at: {
//         type: DataTypes.DATE,
//         defaultValue: DataTypes.NOW,
//       },
//     },
//     {
//       tableName: "roles",
//       timestamps: false,
//       underscored: true,
//     }
//   );

//   /* ===============================
//      🌱 DEFAULT ROLES
//   =============================== */
//   const defaultRoles = [
//     { name: "Super Admin", description: "Full system access" },
//     { name: "Admin", description: "Manage system users and data" },
//     { name: "Moderator", description: "Content moderator" },
//     { name: "Setup Admin", description: "Handles setup and configurations" },
//     { name: "Member", description: "Basic user access" },
//   ];

//   /* ===============================
//      🔐 SHARED ADMIN-LIKE PERMISSIONS
//      (Admin, Super Admin, Moderator)
//   =============================== */
//   const ADMIN_LIKE_PERMISSIONS = [
//     { module: "Announcements", actions: ["create", "read", "update", "delete"] },
//     { module: "Answers", actions: ["create", "read", "update", "delete"] },
//     { module: "Agents", actions: ["create", "read", "update", "delete"] },
//     { module: "Glossary", actions: ["create", "read", "update", "delete"] },
//     { module: "Files", actions: ["create", "read", "update", "delete"] },
//     { module: "Departments", actions: ["create", "read", "update", "delete"] },
//     { module: "Teams", actions: ["create", "read", "update", "delete"] },
//     { module: "Folders", actions: ["create", "read", "update", "delete"] },
//     { module: "UserManagement", actions: ["create", "read", "update", "delete"] },

//     { module: "Own_Agents", actions: ["create", "read", "update", "delete"] },
//     { module: "Own_Teams", actions: ["create", "read", "update", "delete"] },
//     { module: "Own_Files", actions: ["create", "read", "update", "delete"] },
//     { module: "Own_Folders", actions: ["create", "read", "update", "delete"] },
//   ];

//   /* ===============================
//      🔐 ROLE → PERMISSION MAP
//   =============================== */
//   const defaultPermissionsMap = {
//     Member: [
//       { module: "Announcements", actions: ["read"] },
//       { module: "Answers", actions: ["read"] },
//       { module: "Agents", actions: ["read"] },
//       { module: "Glossary", actions: ["read"] },
//       { module: "Files", actions: ["read"] },
//       { module: "Departments", actions: ["read"] },
//       { module: "Teams", actions: ["read"] },
//       { module: "Folders", actions: ["read"] },
//       { module: "UserManagement", actions: ["read"] },

//       { module: "Own_Agents", actions: ["create", "read", "update", "delete"] },
//       { module: "Own_Teams", actions: ["create", "read", "update", "delete"] },
//       { module: "Own_Files", actions: ["create", "read", "update", "delete"] },
//       { module: "Own_Folders", actions: ["create", "read", "update", "delete"] },
//     ],

//     Admin: ADMIN_LIKE_PERMISSIONS,
//     "Super Admin": ADMIN_LIKE_PERMISSIONS,
//     Moderator: ADMIN_LIKE_PERMISSIONS,

//     "Setup Admin": [
//       { module: "UserManagement", actions: ["create", "read", "update", "delete"] },
//       { module: "Departments", actions: ["create", "read", "update", "delete"] },
//       { module: "Teams", actions: ["create", "read", "update", "delete"] },
//       { module: "DataConnectors", actions: ["create", "read", "update", "delete"] },
//       { module: "Tokens", actions: ["create", "read", "update", "delete"] },
//     ],
//   };

//   /* ===============================
//      🔗 ASSIGN PERMISSIONS TO ROLES
//   =============================== */
//   async function assignDefaultRolePermissions(Roles, Permissions, RolePermissions) {
//     const roles = await Roles.findAll();
//     const permissions = await Permissions.findAll();

//     for (const role of roles) {
//       const rolePerms = defaultPermissionsMap[role.name];
//       if (!rolePerms) continue;

//       for (const perm of rolePerms) {
//         for (const action of perm.actions) {
//           const permission = permissions.find(
//             p => p.module === perm.module && p.action === action
//           );

//           if (permission) {
//             await RolePermissions.findOrCreate({
//               where: {
//                 role_id: role.id,
//                 permission_id: permission.id,
//               },
//             });
//           }
//         }
//       }
//     }

//     console.log("✅ Default permissions linked to roles successfully.");
//   }

//   /* ===============================
//      🌱 SAFE SEEDING (NO setTimeout)
//   =============================== */
//   Roles.afterSync(async ({ sequelize }) => {
//     const { Permissions, RolePermissions } = sequelize.models;

//     const count = await Roles.count();
//     if (count > 0) {
//       console.log("ℹ️ Roles already exist, skipping seeding.");
//       return;
//     }

//     await Roles.bulkCreate(defaultRoles);
//     console.log("✅ Default roles inserted successfully.");

//     await assignDefaultRolePermissions(Roles, Permissions, RolePermissions);
//   });

//   return Roles;
// };


module.exports = (sequelize, DataTypes) => {
  const Roles = sequelize.define(
    "Roles",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      description: DataTypes.TEXT,
    },
    {
      tableName: "roles",
      timestamps: true,
      underscored: true,
    }
  );

  return Roles;
};

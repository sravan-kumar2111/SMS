// // models/permissions.js
// module.exports = (sequelize, DataTypes) => {
//   const Permissions = sequelize.define(
//     "Permissions",
//     {
//       id: {
//         type: DataTypes.UUID,
//         defaultValue: DataTypes.UUIDV4,
//         primaryKey: true,
//       },
//       module: {
//         type: DataTypes.STRING,
//         allowNull: false,
//       },
//       action: {
//         type: DataTypes.STRING,
//         allowNull: false,
//       },
//       created_at: {
//         type: DataTypes.DATE,
//         defaultValue: DataTypes.NOW,
//       },
//     },
//     {
//       tableName: "permissions",
//       timestamps: false,
//       underscored: true,
//     }
//   );

//   // Predefined modules and actions
//   const modules = [
//     "Announcements", "Answers", "Agents", "Data Connectors", "Departments", "Own_Teams",
//     "Own_Files", "Own_Folders", "Files", "Folders", "Glossary","Teams", "UserManagement", "Verification"
//   ];
     
//   const actions = [ "create", "read", "update", "delete"];

//   // Seed default permissions if table is empty
//   Permissions.afterSync(async () => {
//     try {
//       const count = await Permissions.count();
//       if (count === 0) {
//         const data = [];
//         for (const moduleName of modules) {
//           for (const actionName of actions) {
//             data.push({ module: moduleName.trim(), action: actionName });
//           }
//         }
//         await Permissions.bulkCreate(data);
//         console.log("✅ Default permissions inserted successfully.");
//       }
//     } catch (error) {
//       console.error("❌ Error seeding default permissions:", error.message);
//     }
//   });

//   return Permissions;
// };


module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Permissions",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      module: DataTypes.STRING,
      action: DataTypes.STRING,
    },
    {
      tableName: "permissions",
      timestamps: true,
      underscored: true,
    }
  );
};

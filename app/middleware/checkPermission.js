 
// const { Permissions, RolePermissions } = require("../model");
 
// module.exports = (moduleName, action) => {
//   return async (req, res, next) => {
//     try {
//       const { role } = req.context;
//       if (!role) {
//         return res.status(403).json({ message: "Role not found in context" });
//       }
 
//       // 1️⃣ Find permission by module + action
//       const permission = await Permissions.findOne({
//         where: { module: moduleName, action },
//       });
 
//       if (!permission) {
//         return res.status(404).json({ message: "Permission not found" });
//       }
 
//       // 2️⃣ Check if this role has the permission
//       const hasPermission = await RolePermissions.findOne({
//         where: {
//           role_id: role.id,
//           permission_id: permission.id,
//         },
//       });
 
//       if (!hasPermission) {
//         return res.status(403).json({
//           message: `Access denied: ${role.name} cannot ${action} ${moduleName}`,
//         });
//       }
 
//       // ✅ Continue if allowed
//       next();
//     } catch (error) {
//       console.error("Permission check error:", error);
//       res.status(500).json({ message: "Internal server error", error: error.message });
//     }
//   };
// };
 

module.exports = (module, action) => {
  return (req, res, next) => {
    const permissions = req.context.permissions;

    const mod = permissions.find(p => p.module === module);
    if (!mod || !mod.actions.includes(action)) {
      return res.status(403).json({
        status: false,
        message: "Access denied",
      });
    }

    next();
  };
};

 
//  module.exports = (moduleName, action) => {
//   return (req, res, next) => {
//     const permissions = req.context?.permissions || [];

//     const mod = permissions.find(p => p.module === moduleName);
//     if (!mod || !mod.actions.includes(action)) {
//       return res.status(403).json({
//         message: `Access denied for ${moduleName}:${action}`,
//       });
//     }

//     next();
//   };
// };

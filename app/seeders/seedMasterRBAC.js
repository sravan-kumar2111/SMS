

// module.exports = seedMasterRBAC;
const { Roles, Permissions, RolePermissions } = require("../model");

const ACTIONS = ["create", "read", "update", "delete"];


const MODULES = [
"Schools",
"TeachingStaff",
"NonTeachingStaff",
"Students",
"Parents",
"Fees",
"Homework",
"Classes",
"Subjects",
"Exams",
"Announcements",
"Tutions",
"Transport Fees",
"Study Materials",
"Subscriptions",
"Support Tickets",
"Marketing",
"Payment Methods",
"Notifications",
"Libreray",
"Results",
"Attendance",
"Transport",
"Stock",
"Accountents",
];
 
const ROLE_PERMISSION_MAP = {
  "Super Admin": "ALL",
 
  Admin: [
    "Schools",
   "TeachingStaff",
   "NonTeachingStaff",
   "Students",  
   "Fees",
   "Homework",
   "Classes",
   "Exams",
   "Announcements",
   "Tutions",
   "Transport Fees",
    "Study Materials",
    "Subscriptions",
    "Support Tickets",
    "Payment Methods",
    "Notifications",
    "Libreray",
    "Results",
    "Attendance",
    "Transport",
    "Stock",
    "Accountents",
  ],
 
  Marketing : [
    "Schools",
    "Subscriptions",
    "Payment Methods",
    "Notifications",
  ],
 
 
  Teacher: [
    "Students",
    "Homework",
    "Classes",  
    "Exams",
    "Announcements",
    "Tutions",
    "Study Materials",
    "Results",
    "Attendance",
    "Support Tickets",
    "Notifications",
    "Libreray",
    "Results",
    "Attendance",
    "Stock",
  ],
   Parents: {
 
   "Homework": ["read"],
   "Exams": ["read"],
   "Tutions": ["read"],
   "Study Materials": ["read"],
   "Results": ["read"],
   "Support Tickets": ["create", "read"],
   "Fees": ["read"],
   "Notifications": ["read"],
   "Libreray": ["read"],
   "Attendance": ["read"],
   "Transport": ["read"],
   "Accountents": ["read"],
   "Announcements": ["read"],
   "Payment Methods": ["read"],
   "Classes": ["read"],
   "Students": ["read"],
 
   },
 
};
 
 

async function seedMasterRBAC() {
  // 1️⃣ Create missing roles
  const existingRoles = await Roles.findAll();
  const existingRoleNames = existingRoles.map(r => r.name);
  const newRoleNames = Object.keys(ROLE_PERMISSION_MAP).filter(n => !existingRoleNames.includes(n));

  if (newRoleNames.length) {
    await Roles.bulkCreate(newRoleNames.map(name => ({ name })));
    console.log(`✅ Created new roles: ${newRoleNames.join(", ")}`);
  }

  const roles = await Roles.findAll();

  // 2️⃣ Create missing permissions
  const existingPerms = await Permissions.findAll();
  const existingPermSet = new Set(existingPerms.map(p => `${p.module}:${p.action}`));

  const newPermRows = [];
  for (const module of MODULES) {
    for (const action of ACTIONS) {
      if (!existingPermSet.has(`${module}:${action}`)) {
        newPermRows.push({ module, action });
      }
    }
  }

  if (newPermRows.length) {
    await Permissions.bulkCreate(newPermRows);
    console.log(`✅ Created ${newPermRows.length} new permissions`);
  }

  const allPermissions = await Permissions.findAll();

  // 3️⃣ Assign missing permissions to roles
  for (const role of roles) {
    const rule = ROLE_PERMISSION_MAP[role.name];
    if (!rule) continue;

    let allowedPermissions = [];

    if (rule === "ALL") {
      allowedPermissions = allPermissions;
    } else if (Array.isArray(rule)) {
      allowedPermissions = allPermissions.filter((p) =>
        rule.includes(p.module)
      );
    } else {
      allowedPermissions = allPermissions.filter(
        (p) => rule[p.module]?.includes(p.action)
      );
    }

    const existingRP = await RolePermissions.findAll({
      where: { role_id: role.id },
      attributes: ["permission_id"],
    });
    const existingPermIds = new Set(existingRP.map(rp => rp.permission_id));

    for (const perm of allowedPermissions) {
      if (!existingPermIds.has(perm.id)) {
        await RolePermissions.create({
          role_id: role.id,
          permission_id: perm.id,
        });
      }
    }
  }

  console.log("✅ MASTER RBAC seeded successfully");
}

module.exports = seedMasterRBAC;

const jwt = require("jsonwebtoken");
const axios = require("axios");
const { Op } = require("sequelize");

const { school, Roles, RolePermissions, Permissions } = require("../../model");
const { connectTenant } = require("../../../config/tenantManager");
const defineTenantModels = require("../../model/tenants/tenantModelsLoader");

const { sendEmail } = require("../../utils/mailer");
const { loginOtpTemplate } = require("../../utils/templates/loginOtp");

async function checkSchoolSubscription(organization) {
  if (!organization.is_active) {
    const err = new Error(organization.locked_reason || "Your subscription has expired. Please renew your subscription.");
    err.statusCode = 403;
    throw err;
  }
  if (organization.subscription_status === "CANCELLED") {
    const err = new Error("Your subscription has been cancelled. Please contact support.");
    err.statusCode = 403;
    throw err;
  }
}


/**
 * 🔹 Get Tenant Models
 */
async function getTenantModels(organization_id) {
  const org = await school.findByPk(organization_id);

  if (!org) {
    throw new Error("Organization not found");
  }

  const sequelize = connectTenant(org.db_name);
  return defineTenantModels(sequelize);
}

/**
 * 🔹 Resolve user role UUID to readable name
 */
async function resolveStaffRole(roleId) {
  if (!roleId) return "staff";
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roleId);
  if (!isUUID) return roleId;
  const roleRecord = await Roles.findByPk(roleId);
  return roleRecord ? roleRecord.name : "staff";
}

/**
 * 🔹 Resolve a role name string to a Roles record with flexible matching
 */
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

/**
 * 🔹 Get grouped permissions for a role UUID
 */
async function getRolePermissions(roleId) {
  if (!roleId) return [];
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roleId);
  if (!isUUID) return [];

  const rolePerms = await RolePermissions.findAll({
    where: { role_id: roleId },
    attributes: ["permission_id"],
  });

  const permissionIds = rolePerms.map((r) => r.permission_id);
  if (!permissionIds.length) return [];

  const permissionRecords = await Permissions.findAll({
    where: { id: permissionIds },
    attributes: ["module", "action"],
  });

  const grouped = {};
  permissionRecords.forEach((p) => {
    if (!grouped[p.module]) grouped[p.module] = [];
    grouped[p.module].push(p.action);
  });

  return Object.keys(grouped).map((module) => ({
    module,
    actions: [...new Set(grouped[module])].sort(),
  }));
}

/**
 * =========================================================
 * 🔐 LOGIN (SEND OTP)
 * =========================================================
 */
exports.loginUser = async (req, res) => {
  try {
    let { email, phonenumber, phone, schoolcode } = req.body;

    phonenumber = phonenumber || phone;

    // ✅ 1. Validate input
    if (!email && !phonenumber) {
      return res.status(400).json({
        status: false,
        message: "Email or phone number is required",
      });
    }
    if (!schoolcode) {
      return res.status(400).json({
        status: false,
        message: "schoolcode is required",
      });
    }

    // ✅ 2. Find school (ONLY ONCE)
    const organization = await school.findOne({
      where: { school_code: schoolcode.trim() },
    });

    if (!organization) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    await checkSchoolSubscription(organization);

    // ✅ 3. Load tenant DB using db_name
    const { Staff, Parent: Parents } = await getTenantModels(organization.id);

    let user = null;
    let userType = null;

    // ✅ 4. Check Staff
    user = await Staff.findOne({
      where: email
        ? { email: email.trim() }
        : { phone: phonenumber.trim() },
      order: [["id", "ASC"]],
    });

    if (user) {
      userType = await resolveStaffRole(user.role);
    } else {
      // ✅ 5. Check Parents (father_email/mother_email or father_phone/mother_phone)
      if (email) {
        user = await Parents.findOne({
          where: {
            [Op.or]: [
              { father_email: email.trim() },
              { mother_email: email.trim() }
            ]
          },
          order: [["id", "ASC"]],
        });
      } else {
        user = await Parents.findOne({
          where: {
            [Op.or]: [
              { father_phone: phonenumber.trim() },
              { mother_phone: phonenumber.trim() }
            ]
          },
          order: [["id", "ASC"]],
        });
      }

      if (user) {
        userType = "parent";
      }
    }

    // ❌ Not found
    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    // ✅ 6. Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000);

    await user.update({
      otp,
      otp_expiry: expiry,
    });

    // ✅ 7. Send Email
    if (email) {
      sendEmail({
        to: email,
        subject: "Your Login OTP",
        html: loginOtpTemplate({
          name: user.name || "User",
          otp,
          orgName: organization.name,
        }),
      }).catch((err) => console.error("Email error:", err.message));
    }

    // ✅ 8. Send SMS (only if all SMS config is present)
    if (phonenumber && process.env.SMARTPING_USERNAME) {
      try {
        await axios.get("https://api.smartping.ai/fe/api/v1/send", {
          params: {
            username: process.env.SMARTPING_USERNAME,
            password: process.env.SMARTPING_PASSWORD,
            senderid: process.env.SMARTPING_SENDER,
            route: "TA",
            mobile: phonenumber,
            message: `Your OTP is ${otp}. Valid for 5 minutes.`,
            templateid: process.env.SMARTPING_TEMPLATE_ID,
          },
        });
      } catch (err) {
        console.error("SMS error:", err.message);
      }
    }

    return res.status(200).json({
      status: true,
      message: "OTP sent successfully",
      userType,
      userId: user.id,
      otp, // ⚠️ remove in production
    });

  } catch (err) {
    console.error("Login error:", err);
    return res.status(err.statusCode || 500).json({
      status: false,
      message: err.message || "Internal Server Error",
    });
  }
};

/**
 * =========================================================
 * 🔐 RESEND OTP
 * =========================================================
 */
exports.resendOtp = async (req, res) => {
  try {
    let { email, phonenumber, phone, schoolcode } = req.body;

    phonenumber = phonenumber || phone;

    if (!email && !phonenumber) {
      return res.status(400).json({
        status: false,
        message: "Email or phone number is required",
      });
    }
    if (!schoolcode) {
      return res.status(400).json({
        status: false,
        message: "schoolcode is required",
      });
    }

    const organization = await school.findOne({
      where: { school_code: schoolcode.trim() },
    });

    if (!organization) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    await checkSchoolSubscription(organization);

    const { Staff, Parent: Parents } = await getTenantModels(organization.id);

    let user = null;
    let userType = null;

    user = await Staff.findOne({
      where: email
        ? { email: email.trim() }
        : { phone: phonenumber.trim() },
      order: [["id", "ASC"]],
    });

    if (user) {
      userType = await resolveStaffRole(user.role);
    } else {
      if (email) {
        user = await Parents.findOne({
          where: {
            [Op.or]: [
              { father_email: email.trim() },
              { mother_email: email.trim() }
            ]
          },
          order: [["id", "ASC"]],
        });
      } else {
        user = await Parents.findOne({
          where: {
            [Op.or]: [
              { father_phone: phonenumber.trim() },
              { mother_phone: phonenumber.trim() }
            ]
          },
          order: [["id", "ASC"]],
        });
      }

      if (user) {
        userType = "parent";
      }
    }

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 1 * 60 * 1000);

    await user.update({
      otp,
      otp_expiry: expiry,
    });

    if (email) {
      sendEmail({
        to: email,
        subject: "Your New OTP",
        html: loginOtpTemplate({
          name: user.name || "User",
          otp,
          orgName: organization.name,
        }),
      }).catch((err) => console.error("Email error:", err.message));
    }

    if (phonenumber) {
      try {
        await axios.get("https://api.smartping.ai/fe/api/v1/send", {
          params: {
            username: process.env.SMARTPING_USERNAME,
            password: process.env.SMARTPING_PASSWORD,
            senderid: process.env.SMARTPING_SENDER,
            route: "TA",
            mobile: phonenumber,
            message: `Your new OTP is ${otp}. Valid for 5 minutes.`,
            templateid: process.env.SMARTPING_TEMPLATE_ID,
          },
        });
      } catch (err) {
        console.error("SMS error:", err.message);
      }
    }

    return res.status(200).json({
      status: true,
      message: "OTP resent successfully",
      userType,
      otp,
    });

  } catch (err) {
    console.error("Resend OTP error:", err);
    return res.status(err.statusCode || 500).json({
      status: false,
      message: err.message || "Internal Server Error",
    });
  }
};

/**
 * =========================================================
 * 🔐 VERIFY OTP
 * =========================================================
 */
exports.verifyOtp = async (req, res) => {
  try {
    let { email, phonenumber, phone, schoolcode, otp, userId } = req.body;

    phonenumber = phonenumber || phone;

    // ✅ Validation
    if (!email && !phonenumber) {
      return res.status(400).json({
        status: false,
        message: "Email or phone number is required",
      });
    }
    if (!schoolcode) {
      return res.status(400).json({
        status: false,
        message: "schoolcode is required",
      });
    }
    if (!otp) {
      return res.status(400).json({
        status: false,
        message: "otp is required",
      });
    }

    // ✅ Find school
    const organization = await school.findOne({
      where: { school_code: schoolcode.trim() },
    });

    if (!organization) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    await checkSchoolSubscription(organization);

    const { Staff, Parent: Parents, Student } = await getTenantModels(organization.id);

    let user = null;
    let userType = null;

    // ✅ Find user — prefer userId for exact match
    if (userId) {
      user = await Staff.findByPk(userId);
      if (user) {
        userType = await resolveStaffRole(user.role);
      } else {
        user = await Parents.findByPk(userId);
        if (user) userType = "parent";
      }
    } else {
      user = await Staff.findOne({
        where: email
          ? { email: email.trim() }
          : { phone: phonenumber.trim() },
        order: [["id", "ASC"]],
      });

      if (user) {
        userType = await resolveStaffRole(user.role);
      } else {
        if (email) {
          user = await Parents.findOne({
            where: {
              [Op.or]: [
                { father_email: email.trim() },
                { mother_email: email.trim() }
              ]
            },
            order: [["id", "ASC"]],
          });
        } else {
          user = await Parents.findOne({
            where: {
              [Op.or]: [
                { father_phone: phonenumber.trim() },
                { mother_phone: phonenumber.trim() }
              ]
            },
            order: [["id", "ASC"]],
          });
        }

        if (user) userType = "parent";
      }
    }

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    // ❌ OTP checks
    if (!user.otp || !user.otp_expiry) {
      console.error("OTP check failed:", {
        userId: user.id,
        userType,
        hasOtp: !!user.otp,
        hasExpiry: !!user.otp_expiry,
        phone: user.phone || user.father_phone || user.mother_phone,
      });
      return res.status(400).json({
        status: false,
        message: "OTP not generated",
      });
    }

    if (new Date() > new Date(user.otp_expiry)) {
      return res.status(400).json({
        status: false,
        message: "OTP expired",
      });
    }

    if (user.otp !== otp) {
      return res.status(400).json({
        status: false,
        message: "Invalid OTP",
      });
    }

    // ✅ Clear OTP and stamp last_login
    await user.update({
      otp: null,
      otp_expiry: null,
      status: "active",
      ...(userType !== "parent" && { last_login: new Date() }),
    });

    // ✅ Fetch role & permissions
    let role = null;
    let permissions = [];

    if (user.role) {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.role);
      if (isUUID) {
        role = await Roles.findByPk(user.role, { attributes: ["id", "name"] });
      } else {
        role = await resolveRoleByName(user.role);
      }
      if (role) {
        permissions = await getRolePermissions(role.id);
      }
    } else if (userType === "parent") {
      role = await Roles.findOne({ where: { name: "Parents" }, attributes: ["id", "name"] });
      if (role) {
        permissions = await getRolePermissions(role.id);
      }
    }

    // ✅ JWT
    const token = jwt.sign(
      {
        id: user.id,
        organization_id: organization.id,
        school_id: user.school_id,
        type: userType,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

      // ✅ Find active academic year
      let academicYear = null;
      let academicYearId = null;
      let tenantModels = null;
      try {
        tenantModels = await getTenantModels(organization.id);
        const { AcademicYear } = tenantModels;
        if (AcademicYear) {
          academicYear = await AcademicYear.findOne({
            where: { isActive: true },
            attributes: ["id", "yearName", "startDate", "endDate"],
            order: [["createdAt", "DESC"]],
          });
          if (academicYear) {
            academicYearId = academicYear.id;
          }
        }
      } catch (ayErr) {
        console.error("Academic year lookup error:", ayErr.message);
      }

     // ✅ Set Redis context for loadContext middleware
     try {
       const redisClient = require("../../../config/redis");
       const cacheKey = `tenant_ctx:${organization.id}:${user.id}`;
       await redisClient.set(
         cacheKey,
         JSON.stringify({
           organization_id: organization.id,
           school_id: user.school_id,
           db_name: organization.db_name,
           role: role ? { id: role.id, name: role.name } : null,
           permissions,
           academicYearId,
         }),
         { EX: 60 * 60 * 24 }
       );
       console.log("✅ Redis cache set:", cacheKey);
     } catch (redisErr) {
       console.error("❌ Redis set failed:", redisErr.message);
     }

      let parent = null;
      let students = [];

      if (userType === "parent") {
        const { AcademicYear, Class, Section } = tenantModels || {};
        const studentRecords = await user.getStudents({
          attributes: ["id", "first_name", "last_name", "roll_number", "class_id", "sectionId", "academicYearId"],
          include: [
            ...(Class ? [{ model: Class, as: "classDetail", attributes: ["class_name"] }] : []),
            ...(Section ? [{ model: Section, as: "sectionDetail", attributes: ["sectionName"] }] : []),
            ...(AcademicYear ? [{ model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] }] : []),
          ],
        });
        students = studentRecords.map((s) => ({
          id: s.id,
          name: `${s.first_name} ${s.last_name || ""}`.trim(),
          roll_number: s.roll_number,
          class_id: s.class_id,
          className: s.classDetail?.class_name || null,
          sectionId: s.sectionId,
          sectionName: s.sectionDetail?.sectionName || null,
          academicYearId: s.academicYearId,
          academicYear: s.academicYear
            ? { id: s.academicYear.id, yearName: s.academicYear.yearName }
            : null,
        }));
        parent = {
          id: user.id,
          father_name: user.father_name,
          mother_name: user.mother_name,
          father_email: user.father_email,
          mother_email: user.mother_email,
          father_phone: user.father_phone,
          mother_phone: user.mother_phone,
          father_image: user.father_image,
          mother_image: user.mother_image,
          school_id: user.school_id,
        };
      }

      return res.status(200).json({
        status: true,
        message: "OTP verified successfully",
        token,
        userType,
        userId: user.id,
        email: user.email || user.father_email || user.mother_email,
        name: user.name || user.father_name || user.mother_name,
        image: user.image || user.father_image || user.mother_image,
        role: role ? { id: role.id, name: role.name } : null,
        permissions,
        academicYear: academicYear
          ? { id: academicYear.id, yearName: academicYear.yearName }
          : null,
        ...(userType === "parent" && { parent, students }),
      });

   } catch (err) {
     console.error("Verify OTP error:", err);
     return res.status(err.statusCode || 500).json({
       status: false,
       message: err.message || "Internal Server Error",
     });
   }
 };

/**
 * =========================================================
 * 👤 GET USER BY ID
 * =========================================================
 */
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const { organization_id } = req.context;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "User ID is required",
      });
    }

    const organization = await school.findByPk(organization_id, {
      attributes: ["id", "PrincipalName", "image", "logo"],
    });

    const { Staff, Parent: Parents, Student } = await getTenantModels(organization_id);

    let user = null;
    let userType = null;

    user = await Staff.findByPk(id);
    if (user) {
      userType = await resolveStaffRole(user.role);
    } else {
      user = await Parents.findByPk(id);
      if (user) userType = "parent";
    }

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    let role = null;
    let permissions = [];

    if (userType !== "parent" && user.role) {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.role);
      if (isUUID) {
        role = await Roles.findByPk(user.role, { attributes: ["id", "name"] });
      } else {
        role = await resolveRoleByName(user.role);
      }
      if (role) permissions = await getRolePermissions(role.id);
    } else if (userType === "parent") {
      role = await Roles.findOne({ where: { name: "Parents" }, attributes: ["id", "name"] });
      if (role) permissions = await getRolePermissions(role.id);
    }

    const userData = { ...user.toJSON(), otp: undefined, otp_expiry: undefined };

    if (userType === "parent") {
      const studentRecords = await user.getStudents({
        attributes: ["id", "first_name", "last_name"],
      });
      userData.students = studentRecords.map((s) => ({
        id: s.id,
        name: `${s.first_name} ${s.last_name || ""}`.trim(),
      }));
    }

    return res.status(200).json({
      status: true,
      data: userData,
      userType,
      role: role ? { id: role.id, name: role.name } : null,
      permissions,
      principalName: organization ? organization.PrincipalName : null,
      schoolImage: organization ? organization.image : null,
      schoolLogo: organization ? organization.logo : null,
    });

  } catch (err) {
    console.error("Get user by ID error:", err);
    return res.status(500).json({
      status: false,
      message: err.message || "Internal Server Error",
    });
  }
};

/**
 * =========================================================
 * 🚪 LOGOUT
 * =========================================================
 */
exports.logoutUser = async (req, res) => {
  try {
    const userId = req.user.id;
    const organizationId = req.user.organization_id;

    const redisClient = require("../../../config/redis");
    const cacheKey = `tenant_ctx:${organizationId}:${userId}`;
    await redisClient.del(cacheKey);

    const { Staff } = req.tenantModels;
    await Staff.update({ is_logged_in: false }, { where: { id: userId } });

    return res.status(200).json({
      status: true,
      message: "Logged out successfully",
    });
  } catch (err) {
    console.error("Logout error:", err);
    return res.status(500).json({
      status: false,
      message: err.message || "Internal Server Error",
    });
  }
};
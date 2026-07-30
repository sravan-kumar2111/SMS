

// const { school, Roles } = require("../model");
// const { createTenantDatabase, connectTenant } = require("../../config/tenantManager");
// const defineTenantModels = require("../model/tenants/tenantModelsLoader");
// const { sendEmail } = require("../utils/mailer");
// const { onboardingEmailTemplate } = require("../utils/templates/onboardingEmail");
// const { Client } = require("pg");
// const { tenantConnections } = require("../../config/dbLoader");

// exports.registerSchool = async (req, res) => {
//   try {
//     const {
//       school_name,
//       email,
//       phone,
//       city,
//       state,
//       pincode,
//       board,
//       website,
//       address,
//       whatsappNumber,
//       school_code,
//       PrincipalName,
//       establishedYear,
//       totalSchoolstrength,
//     } = req.body;

//     const files = req.files || [];
//     console.log("📸 req.files count:", files.length);
//     console.log("📸 req.files[0]:", files[0] ? { fieldname: files[0].fieldname, hasLocation: !!files[0].location, mimetype: files[0].mimetype } : "none");
//     const image = files.find(f => f.fieldname === 'image')?.location || null;
//     const logo = files.find(f => f.fieldname === 'logo')?.location || null;

//     // ✅ 1. Basic validation
//     if (!whatsappNumber || !school_code) {
//       return res.status(400).json({
//         message: "WhatsApp number and school code are required",
//       });
//     }

//     if (!email) {
//       return res.status(400).json({
//         message: "Email is required",
//       });
//     }

//     // ✅ 2. Generate unique DB name
//     const dbName = `tenant_${school_code}`;

//     // ✅ 3. Check existing school (email or school_code)
//     const existing = await school.findOne({ where: { email } });
//     if (existing) {
//       return res.status(400).json({
//         message: "School already registered",
//       });
//     }

//     const existingCode = await school.findOne({ where: { school_code } });
//     if (existingCode) {
//       return res.status(400).json({
//         message: "School code already exists",
//       });
//     }

//     // ✅ 4. Create tenant DB FIRST (avoids orphan school records in master DB)
//     await createTenantDatabase(dbName);

//     // ✅ 5. Save school (master DB) only after tenant DB exists
//     const org = await school.create({
//       school_name,
//       email,
//       phone,
//       city,
//       state,
//       pincode,
//       board,
//       image,
//       website,
//       logo,
//       address,
//       whatsappNumber,
//       school_code,
//       db_name: dbName,
//       PrincipalName,
//       establishedYear,
//       totalSchoolstrength,
//     });

//     // ✅ 6. Connect tenant DB & sync
//     const tenantSequelize = connectTenant(dbName);
//     const tenantModels = await defineTenantModels(tenantSequelize);
//     await tenantSequelize.sync();

//     // ✅ FIX: remove extra space in role name
//     const role = await Roles.findOne({ where: { name: "Admin" } });

//     if (!role) {
//       return res.status(500).json({
//         message: "Admin role not found",
//       });
//     }

//     // ✅ 7. Create default user in tenant DB
//     const { Staff } = tenantModels;

//     await Staff.create({
//       school_id: org.id,
//       email,
//       role: role.id,
//       phone: phone,
//       school_code,
//       name: school_name || "Admin",
//       status: "active",
//       emp_number: `EMP-${school_code}`,
//     });

//     // 📧 Send onboarding email (non-blocking)
//     sendEmail({
//       to: email,
//       subject: "Welcome to vidyatrack – Your Workspace Is Ready",
//       html: onboardingEmailTemplate({ name: school_name }),
//     }).catch((err) => {
//       console.error("❌ Email sending failed:", err.message);
//     });

//     return res.status(201).json({
//       message: "School registered successfully",
//       organization: org,
//     });

//   } catch (error) {
//     console.error("❌ Error registering school:", error);
//     return res.status(500).json({
//       message: "Error creating school",
//       error: error.message,
//     });
//   }
// };

const { Client } = require("pg");
const { school, Roles, SchoolSubscription, SubscriptionPayment, SupportTicket, Announcement } = require("../model");
const { createTenantDatabase, connectTenant } = require("../../config/tenantManager");
const { tenantConnections } = require("../../config/dbLoader");
const defineTenantModels = require("../model/tenants/tenantModelsLoader");
const { sendEmail } = require("../utils/mailer");
const { onboardingEmailTemplate } = require("../utils/templates/onboardingEmail");

exports.registerSchool = async (req, res) => {
  try {
    const {
      school_name,
      email,
      phone,
      city,
      state,
      pincode,
      board,
      website,
      address,
      whatsappNumber,
      school_code,
      PrincipalName,
      establishedYear,
      totalSchoolstrength,
      subscriptionId,
      schoolNumber,
    } = req.body;

    // Get uploaded files from S3 — match fieldname flexibly (spaces/suffixes from Postman)
    const imageFile = req.files?.find(file => file.fieldname.trim().startsWith("image"));
    const logoFile = req.files?.find(file => file.fieldname.trim().startsWith("logo"));
    const principalphotoFile = req.files?.find(file => file.fieldname.trim().startsWith("principalphoto"));

    // S3 URLs
    const image = imageFile ? imageFile.location : null;
    const logo = logoFile ? logoFile.location : null;
    const principalphoto = principalphotoFile ? principalphotoFile.location : null;

    // Validation
    if (!whatsappNumber || !school_code) {
      return res.status(400).json({
        status: false,
        message: "WhatsApp number and school code are required",
      });
    }

    if (!email) {
      return res.status(400).json({
        status: false,
        message: "Email is required",
      });
    }

    // Tenant Database Name
    const dbName = `tenant_${school_code}`;

    // Check Email
    const existingEmail = await school.findOne({
      where: { email },
    });

    if (existingEmail) {
      return res.status(400).json({
        status: false,
        message: "School already registered",
      });
    }

    // Check School Code
    const existingCode = await school.findOne({
      where: { school_code },
    });

    if (existingCode) {
      return res.status(400).json({
        status: false,
        message: "School code already exists",
      });
    }

    // Create Tenant DB
    await createTenantDatabase(dbName);

    // Save School
    const org = await school.create({
      school_name,
      email,
      phone,
      city,
      state,
      pincode,
      board,
      website,
      address,
      image,
      logo,
      whatsappNumber,
      school_code,
      db_name: dbName,
      PrincipalName,
      establishedYear,
      totalSchoolstrength,
      principalphoto,
      subscriptionId,
      schoolNumber,
    });

    // Connect Tenant
    const tenantSequelize = connectTenant(dbName);
    const tenantModels = await defineTenantModels(tenantSequelize);

    await tenantSequelize.sync();

    // Get Admin Role
    const role = await Roles.findOne({
      where: {
        name: "Admin",
      },
    });

    if (!role) {
      return res.status(500).json({
        status: false,
        message: "Admin role not found",
      });
    }

    // Create Default Staff
    const { Staff } = tenantModels;

    await Staff.create({
      school_id: org.id,
      email,
      role: role.id,
      phone,
      school_code,
      name: school_name || "Admin",
      image: image,
      status: "active",
      emp_number: `EMP-${school_code}`,
    });

    // Send Welcome Email
    sendEmail({
      to: email,
      subject: "Welcome to VidyaTrack – Your Workspace Is Ready",
      html: onboardingEmailTemplate({
        name: school_name,
      }),
    }).catch(err => {
      console.error("Email Error:", err.message);
    });

    let subscription = null;
    if (subscriptionId) {
      subscription = await SchoolSubscription.findByPk(subscriptionId);
    }

    const data = org.toJSON();
    if (subscription) {
      data.subscription = subscription;
    }

    return res.status(201).json({
      status: true,
      message: "School registered successfully",
      data,
    });

  } catch (error) {
    console.error("Register School Error:", error);

    return res.status(500).json({
      status: false,
      message: "Error creating school",
      error: error.message,
    });
  }
};

exports.deleteSchool = async (req, res) => {
  try {
    const { id } = req.params;

    const schoolRecord = await school.findByPk(id);
    if (!schoolRecord) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    const dbName = schoolRecord.db_name;

    /* ===============================
       2️⃣ DROP TENANT DATABASE
    =============================== */
    const client = new Client({
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      password: process.env.DB_PASS,
      port: process.env.DB_PORT,
      database: "postgres",
    });

    await client.connect();

    await client.query(`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = $1
    `, [dbName]);

    await client.query(`DROP DATABASE IF EXISTS "${dbName}"`);

    await client.end();

    /* ===============================
       3️⃣ REMOVE TENANT CACHE
    =============================== */
    if (tenantConnections[dbName]) {
      await tenantConnections[dbName].close();
      delete tenantConnections[dbName];
    }

    /* ===============================
       4️⃣ DELETE CHILD RECORDS (respect FK constraints)
    =============================== */
    await SupportTicket.destroy({ where: { schoolId: id }, force: true });
    await Announcement.destroy({ where: { schoolId: id }, force: true });
    await SubscriptionPayment.destroy({ where: { schoolId: id }, force: true });

    /* ===============================
       5️⃣ DELETE ORGANIZATION ROW
    =============================== */
    await schoolRecord.destroy({ force: true });

    return res.status(200).json({
      status: true,
      message: "School and tenant database deleted successfully",
      deleted_db: dbName,
    });

  } catch (error) {
    console.error("❌ Error deleting school:", error.message);
    if (error.name === "SequelizeForeignKeyConstraintError") {
      return res.status(409).json({
        status: false,
        message: "Cannot delete school: it has associated records. All child records have been cleaned up; check for remaining references.",
      });
    }
    return res.status(500).json({
      status: false,
      message: "Error deleting school",
      error: error.message,
    });
  }
};

exports.getSchoolDetails = async (req, res) => {
  try {
    const schoolId = req.params.id || req.query.schoolId || req.context?.school_id;
    if (!schoolId) {
      return res.status(400).json({ message: "School ID is required" });
    }
    const schoolRecord = await school.findByPk(schoolId, {
      attributes: { exclude: ['captcha'] }
    });
    if (!schoolRecord) {
      return res.status(404).json({ message: "School not found" });
    }
    return res.status(200).json({ school: schoolRecord });
  } catch (error) {
    console.error("❌ Error fetching school details:", error);
    return res.status(500).json({
      message: "Error fetching school details",
      error: error.message,
    });
  }
};

exports.updateSchool = async (req, res) => {
  try {
    const { id } = req.params;

    const schoolRecord = await school.findByPk(id);
    if (!schoolRecord) {
      return res.status(404).json({ message: "School not found" });
    }

    const allowedFields = [
      "school_name", "email", "phone", "city", "state", "pincode",
      "board", "website", "address", "whatsappNumber",
      "PrincipalName", "establishedYear", "totalSchoolstrength",
      "subscriptionId", "schoolNumber",
      "subscription_status", "grace_period_days", "is_active",
      "locked_reason",
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const allowedFiles = req.files || [];
    const imgFile = allowedFiles.find(f => f.fieldname.trim().startsWith('image'));
    const logoFile = allowedFiles.find(f => f.fieldname.trim().startsWith('logo'));
    const principalphotoFile = allowedFiles.find(f => f.fieldname.trim().startsWith('principalphoto'));
    if (imgFile) updates.image = imgFile.location;
    if (logoFile) updates.logo = logoFile.location;
    if (principalphotoFile) updates.principalphoto = principalphotoFile.location;

    await schoolRecord.update(updates);

    return res.status(200).json({
      message: "School updated successfully",
      school: schoolRecord,
    });
  } catch (error) {
    console.error("❌ Error updating school:", error);
    return res.status(500).json({
      message: "Error updating school",
      error: error.message,
    });
  }
};

exports.getAllSchools = async (req, res) => {
  try {
    const schools = await school.findAll({
      attributes: ['school_name', 'school_code']
    });
    return res.status(200).json({ schools });
  } catch (error) {
    console.error("❌ Error fetching schools:", error);
    return res.status(500).json({
      message: "Error fetching schools",
      error: error.message,
    });
  }
};

exports.getSchoolSubscriptions = async (req, res) => {
  try {
    const schools = await school.findAll({
      attributes: [
        "id", "school_name", "logo", "subscriptionId",
        "subscription_status", "last_payment_date", "next_due_date",
      ],
      include: [
        {
          model: SchoolSubscription,
          as: "subscription",
          attributes: ["id", "name", "billingCycle", "annualPrice", "monthlyPrice", "pilotFee"],
        },
        {
          model: SubscriptionPayment,
          as: "payments",
          attributes: ["amount"],
          where: { status: "completed" },
          required: false,
        },
      ],
    });

    const data = schools.map((s) => {
      const sJson = s.toJSON();
      const sub = sJson.subscription;
      const payments = sJson.payments || [];

      const totalAmount = sub
        ? sub.billingCycle === "ANNUAL"
          ? sub.annualPrice
          : sub.billingCycle === "PILOT"
            ? sub.pilotFee
            : sub.monthlyPrice
        : 0;

      const paidAmount = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
      const pendingAmount = Math.max(totalAmount - paidAmount, 0);

      let status;
      if (paidAmount === 0) {
        status = "UNPAID";
      } else if (pendingAmount === 0) {
        status = "PAID";
      } else {
        status = "PARTIAL";
      }

      return {
        schoolId: sJson.id,
        schoolName: sJson.school_name,
        planName: sub?.name || null,
        billingCycle: sub?.billingCycle || null,
        totalAmount,
        paidAmount,
        pendingAmount,
        status,
        lastPaymentDate: sJson.last_payment_date,
        nextDueDate: sJson.next_due_date,
      };
    });

    return res.status(200).json({
      status: true,
      data,
    });
  } catch (error) {
    console.error("Get School Subscriptions Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllSchoolDetails = async (req, res) => {
  try {
    const schools = await school.findAll();
    return res.status(200).json({ schools });
  } catch (error) {
    console.error("❌ Error fetching all school details:", error);
    return res.status(500).json({
      message: "Error fetching school details",
      error: error.message,
    });
  }
};

exports.getSchoolLogo = async (req, res) => {
  try {
    const { id } = req.params;

    const schoolRecord = await school.findByPk(id, {
      attributes: ["id", "school_name", "logo"],
    });

    if (!schoolRecord) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    if (!schoolRecord.logo) {
      return res.status(404).json({
        status: false,
        message: "School logo not found",
      });
    }

    const { getFileStream, extractKeyFromUrl } = require("../../services/s3Service");
    const key = extractKeyFromUrl(schoolRecord.logo);

    if (!key) {
      return res.redirect(schoolRecord.logo);
    }

    const data = await getFileStream(key);
    const fileName = `${schoolRecord.school_name || "school"}-logo.png`;

    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    if (data.ContentType) {
      res.setHeader("Content-Type", data.ContentType);
    }
    if (data.ContentLength) {
      res.setHeader("Content-Length", data.ContentLength);
    }

    const stream = data.Body;
    stream.pipe(res);
    stream.on("error", () => {
      res.redirect(schoolRecord.logo);
    });
  } catch (error) {
    console.error("❌ Error downloading school logo:", error);
    return res.status(500).json({
      status: false,
      message: "Error downloading school logo",
      error: error.message,
    });
  }
};

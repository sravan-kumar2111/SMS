

const { school, Roles } = require("../model");
const { createTenantDatabase, connectTenant } = require("../../config/tenantManager");
const defineTenantModels = require("../model/tenants/tenantModelsLoader");
const { sendEmail } = require("../utils/mailer");
const { onboardingEmailTemplate } = require("../utils/templates/onboardingEmail");
const { Client } = require("pg");
const { tenantConnections } = require("../../config/dbLoader");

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
    } = req.body;

    // ✅ Handle image & logo (from file upload like multer)
    const image = req.files?.image ? req.files.image[0].location : null;
    const logo = req.files?.logo ? req.files.logo[0].location : null;

    // ✅ 1. Basic validation
    if (!whatsappNumber || !school_code) {
      return res.status(400).json({
        message: "WhatsApp number and school code are required",
      });
    }

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    // ✅ 2. Generate unique DB name
    const dbName = `tenant_${school_code}`;

    // ✅ 3. Check existing school (email or school_code)
    const existing = await school.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({
        message: "School already registered",
      });
    }

    const existingCode = await school.findOne({ where: { school_code } });
    if (existingCode) {
      return res.status(400).json({
        message: "School code already exists",
      });
    }

    // ✅ 4. Create tenant DB FIRST (avoids orphan school records in master DB)
    await createTenantDatabase(dbName);

    // ✅ 5. Save school (master DB) only after tenant DB exists
    const org = await school.create({
      school_name,
      email,
      phone,
      city,
      state,
      pincode,
      board,
      image,
      website,
      logo,
      address,
      whatsappNumber,
      school_code,
      db_name: dbName,
      PrincipalName,
      establishedYear,
      totalSchoolstrength,
    });

    // ✅ 6. Connect tenant DB & sync
    const tenantSequelize = connectTenant(dbName);
    const tenantModels = await defineTenantModels(tenantSequelize);
    await tenantSequelize.sync();

    // ✅ FIX: remove extra space in role name
    const role = await Roles.findOne({ where: { name: "Admin" } });

    if (!role) {
      return res.status(500).json({
        message: "Admin role not found",
      });
    }

    // ✅ 7. Create default user in tenant DB
    const { Staff } = tenantModels;

    await Staff.create({
      school_id: org.id,
      email,
      role: role.id,
      phone: phone,
      school_code,
      name: school_name || "Admin",
      status: "active",
      emp_number: `EMP-${school_code}`,
    });

    // 📧 Send onboarding email (non-blocking)
    sendEmail({
      to: email,
      subject: "Welcome to vidyatrack – Your Workspace Is Ready",
      html: onboardingEmailTemplate({ name: school_name }),
    }).catch((err) => {
      console.error("❌ Email sending failed:", err.message);
    });

    return res.status(201).json({
      message: "School registered successfully",
      organization: org,
    });

  } catch (error) {
    console.error("❌ Error registering school:", error);
    return res.status(500).json({
      message: "Error creating school",
      error: error.message,
    });
  }
};

exports.deleteSchool = async (req, res) => {
  try {
    const { school_id } = req.context;

    const schoolRecord = await school.findByPk(school_id);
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
       4️⃣ DELETE ORGANIZATION ROW
    =============================== */
    await schoolRecord.destroy({ force: true });

    return res.status(200).json({
      status: true,
      message: "School and tenant database deleted successfully",
      deleted_db: dbName,
    });

  } catch (error) {
    console.error("❌ Error deleting school:", error);
    return res.status(500).json({
      status: false,
      message: "Error deleting school",
      error: error.message,
    });
  }
};

exports.getSchoolDetails = async (req, res) => {
  try {
    const schoolId = req.params.id || req.context?.school_id;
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
      "PrincipalName", "establishedYear", "totalSchoolstrength"
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (req.files?.image) {
      updates.image = req.files.image[0].location;
    }
    if (req.files?.logo) {
      updates.logo = req.files.logo[0].location;
    }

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

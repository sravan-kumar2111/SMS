const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");
const { SuperAdmin, Roles, Permissions, RolePermissions } = require("../model");
const { sendEmail } = require("../utils/mailer");
const superAdminService = require("../services/superAdminService");
const { forgotPasswordOtpTemplate } = require("../utils/templates/forgotPasswordOtp");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const derived = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return hash === derived;
}

exports.registerSuperAdmin = async (req, res) => {
  try {
    const { adminname, email, phone } = req.body;

    if (!adminname || !email) {
      return res.status(400).json({
        status: false,
        message: "Admin name and email are required",
      });
    }

    const existing = await SuperAdmin.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Super admin with this email already exists",
      });
    }

    const defaultPassword = "Admin@123";
    const hashed = hashPassword(defaultPassword);

    const admin = await SuperAdmin.create({
      adminname,
      email,
      phone,
      password: hashed,
    });

    return res.status(201).json({
      status: true,
      message: "Super admin created successfully. Default password: Admin@123",
      data: {
        id: admin.id,
        adminname: admin.adminname,
        email: admin.email,
        phone: admin.phone,
      },
    });
  } catch (error) {
    console.error("Register Super Admin Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: false,
        message: "Email and password are required",
      });
    }

    const admin = await SuperAdmin.findOne({ where: { email } });
    if (!admin) {
      return res.status(401).json({
        status: false,
        message: "Invalid email or password",
      });
    }

    if (!verifyPassword(password, admin.password)) {
      return res.status(401).json({
        status: false,
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, type: "superadmin" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      status: true,
      message: "Login successful",
      token,
      data: {
        id: admin.id,
        adminname: admin.adminname,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error("Super Admin Login Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { oldpassword, newpassword, confirmpassword } = req.body;
    const adminId = req.user.id;

    if (!oldpassword || !newpassword || !confirmpassword) {
      return res.status(400).json({
        status: false,
        message: "Old password, new password, and confirm password are required",
      });
    }

    if (newpassword !== confirmpassword) {
      return res.status(400).json({
        status: false,
        message: "New password and confirm password do not match",
      });
    }

    if (newpassword.length < 6) {
      return res.status(400).json({
        status: false,
        message: "New password must be at least 6 characters",
      });
    }

    const admin = await SuperAdmin.findByPk(adminId);
    if (!admin) {
      return res.status(404).json({
        status: false,
        message: "Super admin not found",
      });
    }

    if (!verifyPassword(oldpassword, admin.password)) {
      return res.status(400).json({
        status: false,
        message: "Old password is incorrect",
      });
    }

    admin.password = hashPassword(newpassword);
    await admin.save();

    return res.status(200).json({
      status: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change Password Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: false,
        message: "Email is required",
      });
    }

    const admin = await SuperAdmin.findOne({ where: { email } });
    if (!admin) {
      return res.status(404).json({
        status: false,
        message: "No account found with this email",
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000);

    await admin.update({ otp, otp_expiry: expiry });

    sendEmail({
      to: email,
      subject: "Password Reset OTP",
      html: forgotPasswordOtpTemplate({ name: admin.adminname, otp }),
    }).catch((err) => console.error("Email error:", err.message));

    return res.status(200).json({
      status: true,
      message: "OTP sent to your email",
      otp, // ⚠️ remove in production
    });
  } catch (error) {
    console.error("Forgot Password Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, newpassword, confirmpassword } = req.body;

    if (!email || !otp || !newpassword || !confirmpassword) {
      return res.status(400).json({
        status: false,
        message: "Email, OTP, new password, and confirm password are required",
      });
    }

    if (newpassword !== confirmpassword) {
      return res.status(400).json({
        status: false,
        message: "New password and confirm password do not match",
      });
    }

    if (newpassword.length < 6) {
      return res.status(400).json({
        status: false,
        message: "Password must be at least 6 characters",
      });
    }

    const admin = await SuperAdmin.findOne({ where: { email } });
    if (!admin) {
      return res.status(404).json({
        status: false,
        message: "No account found with this email",
      });
    }

    if (!admin.otp || !admin.otp_expiry) {
      return res.status(400).json({
        status: false,
        message: "OTP not generated. Request a new one.",
      });
    }

    if (new Date() > new Date(admin.otp_expiry)) {
      return res.status(400).json({
        status: false,
        message: "OTP has expired",
      });
    }

    if (admin.otp !== otp) {
      return res.status(400).json({
        status: false,
        message: "Invalid OTP",
      });
    }

    admin.password = hashPassword(newpassword);
    admin.otp = null;
    admin.otp_expiry = null;
    await admin.save();

    return res.status(200).json({
      status: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    console.error("Reset Password Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

/**
 * Super Admin Login using fixed credentials from .env
 * POST /api/super-admin/login
 */
exports.loginWithEnv = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: false,
        message: "Email and password are required",
      });
    }

    const superAdminEmail = process.env.SUPER_ADMIN_EMAIL;
    const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD;

    if (email !== superAdminEmail || password !== superAdminPassword) {
      return res.status(401).json({
        status: false,
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { email, role: "SUPER_ADMIN" },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    let permissions = [];
    try {
      const role = await Roles.findOne({
        where: { name: { [Op.iLike]: "Super Admin" } },
        include: [{
          model: Permissions,
          as: "permissions",
          attributes: ["module", "action"],
          through: { attributes: [] },
        }],
      });
      if (role) {
        const permMap = {};
        role.permissions.forEach((p) => {
          if (!permMap[p.module]) permMap[p.module] = [];
          permMap[p.module].push(p.action);
        });
        permissions = Object.entries(permMap).map(([module, actions]) => ({ module, actions }));
      }
    } catch (err) {
      console.error("Failed to load super admin permissions:", err.message);
    }

    return res.status(200).json({
      status: true,
      message: "Login successful",
      token,
      user: {
        email,
        role: "SUPER_ADMIN",
        permissions,
      },
    });
  } catch (error) {
    console.error("Super Admin Login (Env) Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

/**
 * Super Admin Platform Overview Dashboard
 * GET /api/super-admin/dashboard
 */
exports.dashboard = async (req, res) => {
  try {
    const data = await superAdminService.getDashboardData();

    return res.status(200).json({
      status: true,
      message: "Dashboard data fetched successfully",
      data,
    });
  } catch (error) {
    console.error("Super Admin Dashboard Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

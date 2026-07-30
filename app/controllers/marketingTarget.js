const { Marketing, MarketingTarget, MarketingVisit, MarketingLead } = require("../model");
const { Op } = require("sequelize");
const sequelize = require("../../config/database.config");
const jwt = require("jsonwebtoken");

// =========================================================
//  Marketing Executive Login
// =========================================================
exports.marketingLogin = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({ status: false, message: "Phone number is required" });
    }

    const executive = await Marketing.findOne({ where: { phone, status: "active" } });
    if (!executive) {
      return res.status(401).json({ status: false, message: "Invalid credentials or inactive account" });
    }

    const token = jwt.sign(
      { id: executive.id, name: executive.name, phone: executive.phone, type: "marketing" },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    return res.status(200).json({
      status: true,
      message: "Login successful",
      data: { token, executive },
    });
  } catch (error) {
    console.error("Marketing Login Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// =========================================================
//  TARGET MANAGEMENT (Admin only)
// =========================================================

exports.createTarget = async (req, res) => {
  try {
    const { marketing_id, month, year, visit_target, lead_target, admission_target, revenue_target } = req.body;

    if (!marketing_id || !month || !year) {
      return res.status(400).json({
        status: false,
        message: "marketing_id, month, and year are required",
      });
    }

    const executive = await Marketing.findByPk(marketing_id);
    if (!executive) {
      return res.status(404).json({ status: false, message: "Marketing executive not found" });
    }

    const existing = await MarketingTarget.findOne({ where: { marketing_id, month, year } });
    if (existing) {
      return res.status(409).json({
        status: false,
        message: "Target already exists for this executive in the specified month/year",
      });
    }

    const target = await MarketingTarget.create({
      marketing_id,
      month,
      year,
      visit_target: visit_target || 0,
      lead_target: lead_target || 0,
      admission_target: admission_target || 0,
      revenue_target: revenue_target || 0,
    });

    return res.status(201).json({ status: true, message: "Target created successfully", data: target });
  } catch (error) {
    console.error("Create Target Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTargets = async (req, res) => {
  try {
    const { marketing_id, month, year } = req.query;
    const where = {};

    if (marketing_id) where.marketing_id = marketing_id;
    if (month) where.month = month;
    if (year) where.year = year;

    const targets = await MarketingTarget.findAll({
      where,
      include: [{ model: Marketing, as: "marketing", attributes: ["id", "name", "email", "phone"] }],
      order: [["year", "DESC"], ["month", "DESC"]],
    });

    return res.status(200).json({ status: true, count: targets.length, data: targets });
  } catch (error) {
    console.error("Get Targets Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTargetById = async (req, res) => {
  try {
    const { id } = req.params;
    const target = await MarketingTarget.findByPk(id, {
      include: [{ model: Marketing, as: "marketing", attributes: ["id", "name", "email", "phone"] }],
    });

    if (!target) {
      return res.status(404).json({ status: false, message: "Target not found" });
    }

    return res.status(200).json({ status: true, data: target });
  } catch (error) {
    console.error("Get Target By Id Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateTarget = async (req, res) => {
  try {
    const { id } = req.params;
    const { visit_target, lead_target, admission_target, revenue_target } = req.body;

    const target = await MarketingTarget.findByPk(id);
    if (!target) {
      return res.status(404).json({ status: false, message: "Target not found" });
    }

    const updateData = {};
    if (visit_target != null) updateData.visit_target = visit_target;
    if (lead_target != null) updateData.lead_target = lead_target;
    if (admission_target != null) updateData.admission_target = admission_target;
    if (revenue_target != null) updateData.revenue_target = revenue_target;

    await target.update(updateData);

    return res.status(200).json({ status: true, message: "Target updated successfully", data: target });
  } catch (error) {
    console.error("Update Target Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteTarget = async (req, res) => {
  try {
    const { id } = req.params;

    const target = await MarketingTarget.findByPk(id);
    if (!target) {
      return res.status(404).json({ status: false, message: "Target not found" });
    }

    await target.destroy();

    return res.status(200).json({ status: true, message: "Target deleted successfully" });
  } catch (error) {
    console.error("Delete Target Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// =========================================================
//  VISIT MANAGEMENT
// =========================================================

exports.addVisit = async (req, res) => {
  try {
    const { marketing_id, school_name, visit_date, contact_person, remarks } = req.body;
    const execId = marketing_id || req.user?.id;

    if (!execId) {
      return res.status(400).json({ status: false, message: "marketing_id is required" });
    }

    if (!school_name || !visit_date) {
      return res.status(400).json({ status: false, message: "school_name and visit_date are required" });
    }

    const visit = await MarketingVisit.create({
      marketing_id: execId,
      school_name,
      visit_date,
      contact_person,
      remarks,
    });

    return res.status(201).json({ status: true, message: "Visit recorded successfully", data: visit });
  } catch (error) {
    console.error("Add Visit Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getVisits = async (req, res) => {
  try {
    const { marketing_id, from_date, to_date } = req.query;
    const where = {};

    if (marketing_id) where.marketing_id = marketing_id;
    if (from_date || to_date) {
      where.visit_date = {};
      if (from_date) where.visit_date[Op.gte] = from_date;
      if (to_date) where.visit_date[Op.lte] = to_date;
    }

    const visits = await MarketingVisit.findAll({
      where,
      include: [{ model: Marketing, as: "marketing", attributes: ["id", "name", "phone"] }],
      order: [["visit_date", "DESC"]],
    });

    return res.status(200).json({ status: true, count: visits.length, data: visits });
  } catch (error) {
    console.error("Get Visits Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateVisit = async (req, res) => {
  try {
    const { id } = req.params;
    const { school_name, visit_date, contact_person, remarks } = req.body;

    const visit = await MarketingVisit.findByPk(id);
    if (!visit) {
      return res.status(404).json({ status: false, message: "Visit not found" });
    }

    const updateData = {};
    if (school_name != null) updateData.school_name = school_name;
    if (visit_date != null) updateData.visit_date = visit_date;
    if (contact_person != null) updateData.contact_person = contact_person;
    if (remarks != null) updateData.remarks = remarks;

    await visit.update(updateData);

    return res.status(200).json({ status: true, message: "Visit updated successfully", data: visit });
  } catch (error) {
    console.error("Update Visit Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteVisit = async (req, res) => {
  try {
    const { id } = req.params;

    const visit = await MarketingVisit.findByPk(id);
    if (!visit) {
      return res.status(404).json({ status: false, message: "Visit not found" });
    }

    await visit.destroy();

    return res.status(200).json({ status: true, message: "Visit deleted successfully" });
  } catch (error) {
    console.error("Delete Visit Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// =========================================================
//  LEAD MANAGEMENT
// =========================================================

exports.addLead = async (req, res) => {
  try {
    const { marketing_id, student_name, parent_name, mobile_number, interested_class, school_name, source } = req.body;
    const execId = marketing_id || req.user?.id;

    if (!execId) {
      return res.status(400).json({ status: false, message: "marketing_id is required" });
    }

    if (!student_name || !parent_name || !mobile_number) {
      return res.status(400).json({
        status: false,
        message: "student_name, parent_name, and mobile_number are required",
      });
    }

    const lead = await MarketingLead.create({
      marketing_id: execId,
      student_name,
      parent_name,
      mobile_number,
      interested_class,
      school_name,
      source,
    });

    return res.status(201).json({ status: true, message: "Lead created successfully", data: lead });
  } catch (error) {
    console.error("Add Lead Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getLeads = async (req, res) => {
  try {
    const { marketing_id, status, from_date, to_date } = req.query;
    const where = {};

    if (marketing_id) where.marketing_id = marketing_id;
    if (status) where.status = status;
    if (from_date || to_date) {
      where.createdAt = {};
      if (from_date) where.createdAt[Op.gte] = new Date(from_date);
      if (to_date) where.createdAt[Op.lte] = new Date(to_date + "T23:59:59.999Z");
    }

    const leads = await MarketingLead.findAll({
      where,
      include: [{ model: Marketing, as: "marketing", attributes: ["id", "name", "phone"] }],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ status: true, count: leads.length, data: leads });
  } catch (error) {
    console.error("Get Leads Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateLeadStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, admission_amount } = req.body;

    const validStatuses = ["New", "Follow Up", "Admission", "Rejected"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Valid values: ${validStatuses.join(", ")}`,
      });
    }

    const lead = await MarketingLead.findByPk(id);
    if (!lead) {
      return res.status(404).json({ status: false, message: "Lead not found" });
    }

    const updateData = { status };
    if (status === "Admission") {
      updateData.admission_amount = admission_amount || 0;
    }

    await lead.update(updateData);

    return res.status(200).json({ status: true, message: "Lead status updated successfully", data: lead });
  } catch (error) {
    console.error("Update Lead Status Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteLead = async (req, res) => {
  try {
    const { id } = req.params;

    const lead = await MarketingLead.findByPk(id);
    if (!lead) {
      return res.status(404).json({ status: false, message: "Lead not found" });
    }

    await lead.destroy();

    return res.status(200).json({ status: true, message: "Lead deleted successfully" });
  } catch (error) {
    console.error("Delete Lead Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// =========================================================
//  MARKETING DASHBOARD (Dynamic SQL Aggregates)
// =========================================================

exports.getDashboard = async (req, res) => {
  try {
    const { marketing_id } = req.params;
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year = parseInt(req.query.year) || new Date().getFullYear();

    const executive = await Marketing.findByPk(marketing_id);
    if (!executive) {
      return res.status(404).json({ status: false, message: "Marketing executive not found" });
    }

    // Fetch target
    const target = await MarketingTarget.findOne({
      where: { marketing_id, month, year },
    });

    const t = target || { visit_target: 0, lead_target: 0, admission_target: 0, revenue_target: 0 };

    // Calculate achieved from actual data
    const [achievedRows] = await sequelize.query(`
      SELECT
        COALESCE(visits.cnt, 0) AS visits,
        COALESCE(leads.cnt, 0) AS leads,
        COALESCE(admissions.cnt, 0) AS admissions,
        COALESCE(admissions.rev, 0) AS revenue
      FROM
        (SELECT COUNT(*) AS cnt FROM marketing_visits
          WHERE marketing_id = :marketing_id
            AND EXTRACT(MONTH FROM visit_date) = :month
            AND EXTRACT(YEAR FROM visit_date) = :year) visits,
        (SELECT COUNT(*) AS cnt FROM marketing_leads
          WHERE marketing_id = :marketing_id
            AND EXTRACT(MONTH FROM "createdAt") = :month
            AND EXTRACT(YEAR FROM "createdAt") = :year) leads,
        (SELECT COUNT(*) AS cnt, COALESCE(SUM(admission_amount), 0) AS rev FROM marketing_leads
          WHERE marketing_id = :marketing_id
            AND status = 'Admission'
            AND EXTRACT(MONTH FROM "createdAt") = :month
            AND EXTRACT(YEAR FROM "createdAt") = :year) admissions
    `, {
      replacements: { marketing_id, month, year },
      type: sequelize.QueryTypes.SELECT,
    });

    const achieved = achievedRows[0] || { visits: 0, leads: 0, admissions: 0, revenue: 0 };

    const calcRemaining = (targetVal, achievedVal) => Math.max(0, targetVal - achievedVal);
    const calcPercent = (targetVal, achievedVal) => {
      if (targetVal === 0) return achievedVal > 0 ? "100%" : "0%";
      return Math.round((achievedVal / targetVal) * 100) + "%";
    };

    return res.status(200).json({
      status: true,
      target: {
        visits: t.visit_target,
        leads: t.lead_target,
        admissions: t.admission_target,
        revenue: t.revenue_target,
      },
      achieved: {
        visits: Number(achieved.visits),
        leads: Number(achieved.leads),
        admissions: Number(achieved.admissions),
        revenue: Number(achieved.revenue),
      },
      remaining: {
        visits: calcRemaining(t.visit_target, Number(achieved.visits)),
        leads: calcRemaining(t.lead_target, Number(achieved.leads)),
        admissions: calcRemaining(t.admission_target, Number(achieved.admissions)),
        revenue: calcRemaining(t.revenue_target, Number(achieved.revenue)),
      },
      completion: {
        visits: calcPercent(t.visit_target, Number(achieved.visits)),
        leads: calcPercent(t.lead_target, Number(achieved.leads)),
        admissions: calcPercent(t.admission_target, Number(achieved.admissions)),
        revenue: calcPercent(t.revenue_target, Number(achieved.revenue)),
      },
    });
  } catch (error) {
    console.error("Marketing Dashboard Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

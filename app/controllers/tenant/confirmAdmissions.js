const { Op } = require("sequelize");

exports.addConfirmAdmission = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: false,
        message: "Request body is missing. Send JSON with Content-Type: application/json",
      });
    }

    const {
      student_name,
      parent,
      class: desiredClass,
      adm_no,
      annual_fee,
      enquire_date,
      section,
      roll_no,
      first_day_of_school,
      notes,
      school_code,
    } = req.body;

    if (!student_name || !desiredClass || !school_code) {
      return res.status(400).json({ status: false, message: "Student name, class, and school code are required" });
    }

    const { ConfirmAdmission } = req.tenantModels;

    const newAdmission = await ConfirmAdmission.create({
      student_name,
      parent,
      class: desiredClass,
      adm_no,
      annual_fee,
      enquire_date,
      section,
      roll_no,
      first_day_of_school,
      notes,
      school_code,
    });

    return res.status(201).json({
      status: true,
      message: "Confirm admission added successfully",
      data: newAdmission,
    });
  } catch (err) {
    console.error("Add Confirm Admission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getConfirmAdmissions = async (req, res) => {
  try {
    const { class: desiredClass, section, school_code } = req.query;

    const { ConfirmAdmission } = req.tenantModels;

    const where = {};
    if (desiredClass) where.class = desiredClass;
    if (section) where.section = section;

    const admissions = await ConfirmAdmission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: admissions.length,
      data: admissions,
    });
  } catch (err) {
    console.error("Get Confirm Admissions Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getConfirmAdmissionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Confirm Admission ID is required" });
    }

    const { ConfirmAdmission } = req.tenantModels;

    const admission = await ConfirmAdmission.findByPk(id);

    if (!admission) {
      return res.status(404).json({
        status: false,
        message: "Confirm admission not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: admission,
    });
  } catch (err) {
    console.error("Get Confirm Admission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateConfirmAdmission = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Confirm Admission ID is required" });
    }

    const { ConfirmAdmission } = req.tenantModels;

    const admission = await ConfirmAdmission.findByPk(id);

    if (!admission) {
      return res.status(404).json({
        status: false,
        message: "Confirm admission not found",
      });
    }

    await admission.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Confirm admission updated successfully",
      data: admission,
    });
  } catch (err) {
    console.error("Update Confirm Admission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteConfirmAdmission = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Confirm Admission ID is required" });
    }

    const { ConfirmAdmission } = req.tenantModels;

    const admission = await ConfirmAdmission.findByPk(id);

    if (!admission) {
      return res.status(404).json({
        status: false,
        message: "Confirm admission not found",
      });
    }

    await admission.destroy();

    return res.status(200).json({
      status: true,
      message: "Confirm admission deleted successfully",
    });
  } catch (err) {
    console.error("Delete Confirm Admission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

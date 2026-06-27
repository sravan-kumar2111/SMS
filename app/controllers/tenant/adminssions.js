const { Op } = require("sequelize");

async function getStageCounts(Admission, school_code) {
  const where = school_code ? { school_code } : {};
  const [enquiry, interview, docsVerification, confirmed, declined] = await Promise.all([
    Admission.count({ where: { ...where, status: "enquiry" } }),
    Admission.count({ where: { ...where, status: "interview" } }),
    Admission.count({ where: { ...where, status: "docs_verification" } }),
    Admission.count({ where: { ...where, status: "confirmed" } }),
    Admission.count({ where: { ...where, status: "declined" } }),
  ]);
  return { enquiry, interview, docs_verification: docsVerification, confirmed, declined };
}

exports.addAdmission = async (req, res) => {
  try {
    const {
      parent_name,
      class: desiredClass,
      phone,
      email,
      enquire_date,
      enquire_source,
      student_name,
      referred_by,
      date_of_birth,
      notes,
      school_code,
    } = req.body;

    if (!desiredClass || !phone || !student_name || !school_code) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const { Admission } = req.tenantModels;

    const newAdmission = await Admission.create({
      parent_name,
      class: desiredClass,
      phone,
      email,
      enquire_date,
      enquire_source,
      student_name,
      referred_by,
      date_of_birth,
      notes,
      school_code,
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(201).json({
      status: true,
      message: "Enquiry submitted successfully",
      data: newAdmission,
      counts,
    });
  } catch (err) {
    console.error("Add Admission Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getEnquiries = async (req, res) => {
  try {
    const { class: desiredClass, enquire_source, school_code } = req.query;

    const { Admission } = req.tenantModels;

    const where = { status: "enquiry" };
    if (desiredClass) where.class = desiredClass;
    if (enquire_source) where.enquire_source = enquire_source;
    if (school_code) where.school_code = school_code;

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(200).json({
      status: true,
      stage: "enquiry",
      count: admissions.length,
      data: admissions,
      counts,
    });
  } catch (err) {
    console.error("Get Enquiries Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.shortlistToInterview = async (req, res) => {
  try {
    const { id } = req.params;

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    if (admission.status !== "enquiry") {
      return res.status(400).json({ status: false, message: `Cannot shortlist. Current status is '${admission.status}', expected 'enquiry'` });
    }

    await admission.update({ status: "interview" });

    const counts = await getStageCounts(Admission, admission.school_code);

    return res.status(200).json({
      status: true,
      message: "Shortlisted and moved to Interview stage",
      data: admission,
      counts,
    });
  } catch (err) {
    console.error("Shortlist To Interview Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getInterviewList = async (req, res) => {
  try {
    const { school_code } = req.query;

    const { Admission } = req.tenantModels;

    const where = { status: "interview" };
    if (school_code) where.school_code = school_code;

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(200).json({
      status: true,
      stage: "interview",
      count: admissions.length,
      data: admissions,
      counts,
    });
  } catch (err) {
    console.error("Get Interview List Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.shortlistToDocs = async (req, res) => {
  try {
    const { id } = req.params;

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    if (admission.status !== "interview") {
      return res.status(400).json({ status: false, message: `Cannot shortlist. Current status is '${admission.status}', expected 'interview'` });
    }

    await admission.update({ status: "docs_verification" });

    const counts = await getStageCounts(Admission, admission.school_code);

    return res.status(200).json({
      status: true,
      message: "Shortlisted and moved to Docs Verification stage",
      data: admission,
      counts,
    });
  } catch (err) {
    console.error("Shortlist To Docs Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getDocsVerificationList = async (req, res) => {
  try {
    const { school_code } = req.query;

    const { Admission } = req.tenantModels;

    const where = { status: "docs_verification" };
    if (school_code) where.school_code = school_code;

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(200).json({
      status: true,
      stage: "docs_verification",
      count: admissions.length,
      data: admissions,
      counts,
    });
  } catch (err) {
    console.error("Get Docs Verification List Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.confirmAdmission = async (req, res) => {
  try {
    const { id } = req.params;

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    if (admission.status !== "docs_verification") {
      return res.status(400).json({ status: false, message: `Cannot confirm. Current status is '${admission.status}', expected 'docs_verification'` });
    }

    await admission.update({ status: "confirmed" });

    const counts = await getStageCounts(Admission, admission.school_code);

    return res.status(200).json({
      status: true,
      message: "Admission confirmed successfully",
      data: admission,
      counts,
    });
  } catch (err) {
    console.error("Confirm Admission Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.declineAdmission = async (req, res) => {
  try {
    const { id } = req.params;

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    if (admission.status === "confirmed" || admission.status === "declined") {
      return res.status(400).json({ status: false, message: `Cannot decline. Admission already ${admission.status}` });
    }

    await admission.update({ status: "declined" });

    const counts = await getStageCounts(Admission, admission.school_code);

    return res.status(200).json({
      status: true,
      message: "Admission declined",
      data: admission,
      counts,
    });
  } catch (err) {
    console.error("Decline Admission Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getConfirmedAdmissions = async (req, res) => {
  try {
    const { school_code } = req.query;

    const { Admission } = req.tenantModels;

    const where = { status: "confirmed" };
    if (school_code) where.school_code = school_code;

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(200).json({
      status: true,
      stage: "confirmed",
      count: admissions.length,
      data: admissions,
      counts,
    });
  } catch (err) {
    console.error("Get Confirmed Admissions Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getDeclinedAdmissions = async (req, res) => {
  try {
    const { school_code } = req.query;

    const { Admission } = req.tenantModels;

    const where = { status: "declined" };
    if (school_code) where.school_code = school_code;

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(200).json({
      status: true,
      stage: "declined",
      count: admissions.length,
      data: admissions,
      counts,
    });
  } catch (err) {
    console.error("Get Declined Admissions Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAdmissions = async (req, res) => {
  try {
    const { class: desiredClass, enquire_source, status, school_code } = req.query;

    const { Admission } = req.tenantModels;

    const where = {};
    if (desiredClass) where.class = desiredClass;
    if (enquire_source) where.enquire_source = enquire_source;
    if (status) where.status = status;
    if (school_code) where.school_code = school_code;

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const counts = await getStageCounts(Admission, school_code);

    return res.status(200).json({
      status: true,
      count: admissions.length,
      data: admissions,
      counts,
    });
  } catch (err) {
    console.error("Get Admissions Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAdmissionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Admission ID is required" });
    }

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    return res.status(200).json({ status: true, data: admission });
  } catch (err) {
    console.error("Get Admission Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateAdmission = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Admission ID is required" });
    }

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    await admission.update(req.body);

    const counts = await getStageCounts(Admission, admission.school_code);

    return res.status(200).json({
      status: true,
      message: "Admission updated successfully",
      data: admission,
      counts,
    });
  } catch (err) {
    console.error("Update Admission Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteAdmission = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Admission ID is required" });
    }

    const { Admission } = req.tenantModels;

    const admission = await Admission.findByPk(id);

    if (!admission) {
      return res.status(404).json({ status: false, message: "Admission not found" });
    }

    await admission.destroy();

    return res.status(200).json({ status: true, message: "Admission deleted successfully" });
  } catch (err) {
    console.error("Delete Admission Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.uploadAdmissionDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { document_type } = req.body;

    if (!req.file) {
      return res.status(400).json({ status: false, message: "No file uploaded" });
    }

    const validTypes = ["aadhar", "date_of_birth_certificate", "tc", "other"];
    const docType = document_type && validTypes.includes(document_type) ? document_type : "other";

    const { AdmissionDocument } = req.tenantModels;

    const doc = await AdmissionDocument.create({
      admission_id: id,
      original_name: req.file.originalname,
      stored_name: req.file.filename,
      file_path: req.file.path,
      file_type: req.file.mimetype,
      file_size: req.file.size,
      document_type: docType,
    });

    return res.status(201).json({
      status: true,
      message: "Document uploaded successfully",
      data: doc,
    });
  } catch (err) {
    console.error("Upload Document Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAdmissionDocuments = async (req, res) => {
  try {
    const { admissionId } = req.params;

    const { AdmissionDocument } = req.tenantModels;

    const docs = await AdmissionDocument.findAll({
      where: { admission_id: admissionId },
    });

    return res.status(200).json({
      status: true,
      count: docs.length,
      data: docs,
    });
  } catch (err) {
    console.error("Get Documents Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};
exports.getAdmissionsThisWeek = async (req, res) => {
  try {
    const { school_code } = req.query;

    const { Admission } = req.tenantModels;

    const now = new Date();

    // Start of week (Monday)
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diff = day === 0 ? 6 : day - 1;

    startOfWeek.setDate(startOfWeek.getDate() - diff);
    startOfWeek.setHours(0, 0, 0, 0);

    // End of week (Sunday)
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const where = {
      createdAt: {
        [Op.between]: [startOfWeek, endOfWeek],
      },
    };

    if (school_code) {
      where.school_code = school_code;
    }

    const admissions = await Admission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      message: "Admissions this week fetched successfully",
      count: admissions.length,
      startOfWeek,
      endOfWeek,
      data: admissions,
    });
  } catch (err) {
    console.error("Get Admissions This Week Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
const { Op } = require("sequelize");

exports.addComplaint = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: false,
        message: "Request body is required",
      });
    }

    const {
      subject,
      category,
      description,
      regarding_id,
      regarding_type,
      school_code,
    } = req.body;

    if (!subject || !category || !description || !regarding_id || !regarding_type || !school_code) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const { Complaint } = req.tenantModels;

    const newComplaint = await Complaint.create({
      regarding_id,
      regarding_type,
      subject,
      description,
      category,
      school_code,
      status: "pending",
    });

    return res.status(201).json({
      status: true,
      message: "Complaint submitted successfully",
      data: newComplaint,
    });
  } catch (err) {
    console.error("Add Complaint Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getComplaints = async (req, res) => {
  try {
    const { regarding_id, regarding_type, category, status, school_code } = req.query;

    const { Complaint } = req.tenantModels;

    const where = {};
    if (regarding_id) where.regarding_id = regarding_id;
    if (regarding_type) where.regarding_type = regarding_type;
    if (category) where.category = category;
    if (status) where.status = status;

    const complaints = await Complaint.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: complaints.length,
      data: complaints,
    });
  } catch (err) {
    console.error("Get Complaints Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getComplaintById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Complaint ID is required",
      });
    }

    const { Complaint } = req.tenantModels;

    const complaint = await Complaint.findByPk(id);

    if (!complaint) {
      return res.status(404).json({
        status: false,
        message: "Complaint not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: complaint,
    });
  } catch (err) {
    console.error("Get Complaint Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateComplaint = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Complaint ID is required",
      });
    }

    const { Complaint } = req.tenantModels;

    const complaint = await Complaint.findByPk(id);

    if (!complaint) {
      return res.status(404).json({
        status: false,
        message: "Complaint not found",
      });
    }

    await complaint.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Complaint updated successfully",
      data: complaint,
    });
  } catch (err) {
    console.error("Update Complaint Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.resolveComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolution, resolved_by } = req.body;

    if (!id || !resolution) {
      return res.status(400).json({
        status: false,
        message: "Complaint ID and resolution are required",
      });
    }

    const { Complaint } = req.tenantModels;

    const complaint = await Complaint.findByPk(id);

    if (!complaint) {
      return res.status(404).json({
        status: false,
        message: "Complaint not found",
      });
    }

    await complaint.update({
      resolution,
      resolved_by,
      resolved_at: new Date(),
      status: "resolved",
    });

    return res.status(200).json({
      status: true,
      message: "Complaint resolved successfully",
      data: complaint,
    });
  } catch (err) {
    console.error("Resolve Complaint Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.rejectComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const { remarks } = req.body;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Complaint ID is required",
      });
    }

    const { Complaint } = req.tenantModels;

    const complaint = await Complaint.findByPk(id);

    if (!complaint) {
      return res.status(404).json({
        status: false,
        message: "Complaint not found",
      });
    }

    await complaint.update({
      status: "rejected",
      resolution: remarks || "Complaint rejected",
    });

    return res.status(200).json({
      status: true,
      message: "Complaint rejected",
      data: complaint,
    });
  } catch (err) {
    console.error("Reject Complaint Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteComplaint = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Complaint ID is required",
      });
    }

    const { Complaint } = req.tenantModels;

    const complaint = await Complaint.findByPk(id);

    if (!complaint) {
      return res.status(404).json({
        status: false,
        message: "Complaint not found",
      });
    }

    await complaint.destroy();

    return res.status(200).json({
      status: true,
      message: "Complaint deleted successfully",
    });
  } catch (err) {
    console.error("Delete Complaint Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

const { SupportTicket, school } = require("../model");

exports.createTicket = async (req, res) => {
  try {
    const { subject, category, contactNumber, priority, description, schoolId } = req.body;

    if (!subject || !category || !contactNumber) {
      return res.status(400).json({
        status: false,
        message: "Subject, category, and contact number are required",
      });
    }

    const validPriorities = ["low", "medium", "high", "urgent"];
    if (priority && !validPriorities.includes(priority)) {
      return res.status(400).json({
        status: false,
        message: `Invalid priority. Valid values: ${validPriorities.join(", ")}`,
      });
    }

    const trimmedSchoolId = schoolId ? String(schoolId).trim() : null;
    if (trimmedSchoolId) {
      const schoolExists = await school.findByPk(trimmedSchoolId);
      if (!schoolExists) {
        return res.status(404).json({ status: false, message: "School not found" });
      }
    }

    // Build attachments array from S3-uploaded files
    const attachments = (req.files || []).map((f) => ({
      url: f.location,
      name: f.originalname,
      key: f.key,
      type: f.mimetype,
      size: f.size,
    }));

    const ticket = await SupportTicket.create({
      subject,
      category,
      contactNumber,
      priority: priority || "medium",
      description,
      attachments,
      schoolId: trimmedSchoolId,
      createdBy: req.user?.id || null,
    });

    // Re-fetch with school details for the response
    const ticketWithSchool = await SupportTicket.findByPk(ticket.id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "phone", "school_code"],
        },
      ],
    });

    const data = ticketWithSchool.toJSON();
    data.createdByName = req.user?.email || req.user?.name || req.user?.type || "Unknown";

    return res.status(201).json({
      status: true,
      message: "Support ticket created successfully",
      data,
    });
  } catch (error) {
    console.error("Create Ticket Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllTickets = async (req, res) => {
  try {
    const { status, priority, category, search } = req.query;
    const where = {};

    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (category) where.category = category;
    if (search) {
      where[require("sequelize").Op.or] = [
        { subject: { [require("sequelize").Op.iLike]: `%${search}%` } },
        { description: { [require("sequelize").Op.iLike]: `%${search}%` } },
      ];
    }

    const tickets = await SupportTicket.findAll({
      where,
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "phone", "school_code"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ status: true, count: tickets.length, data: tickets });
  } catch (error) {
    console.error("Get Tickets Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    const ticket = await SupportTicket.findByPk(id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "phone", "school_code"],
        },
      ],
    });

    if (!ticket) {
      return res.status(404).json({ status: false, message: "Ticket not found" });
    }

    return res.status(200).json({ status: true, data: ticket });
  } catch (error) {
    console.error("Get Ticket By Id Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTicketsBySchool = async (req, res) => {
  try {
    const { schoolId } = req.params;

    const tickets = await SupportTicket.findAll({
      where: { schoolId },
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "phone", "school_code"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ status: true, count: tickets.length, data: tickets });
  } catch (error) {
    console.error("Get Tickets By School Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { subject, category, contactNumber, priority, description, status } = req.body;

    const ticket = await SupportTicket.findByPk(id);
    if (!ticket) {
      return res.status(404).json({ status: false, message: "Ticket not found" });
    }

    const validPriorities = ["low", "medium", "high", "urgent"];
    if (priority && !validPriorities.includes(priority)) {
      return res.status(400).json({
        status: false,
        message: `Invalid priority. Valid values: ${validPriorities.join(", ")}`,
      });
    }

    const validStatuses = ["open", "in_progress", "resolved", "closed"];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Valid values: ${validStatuses.join(", ")}`,
      });
    }

    const updateData = {};
    if (subject != null) updateData.subject = subject;
    if (category != null) updateData.category = category;
    if (contactNumber != null) updateData.contactNumber = contactNumber;
    if (priority != null) updateData.priority = priority;
    if (description != null) updateData.description = description;

    // Append new S3-uploaded files to existing attachments
    if (req.files && req.files.length > 0) {
      const newFiles = req.files.map((f) => ({
        url: f.location,
        name: f.originalname,
        key: f.key,
        type: f.mimetype,
        size: f.size,
      }));
      updateData.attachments = [...(ticket.attachments || []), ...newFiles];
    }

    if (status != null) {
      updateData.status = status;
      if (status === "resolved" || status === "closed") {
        updateData.resolvedAt = new Date();
      }
    }

    await ticket.update(updateData);

    const updatedTicket = await SupportTicket.findByPk(id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "phone", "school_code"],
        },
      ],
    });

    return res.status(200).json({
      status: true,
      message: "Ticket updated successfully",
      data: updatedTicket,
    });
  } catch (error) {
    console.error("Update Ticket Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteTicket = async (req, res) => {
  try {
    const { id } = req.params;

    const ticket = await SupportTicket.findByPk(id);
    if (!ticket) {
      return res.status(404).json({ status: false, message: "Ticket not found" });
    }

    await ticket.destroy();

    return res.status(200).json({ status: true, message: "Ticket deleted successfully" });
  } catch (error) {
    console.error("Delete Ticket Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

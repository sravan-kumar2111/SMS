const { Announcement, school } = require("../model");

exports.createAnnouncement = async (req, res) => {
  try {
    const { title, message, category, publishDate, audience, schoolId } = req.body;

    if (!title || !message || !category || !publishDate) {
      return res.status(400).json({
        status: false,
        message: "Title, message, category, and publish date are required",
      });
    }

    const validAudiences = ["parents", "staff"];
    if (audience && !validAudiences.includes(audience)) {
      return res.status(400).json({
        status: false,
        message: `Invalid audience. Valid values: ${validAudiences.join(", ")}`,
      });
    }

    const trimmedSchoolId = schoolId ? String(schoolId).trim() : null;
    if (trimmedSchoolId) {
      const schoolExists = await school.findByPk(trimmedSchoolId);
      if (!schoolExists) {
        return res.status(404).json({ status: false, message: "School not found" });
      }
    }

    const attachments = (req.files || []).map((f) => ({
      url: f.location,
      name: f.originalname,
      key: f.key,
      type: f.mimetype,
      size: f.size,
    }));

    const announcement = await Announcement.create({
      title,
      message,
      category,
      publishDate,
      audience: audience || "staff",
      attachments,
      schoolId: trimmedSchoolId,
      createdBy: req.user?.id || null,
    });

    const result = await Announcement.findByPk(announcement.id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
    });

    const data = result.toJSON();
    data.createdByName = req.user?.email || req.user?.name || req.user?.type || "Unknown";

    return res.status(201).json({
      status: true,
      message: "Announcement created successfully",
      data,
    });
  } catch (error) {
    console.error("Create Announcement Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllAnnouncements = async (req, res) => {
  try {
    const { status, category, audience, search } = req.query;
    const where = {};

    if (status) where.status = status;
    if (category) where.category = category;
    if (audience) where.audience = audience;
    if (search) {
      where[require("sequelize").Op.or] = [
        { title: { [require("sequelize").Op.iLike]: `%${search}%` } },
        { message: { [require("sequelize").Op.iLike]: `%${search}%` } },
      ];
    }

    const announcements = await Announcement.findAll({
      where,
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
      order: [["publishDate", "DESC"]],
    });

    return res.status(200).json({ status: true, count: announcements.length, data: announcements });
  } catch (error) {
    console.error("Get Announcements Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAnnouncementById = async (req, res) => {
  try {
    const { id } = req.params;

    const announcement = await Announcement.findByPk(id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
    });

    if (!announcement) {
      return res.status(404).json({ status: false, message: "Announcement not found" });
    }

    return res.status(200).json({ status: true, data: announcement });
  } catch (error) {
    console.error("Get Announcement By Id Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAnnouncementsBySchool = async (req, res) => {
  try {
    const { schoolId } = req.params;

    const announcements = await Announcement.findAll({
      where: { schoolId },
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
      order: [["publishDate", "DESC"]],
    });

    return res.status(200).json({ status: true, count: announcements.length, data: announcements });
  } catch (error) {
    console.error("Get Announcements By School Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, message, category, publishDate, audience, status } = req.body;

    const announcement = await Announcement.findByPk(id);
    if (!announcement) {
      return res.status(404).json({ status: false, message: "Announcement not found" });
    }

    const validAudiences = ["parents", "staff"];
    if (audience && !validAudiences.includes(audience)) {
      return res.status(400).json({
        status: false,
        message: `Invalid audience. Valid values: ${validAudiences.join(", ")}`,
      });
    }

    const validStatuses = ["draft", "published", "archived"];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Valid values: ${validStatuses.join(", ")}`,
      });
    }

    const updateData = {};
    if (title != null) updateData.title = title;
    if (message != null) updateData.message = message;
    if (category != null) updateData.category = category;
    if (publishDate != null) updateData.publishDate = publishDate;
    if (audience != null) updateData.audience = audience;
    if (status != null) updateData.status = status;

    if (req.files && req.files.length > 0) {
      const newFiles = req.files.map((f) => ({
        url: f.location,
        name: f.originalname,
        key: f.key,
        type: f.mimetype,
        size: f.size,
      }));
      updateData.attachments = [...(announcement.attachments || []), ...newFiles];
    }

    await announcement.update(updateData);

    const updated = await Announcement.findByPk(id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
    });

    return res.status(200).json({
      status: true,
      message: "Announcement updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update Announcement Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;

    const announcement = await Announcement.findByPk(id);
    if (!announcement) {
      return res.status(404).json({ status: false, message: "Announcement not found" });
    }

    await announcement.destroy();

    return res.status(200).json({ status: true, message: "Announcement deleted successfully" });
  } catch (error) {
    console.error("Delete Announcement Error:", error);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

const { Op } = require("sequelize");

exports.addNotification = async (req, res) => {
  try {
    const {
      recipient_id,
      recipient_type,
      title,
      message,
      type,
      school_code,
    } = req.body;

    if (!recipient_id || !recipient_type || !title || !message || !school_code) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const validTypes = ["student", "staff", "parent"];
    if (!validTypes.includes(recipient_type)) {
      return res.status(400).json({
        status: false,
        message: "Invalid recipient type. Must be one of: student, staff, parent",
      });
    }

    const { Notification } = req.tenantModels;

    const newNotification = await Notification.create({
      recipient_id,
      recipient_type,
      title,
      message,
      type: type || "info",
      school_code,
      is_read: false,
    });

    return res.status(201).json({
      status: true,
      message: "Notification sent successfully",
      data: newNotification,
    });
  } catch (err) {
    console.error("Add Notification Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const { recipient_id, recipient_type, type, is_read, school_code } = req.query;

    const { Notification } = req.tenantModels;

    const where = {};
    if (recipient_id) where.recipient_id = recipient_id;
    if (recipient_type) where.recipient_type = recipient_type;
    if (type) where.type = type;
    if (is_read !== undefined) where.is_read = is_read === "true";

    const notifications = await Notification.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: notifications.length,
      data: notifications,
    });
  } catch (err) {
    console.error("Get Notifications Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getNotificationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Notification ID is required",
      });
    }

    const { Notification } = req.tenantModels;

    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({
        status: false,
        message: "Notification not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: notification,
    });
  } catch (err) {
    console.error("Get Notification Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Notification ID is required",
      });
    }

    const { Notification } = req.tenantModels;

    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({
        status: false,
        message: "Notification not found",
      });
    }

    await notification.update({
      is_read: true,
      read_at: new Date(),
    });

    return res.status(200).json({
      status: true,
      message: "Notification marked as read",
      data: notification,
    });
  } catch (err) {
    console.error("Mark Notification Read Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    const { recipient_id, recipient_type } = req.body;

    if (!recipient_id || !recipient_type) {
      return res.status(400).json({
        status: false,
        message: "Recipient ID and recipient type are required",
      });
    }

    const { Notification } = req.tenantModels;

    const [updatedCount] = await Notification.update(
      {
        is_read: true,
        read_at: new Date(),
      },
      {
        where: {
          recipient_id,
          recipient_type,
          is_read: false,
        },
      }
    );

    return res.status(200).json({
      status: true,
      message: `${updatedCount} notifications marked as read`,
      data: { updatedCount },
    });
  } catch (err) {
    console.error("Mark All Notifications Read Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Notification ID is required",
      });
    }

    const { Notification } = req.tenantModels;

    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({
        status: false,
        message: "Notification not found",
      });
    }

    await notification.destroy();

    return res.status(200).json({
      status: true,
      message: "Notification deleted successfully",
    });
  } catch (err) {
    console.error("Delete Notification Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.sendBulkNotifications = async (req, res) => {
  try {
    const { notifications, school_code } = req.body;

    if (!notifications || !Array.isArray(notifications) || notifications.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Notifications array is required",
      });
    }

    const { Notification } = req.tenantModels;

    const created = [];
    const errors = [];

    for (const notifData of notifications) {
      try {
        const { recipient_id, recipient_type, title, message, type } = notifData;

        if (!recipient_id || !recipient_type || !title || !message) {
          errors.push({ data: notifData, error: "Missing required fields" });
          continue;
        }

        const newNotification = await Notification.create({
          recipient_id,
          recipient_type,
          title,
          message,
          type: type || "info",
          school_code,
          is_read: false,
        });

        created.push(newNotification);
      } catch (err) {
        errors.push({ data: notifData, error: err.message });
      }
    }

    return res.status(201).json({
      status: true,
      message: `Successfully sent ${created.length} notifications`,
      data: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Send Bulk Notifications Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

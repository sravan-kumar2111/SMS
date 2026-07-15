const { Op } = require("sequelize");

const RECEIVER_TYPE_MAP = { student: "STUDENT", parent: "PARENT" };
const mapReceiverType = (type) => RECEIVER_TYPE_MAP[type?.toLowerCase()] || "STAFF";

// GET /notifications - List notifications with pagination, search, filter, sort
exports.getNotifications = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      type,
      is_read,
      receiver_id,
      receiver_type,
    } = req.query;

    const { Notification } = req.tenantModels;

    const receiverFilter = {};
    const userId = receiver_id || req.user?.id;
    const userType = receiver_type ? receiver_type.toUpperCase() : (req.user?.type ? mapReceiverType(req.user.type) : null);

    if (userId) receiverFilter.receiver_id = userId;
    if (userType) receiverFilter.receiver_type = userType;

    const where = { ...receiverFilter };
    if (type) where.type = type;
    if (is_read !== undefined) where.is_read = is_read === "true";

    if (search) {
      const searchFilter = [
        { title: { [Op.iLike]: `%${search}%` } },
        { message: { [Op.iLike]: `%${search}%` } },
      ];
      if (where[Op.or]) {
        where[Op.and] = [{ [Op.or]: where[Op.or] }, { [Op.or]: searchFilter }];
        delete where[Op.or];
      } else {
        where[Op.or] = searchFilter;
      }
    }

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await Notification.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit: Number(limit),
      offset,
    });

    return res.status(200).json({
      status: true,
      total: count,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(count / Number(limit)),
      data: rows,
    });
  } catch (err) {
    console.error("Get Notifications Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// GET /notifications/unread-count - Unread notification count
exports.getUnreadCount = async (req, res) => {
  try {
    const { receiver_id, receiver_type } = req.query;
    const { Notification } = req.tenantModels;

    const where = {
      is_read: false,
    };

    const userId = receiver_id || req.user?.id;
    const userType = receiver_type ? receiver_type.toUpperCase() : (req.user?.type ? mapReceiverType(req.user.type) : null);

    if (userId) where.receiver_id = userId;
    if (userType) where.receiver_type = userType;

    const count = await Notification.count({ where });

    return res.status(200).json({
      status: true,
      unread_count: count,
    });
  } catch (err) {
    console.error("Get Unread Count Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// GET /notifications/:id - Get notification by ID
exports.getNotificationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Notification ID is required" });
    }

    const { Notification } = req.tenantModels;
    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({ status: false, message: "Notification not found" });
    }

    return res.status(200).json({ status: true, data: notification });
  } catch (err) {
    console.error("Get Notification Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// PATCH /notifications/:id/read - Mark one as read
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Notification ID is required" });
    }

    const { Notification } = req.tenantModels;
    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({ status: false, message: "Notification not found" });
    }

    await notification.update({ is_read: true });

    return res.status(200).json({
      status: true,
      message: "Notification marked as read",
      data: notification,
    });
  } catch (err) {
    console.error("Mark As Read Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// PATCH /notifications/read-all - Mark all as read
exports.markAllAsRead = async (req, res) => {
  try {
    const { Notification } = req.tenantModels;

    const where = { is_read: false };

    const userId = req.body.receiver_id || req.user?.id;
    const userType = req.body.receiver_type ? req.body.receiver_type.toUpperCase() : (req.user?.type ? mapReceiverType(req.user.type) : null);

    if (userId) where.receiver_id = userId;
    if (userType) where.receiver_type = userType;

    const [updatedCount] = await Notification.update(
      { is_read: true },
      { where }
    );

    return res.status(200).json({
      status: true,
      message: `${updatedCount} notifications marked as read`,
      updated_count: updatedCount,
    });
  } catch (err) {
    console.error("Mark All As Read Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// DELETE /notifications/:id - Delete one notification
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Notification ID is required" });
    }

    const { Notification } = req.tenantModels;
    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({ status: false, message: "Notification not found" });
    }

    await notification.destroy();

    return res.status(200).json({ status: true, message: "Notification deleted successfully" });
  } catch (err) {
    console.error("Delete Notification Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// DELETE /notifications - Delete all notifications for logged-in user
exports.deleteAllNotifications = async (req, res) => {
  try {
    const { Notification } = req.tenantModels;

    const where = {};

    const userId = req.query.receiver_id || req.user?.id;
    const userType = req.query.receiver_type ? req.query.receiver_type.toUpperCase() : (req.user?.type ? mapReceiverType(req.user.type) : null);

    if (userId) where.receiver_id = userId;
    if (userType) where.receiver_type = userType;

    if (!userId && !userType) {
      return res.status(400).json({ status: false, message: "receiver_id or receiver_type is required" });
    }

    const deletedCount = await Notification.destroy({ where });

    return res.status(200).json({
      status: true,
      message: `${deletedCount} notifications deleted`,
      deleted_count: deletedCount,
    });
  } catch (err) {
    console.error("Delete All Notifications Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

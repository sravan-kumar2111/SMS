const fcm = require("./fcm.service");

/**
 * Centralized Notification Service
 *
 * Single entry point for all controllers to:
 *   1. Save notification to DB
 *   2. Send FCM push notification
 *   3. Handle batch notifications
 *
 * Usage from any controller:
 *   const NotificationService = require("../services/notification.service");
 *   await NotificationService.send(tenantModels, { ... });
 */

class NotificationService {
  /**
   * Send notification to a single receiver
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} payload - Notification payload
   * @param {string} payload.receiver_id - Receiver's user ID
   * @param {string} payload.receiver_type - RECEIVER_TYPE: STUDENT, PARENT, STAFF
   * @param {string} payload.title - Notification title
   * @param {string} payload.message - Notification message
   * @param {string} payload.type - Notification type (e.g., LEAVE_REQUEST)
   * @param {string} payload.priority - Priority: LOW, MEDIUM, HIGH, URGENT
   * @param {string} payload.reference_type - Reference type (e.g., LEAVE)
   * @param {string} payload.reference_id - Reference entity ID
   * @param {string} payload.school_id - School ID
   * @param {string} payload.created_by - Creator's user ID
   * @param {Object} payload.data - Additional data for FCM
   * @returns {Object} { notification, fcm_sent }
   */
  async send(tenantModels, {
    receiver_id,
    receiver_type,
    title,
    message,
    type,
    priority = "MEDIUM",
    reference_type = null,
    reference_id = null,
    school_id = null,
    created_by = null,
    data = {},
  }) {
    const { Notification, DeviceToken } = tenantModels;

    // Validate required fields
    if (!receiver_id || !receiver_type || !title || !message || !type) {
      throw new Error("sendNotification: receiver_id, receiver_type, title, message, and type are required");
    }

    // Save notification to database
    const notification = await Notification.create({
      receiver_id,
      receiver_type: receiver_type.toUpperCase(),
      title,
      message,
      type,
      priority: priority.toUpperCase(),
      reference_type,
      reference_id,
      school_id,
      is_read: false,
      created_by,
    });

    // Send FCM push notification
    let fcmResult = null;
    if (DeviceToken) {
      const typeMap = { STUDENT: "student", PARENT: "parent", STAFF: "staff" };
      const dbType = typeMap[receiver_type.toUpperCase()] || receiver_type.toLowerCase();
      
      const deviceTokens = await DeviceToken.findAll({
        where: { user_id: receiver_id, user_type: dbType, is_active: true },
        order: [["last_used_at", "DESC"]],
      });

      if (deviceTokens.length > 0) {
        const tokens = deviceTokens.map(dt => dt.fcm_token).filter(Boolean);
        if (tokens.length > 0) {
          fcmResult = await this.sendFCM(title, message, {
            type,
            reference_type: reference_type || "",
            reference_id: String(reference_id || ""),
            notification_id: notification.id,
            screen: this._getScreenName(type),
            ...data,
          }, tokens);
        }
      }
    }

    return {
      notification,
      fcm_sent: fcmResult?.success || false,
    };
  }

  /**
   * Send notification to multiple receivers at once
   * @param {Object} tenantModels - Tenant database models
   * @param {Array} notifications - Array of notification payloads
   * @returns {Object} { created, errors }
   */
  async sendToMany(tenantModels, notifications) {
    const created = [];
    const errors = [];

    // Process notifications in parallel for better performance
    const promises = notifications.map(async (item) => {
      try {
        const result = await this.send(tenantModels, item);
        created.push(result);
      } catch (err) {
        errors.push({ 
          receiver_id: item.receiver_id, 
          error: err.message 
        });
      }
    });

    await Promise.allSettled(promises);

    return { created, errors };
  }

  /**
   * Send FCM push notification to one or more tokens
   * @param {string} title - Notification title
   * @param {string} body - Notification body
   * @param {Object} data - Additional data payload
   * @param {Array<string>} tokens - FCM tokens
   * @returns {Object} FCM result
   */
  async sendFCM(title, body, data = {}, tokens = []) {
    if (!tokens || tokens.length === 0) {
      return { success: false, message: "No tokens provided" };
    }

    try {
      // Use single token send for one token, multicast for multiple
      if (tokens.length === 1) {
        const result = await fcm.sendToToken(tokens[0], { title, body }, data);
        return result;
      }
      
      const result = await fcm.sendToMultipleTokens(tokens, { title, body }, data);
      return {
        success: result.successCount > 0,
        successCount: result.successCount,
        failureCount: result.failureCount,
      };
    } catch (error) {
      console.error(`FCM sendFCM failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Save notification to database without sending FCM
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} payload - Notification payload
   * @returns {Object} Saved notification
   */
  async saveNotification(tenantModels, {
    receiver_id,
    receiver_type,
    title,
    message,
    type,
    priority = "MEDIUM",
    reference_type = null,
    reference_id = null,
    school_id = null,
    created_by = null,
  }) {
    const { Notification } = tenantModels;

    if (!receiver_id || !receiver_type || !title || !message || !type) {
      throw new Error("saveNotification: receiver_id, receiver_type, title, message, and type are required");
    }

    const notification = await Notification.create({
      receiver_id,
      receiver_type: receiver_type.toUpperCase(),
      title,
      message,
      type,
      priority: priority.toUpperCase(),
      reference_type,
      reference_id,
      school_id,
      is_read: false,
      created_by,
    });

    return notification;
  }

  /**
   * Get screen name based on notification type
   * @param {string} type - Notification type
   * @returns {string} Screen name for deep linking
   */
  _getScreenName(type) {
    const screenMap = {
      LEAVE_REQUEST: "LeaveDetails",
      LEAVE_APPROVED: "LeaveDetails",
      LEAVE_REJECTED: "LeaveDetails",
      ATTENDANCE_PRESENT: "Attendance",
      ATTENDANCE_ABSENT: "Attendance",
      HOMEWORK_CREATED: "Homework",
      EXAM_SCHEDULE_PUBLISHED: "Exams",
      FEE_DUE_REMINDER: "Fees",
      PAYMENT_SUCCESSFUL: "Payment",
      STAFF_SALARY_CREDITED: "Payslip",
      STAFF_PAYSLIP_GENERATED: "Payslip",
    };
    return screenMap[type] || "Home";
  }
}

const instance = new NotificationService();

// Backward-compatible function exports
instance.sendNotification = instance.send.bind(instance);
instance.sendBulkNotifications = instance.sendToMany.bind(instance);

module.exports = instance;

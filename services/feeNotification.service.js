const NotificationService = require("./notification.service");
const {
  FEE_NOTIFICATION_TYPES,
  FEE_NOTIFICATION_PRIORITY,
  FEE_NOTIFICATION_USER_TYPE,
  feeNotificationTemplates,
  getFeeNotificationPriority,
  getFeeScreenName,
} = require("../utils/feeNotificationTypes");

/**
 * Fee Notification Service
 *
 * Handles all notification logic for the Fee Payment module.
 * Follows the same architecture as LeaveNotificationService.
 *
 * Usage from any controller:
 *   const FeeNotificationService = require("../services/feeNotification.service");
 *   await FeeNotificationService.sendFeeNotification(tenantModels, { ... });
 */

class FeeNotificationService {
  /**
   * Core method: Build and send a fee notification.
   *
   * Resolves the template, generates title/message, determines priority,
   * sends to both student and parent devices, and saves to DB.
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} params - Notification parameters
   * @param {string} params.notificationType - One of FEE_NOTIFICATION_TYPES
   * @param {string} params.userId - Target user ID (student or parent)
   * @param {string} params.userType - "STUDENT" or "PARENT"
   * @param {string} params.studentId - Student ID (required for parent lookup)
   * @param {string} [params.feeId] - Fee assignment / structure ID
   * @param {string} [params.receiptId] - Receipt record ID
   * @param {number} [params.amount] - Payment amount
   * @param {number} [params.balanceAmount] - Outstanding balance
   * @param {number} [params.dueAmount] - Due amount
   * @param {string} [params.dueDate] - Due date
   * @param {number} [params.lateFee] - Late fee amount
   * @param {number} [params.totalAmount] - Total payable amount
   * @param {string} [params.receiptNo] - Receipt number
   * @param {string} [params.studentName] - Student name
   * @param {string} [params.paymentMode] - Payment mode (CASH, UPI, etc.)
   * @returns {Object} { success, notifications_sent, errors }
   */
  async sendFeeNotification(tenantModels, params) {
    const {
      notificationType,
      userId,
      userType,
      studentId,
      feeId,
      receiptId,
      amount,
      balanceAmount,
      dueAmount,
      dueDate,
      lateFee,
      totalAmount,
      receiptNo,
      studentName,
      paymentMode,
    } = params;

    if (!notificationType || !userId || !userType) {
      throw new Error("sendFeeNotification: notificationType, userId, and userType are required");
    }

    const templateBuilder = feeNotificationTemplates[notificationType];
    if (!templateBuilder) {
      throw new Error(`sendFeeNotification: Unknown notification type "${notificationType}"`);
    }

    const templateContext = {
      amount: amount != null ? Number(amount).toLocaleString("en-IN") : "0",
      balanceAmount: balanceAmount != null ? Number(balanceAmount).toLocaleString("en-IN") : "0",
      dueAmount: dueAmount != null ? Number(dueAmount).toLocaleString("en-IN") : "0",
      dueDate: dueDate || null,
      lateFee: lateFee != null ? Number(lateFee).toLocaleString("en-IN") : "0",
      totalAmount: totalAmount != null ? Number(totalAmount).toLocaleString("en-IN") : "0",
      receiptNo: receiptNo || null,
      studentName: studentName || "the student",
      paymentMode: paymentMode || null,
    };

    const { title, message } = templateBuilder(templateContext);
    const priority = getFeeNotificationPriority(notificationType);
    const screen = getFeeScreenName(notificationType);

    const dataPayload = {
      notification_type: notificationType,
      screen,
      student_id: studentId || "",
      fee_id: feeId || "",
      receipt_id: receiptId || "",
      amount: String(amount || ""),
      balance_amount: String(balanceAmount || ""),
      due_amount: String(dueAmount || ""),
      receipt_no: receiptNo || "",
      timestamp: new Date().toISOString(),
    };

    const receiverType = userType.toUpperCase();
    const receiverTypeMap = {
      STUDENT: "STUDENT",
      PARENT: "PARENT",
    };

    const result = await NotificationService.send(tenantModels, {
      receiver_id: userId,
      receiver_type: receiverTypeMap[receiverType] || receiverType,
      title,
      message,
      type: notificationType,
      priority,
      reference_type: "FEE",
      reference_id: feeId || receiptId || null,
      school_id: null,
      created_by: null,
      data: dataPayload,
    });

    return {
      success: true,
      notification: result.notification,
      fcm_sent: result.fcm_sent,
    };
  }

  /**
   * Send fee notification to both student and parent(s).
   *
   * Looks up parent IDs via the ParentStudent junction table and the
   * Student.parentId field, then sends notifications to all parties.
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} params - Same as sendFeeNotification plus studentId (required)
   * @returns {Object} { success, notifications_sent, errors }
   */
  async notifyStudentAndParents(tenantModels, params) {
    const { studentId } = params;
    if (!studentId) {
      throw new Error("notifyStudentAndParents: studentId is required");
    }

    const results = [];
    const errors = [];

    // Send to student
    try {
      const studentResult = await this.sendFeeNotification(tenantModels, {
        ...params,
        userId: studentId,
        userType: FEE_NOTIFICATION_USER_TYPE.STUDENT,
      });
      results.push(studentResult);
    } catch (err) {
      console.error("Fee notification to student failed:", err.message);
      errors.push({ userId: studentId, userType: "STUDENT", error: err.message });
    }

    // Resolve and notify parent(s)
    const parentIds = await this._resolveParentIds(tenantModels, studentId);

    for (const parentId of parentIds) {
      try {
        const parentResult = await this.sendFeeNotification(tenantModels, {
          ...params,
          userId: parentId,
          userType: FEE_NOTIFICATION_USER_TYPE.PARENT,
        });
        results.push(parentResult);
      } catch (err) {
        console.error(`Fee notification to parent ${parentId} failed:`, err.message);
        errors.push({ userId: parentId, userType: "PARENT", error: err.message });
      }
    }

    return {
      success: errors.length === 0,
      notifications_sent: results.length,
      errors,
    };
  }

  /**
   * Send bulk fee due reminders to multiple students and their parents.
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Array} reminderList - Array of reminder objects
   * @param {string} reminderList[].studentId - Student ID
   * @param {string} reminderList[].studentName - Student name
   * @param {number} reminderList[].dueAmount - Due amount
   * @param {string} reminderList[].dueDate - Due date
   * @param {string} reminderList[].feeId - Fee assignment ID
   * @returns {Object} { notifications_sent, errors }
   */
  async sendBulkFeeReminders(tenantModels, reminderList) {
    if (!Array.isArray(reminderList) || reminderList.length === 0) {
      return { notifications_sent: 0, errors: [] };
    }

    let totalSent = 0;
    const allErrors = [];

    const batches = reminderList.map(async (reminder) => {
      try {
        const result = await this.notifyStudentAndParents(tenantModels, {
          notificationType: FEE_NOTIFICATION_TYPES.FEE_DUE_REMINDER,
          studentId: reminder.studentId,
          studentName: reminder.studentName,
          dueAmount: reminder.dueAmount,
          dueDate: reminder.dueDate,
          feeId: reminder.feeId,
        });
        totalSent += result.notifications_sent;
        allErrors.push(...result.errors);
      } catch (err) {
        allErrors.push({
          studentId: reminder.studentId,
          error: err.message,
        });
      }
    });

    await Promise.allSettled(batches);

    return {
      notifications_sent: totalSent,
      errors: allErrors,
    };
  }

  /**
   * Send bulk overdue notifications to students with outstanding balances.
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Array} overdueList - Array of overdue objects
   * @returns {Object} { notifications_sent, errors }
   */
  async sendBulkOverdueNotifications(tenantModels, overdueList) {
    if (!Array.isArray(overdueList) || overdueList.length === 0) {
      return { notifications_sent: 0, errors: [] };
    }

    let totalSent = 0;
    const allErrors = [];

    const batches = overdueList.map(async (item) => {
      try {
        const result = await this.notifyStudentAndParents(tenantModels, {
          notificationType: FEE_NOTIFICATION_TYPES.FEE_OVERDUE,
          studentId: item.studentId,
          studentName: item.studentName,
          dueAmount: item.dueAmount,
          feeId: item.feeId,
        });
        totalSent += result.notifications_sent;
        allErrors.push(...result.errors);
      } catch (err) {
        allErrors.push({
          studentId: item.studentId,
          error: err.message,
        });
      }
    });

    await Promise.allSettled(batches);

    return {
      notifications_sent: totalSent,
      errors: allErrors,
    };
  }

  /**
   * Resolve parent IDs for a student via ParentStudent junction + Student.parentId.
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {string} studentId - Student ID
   * @returns {Array<string>} Array of unique parent IDs
   */
  async _resolveParentIds(tenantModels, studentId) {
    const parentIds = new Set();

    try {
      if (tenantModels.ParentStudent) {
        const junctionLinks = await tenantModels.ParentStudent.findAll({
          where: { studentId },
          attributes: ["parentId"],
        });
        junctionLinks.forEach((link) => parentIds.add(link.parentId));
      }
    } catch (err) {
      console.error("ParentStudent lookup failed:", err.message);
    }

    try {
      if (tenantModels.Student) {
        const student = await tenantModels.Student.findByPk(studentId, {
          attributes: ["parentId"],
        });
        if (student?.parentId) {
          parentIds.add(student.parentId);
        }
      }
    } catch (err) {
      console.error("Student parentId lookup failed:", err.message);
    }

    return [...parentIds].filter(Boolean);
  }
}

module.exports = new FeeNotificationService();

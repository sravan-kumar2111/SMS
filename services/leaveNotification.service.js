const NotificationService = require("./notification.service");
const { Op } = require("sequelize");

/**
 * Leave Notification Service
 *
 * Handles all notification logic for the Leave Management module.
 * This service is responsible for:
 *   - Notifying approvers when a leave request is created
 *   - Notifying the applicant when leave is approved/rejected
 *   - Finding approvers by role (Principal, HR, Admin)
 */

class LeaveNotificationService {
  /**
   * Approver role names (case-insensitive match)
   */
  static APPROVER_ROLES = ["admin", "principal", "hr"];

  /**
   * Find all approvers (Principal, HR, Admin) for a school.
   * Handles both string roles and UUID role references.
   *
   * @param {Object} Staff - Staff model
   * @param {string} school_code - School code
   * @param {string} academicYearId - Academic year ID (optional)
   * @returns {Array} Array of approver staff members
   */
  async findApprovers(Staff, school_code, academicYearId = null, Roles = null) {
    if (!school_code) {
      console.warn("[findApprovers] No school_code provided");
      return [];
    }

    // Step 1: Resolve role names to UUIDs from master DB
    let roleIds = [];
    if (Roles) {
      const roleRecords = await Roles.findAll({
        where: {
          name: {
            [Op.or]: LeaveNotificationService.APPROVER_ROLES.map(r => ({
              [Op.iLike]: r,
            })),
          },
        },
        attributes: ["id"],
      });
      roleIds = roleRecords.map(r => r.id);
    }

    // Step 2: Query approvers by role UUIDs or string roles
    const roleFilter = roleIds.length > 0
      ? { [Op.in]: roleIds }
      : { [Op.or]: LeaveNotificationService.APPROVER_ROLES.map(r => ({ [Op.iLike]: r })) };

    const where = { school_code, role: roleFilter };

    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    let approvers = await Staff.findAll({
      where,
      attributes: ["id", "name", "role", "email", "phone"],
    });

    // Step 3: Fallback without academicYearId
    if (approvers.length === 0 && academicYearId) {
      delete where.academicYearId;
      approvers = await Staff.findAll({
        where,
        attributes: ["id", "name", "role", "email", "phone"],
      });
    }

    // Step 4: Final fallback — find staff with "admin" anywhere in role
    if (approvers.length === 0) {
      const fbWhere = { school_code, role: { [Op.iLike]: "%admin%" } };
      if (academicYearId) fbWhere.academicYearId = academicYearId;
      approvers = await Staff.findAll({ where: fbWhere, attributes: ["id", "name", "role", "email", "phone"] });
      if (approvers.length === 0 && academicYearId) {
        delete fbWhere.academicYearId;
        approvers = await Staff.findAll({ where: fbWhere, attributes: ["id", "name", "role", "email", "phone"] });
      }
    }

    return approvers;
  }

  /**
   * Send notification when a staff member creates a leave request
   * Notifies all approvers (Principal, HR, Admin)
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} params - Notification parameters
   * @param {Object} params.staff - Staff member who created the leave
   * @param {Object} params.leave - Leave record
   * @param {string} params.school_code - School code
   * @param {string} params.academicYearId - Academic year ID
   * @returns {Object} { notifications_sent, errors }
   */
  async notifyLeaveCreated(tenantModels, { staff, leave, school_code, academicYearId, Roles = null }) {
    const { Staff } = tenantModels;

    // Find all approvers
    const approvers = await this.findApprovers(Staff, school_code, academicYearId, Roles);

    if (approvers.length === 0) {
      console.warn("No approvers found for leave notification");
      return { notifications_sent: 0, errors: [] };
    }

    // Format dates
    const fromDate = this._formatDate(leave.start_date);
    const toDate = this._formatDate(leave.end_date);

    // Create notification payload for each approver
    const notifications = approvers.map((approver) => ({
      receiver_id: approver.id,
      receiver_type: "STAFF",
      title: "📝 New Leave Request",
      message: this._buildLeaveRequestMessage(staff.name, staff.role, leave.leave_type, fromDate, toDate),
      type: "LEAVE_REQUEST",
      priority: "MEDIUM",
      reference_type: "LEAVE",
      reference_id: leave.id,
      school_id: staff.school_id,
      created_by: staff.id,
      data: {
        staff_id: staff.id,
        staff_name: staff.name,
        staff_role: staff.role,
        leave_type: leave.leave_type,
        start_date: leave.start_date,
        end_date: leave.end_date,
        total_days: leave.total_days,
      },
    }));

    // Send notifications to all approvers
    const result = await NotificationService.sendToMany(tenantModels, notifications);

    return {
      notifications_sent: result.created.length,
      errors: result.errors,
    };
  }

  /**
   * Send notification when a leave request is approved
   * Notifies the applicant
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} params - Notification parameters
   * @param {Object} params.staff - Staff member who created the leave
   * @param {Object} params.leave - Leave record
   * @param {Object} params.approver - Approver who approved the leave
   * @returns {Object} { notification, fcm_sent }
   */
  async notifyLeaveApproved(tenantModels, { staff, leave, approver }) {
    const fromDate = this._formatDate(leave.start_date);
    const toDate = this._formatDate(leave.end_date);

    const result = await NotificationService.send(tenantModels, {
      receiver_id: staff.id,
      receiver_type: "STAFF",
      title: "✅ Leave Approved",
      message: `Your ${leave.leave_type} leave request has been approved.`,
      type: "LEAVE_APPROVED",
      priority: "HIGH",
      reference_type: "LEAVE",
      reference_id: leave.id,
      school_id: staff.school_id,
      created_by: approver.id,
      data: {
        leave_type: leave.leave_type,
        start_date: leave.start_date,
        end_date: leave.end_date,
        total_days: leave.total_days,
        approved_by: approver.name,
      },
    });

    return result;
  }

  /**
   * Send notification when a leave request is rejected
   * Notifies the applicant with rejection reason
   *
   * @param {Object} tenantModels - Tenant database models
   * @param {Object} params - Notification parameters
   * @param {Object} params.staff - Staff member who created the leave
   * @param {Object} params.leave - Leave record
   * @param {Object} params.approver - Approver who rejected the leave
   * @param {string} params.reason - Rejection reason
   * @returns {Object} { notification, fcm_sent }
   */
  async notifyLeaveRejected(tenantModels, { staff, leave, approver, reason }) {
    const rejectionReason = reason || "No reason provided";

    const result = await NotificationService.send(tenantModels, {
      receiver_id: staff.id,
      receiver_type: "STAFF",
      title: "❌ Leave Rejected",
      message: this._buildLeaveRejectedMessage(leave.leave_type, rejectionReason),
      type: "LEAVE_REJECTED",
      priority: "HIGH",
      reference_type: "LEAVE",
      reference_id: leave.id,
      school_id: staff.school_id,
      created_by: approver.id,
      data: {
        leave_type: leave.leave_type,
        start_date: leave.start_date,
        end_date: leave.end_date,
        total_days: leave.total_days,
        rejected_by: approver.name,
        reason: rejectionReason,
      },
    });

    return result;
  }

  /**
   * Build leave request notification message
   * @param {string} staffName - Staff member's name
   * @param {string} staffRole - Staff member's role
   * @param {string} leaveType - Type of leave
   * @param {string} fromDate - Formatted start date
   * @param {string} toDate - Formatted end date
   * @returns {string} Formatted message
   */
  _buildLeaveRequestMessage(staffName, staffRole, leaveType, fromDate, toDate) {
    return `${staffName} (${staffRole}) has submitted a ${leaveType} leave request.\n\nFrom: ${fromDate}\n\nTo: ${toDate}\n\nPlease review the request.`;
  }

  /**
   * Build leave rejected notification message
   * @param {string} leaveType - Type of leave
   * @param {string} reason - Rejection reason
   * @returns {string} Formatted message
   */
  _buildLeaveRejectedMessage(leaveType, reason) {
    return `Your ${leaveType} leave request has been rejected.\n\nReason: ${reason}`;
  }

  /**
   * Format date to a readable string
   * @param {string|Date} date - Date to format
   * @returns {string} Formatted date string
   */
  _formatDate(date) {
    const d = new Date(date);
    const options = { day: "numeric", month: "short", year: "numeric" };
    return d.toLocaleDateString("en-IN", options);
  }
}

// Export singleton instance
module.exports = new LeaveNotificationService();

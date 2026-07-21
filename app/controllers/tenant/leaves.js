const { Op } = require("sequelize");
const { Roles } = require("../../model");
const LeaveNotificationService = require("../../../services/leaveNotification.service");

exports.addLeave = async (req, res) => {
  const { Leave, Staff } = req.tenantModels;
  const transaction = await req.tenantModels.Leave.sequelize.transaction();
  
  try {
    const {
      staff_id,
      leave_type,
      start_date,
      end_date,
      reason,
      school_code,
      academicYearId,
    } = req.body;

    if (!staff_id || !leave_type || !start_date || !end_date || !reason || !school_code) {
      await transaction.rollback();
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const start = new Date(start_date);
    const end = new Date(end_date);

    if (end < start) {
      await transaction.rollback();
      return res.status(400).json({
        status: false,
        message: "End date cannot be before start date",
      });
    }

    const diffTime = Math.abs(end - start);
    const total_days = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;

    // Check overlapping leaves
    const existingLeave = await Leave.findOne({
      where: {
        staff_id,
        status: {
          [Op.ne]: "rejected", // Ignore rejected leaves
        },
        [Op.or]: [
          {
            start_date: {
              [Op.between]: [start_date, end_date],
            },
          },
          {
            end_date: {
              [Op.between]: [start_date, end_date],
            },
          },
          {
            [Op.and]: [
              { start_date: { [Op.lte]: start_date } },
              { end_date: { [Op.gte]: end_date } },
            ],
          },
        ],
      },
      transaction,
    });

    if (existingLeave) {
      await transaction.rollback();
      return res.status(400).json({
        status: false,
        message:
          "Leave already exists for the selected dates. You can apply again only if the previous leave was rejected.",
      });
    }

    // Create leave record
    const newLeave = await Leave.create({
      staff_id,
      leave_type,
      start_date,
      end_date,
      total_days,
      reason,
      school_code,
      academicYearId,
      status: "pending",
    }, { transaction });

    // Fetch staff details for notification
    const staff = await Staff.findByPk(staff_id, {
      attributes: ["id", "name", "role", "email", "phone", "school_id", "school_code"],
      transaction,
    });

    // Commit transaction before sending notifications
    await transaction.commit();

    // Send notifications to approvers (non-blocking)
    let notificationResult = { notifications_sent: 0, errors: [] };
    try {
      notificationResult = await LeaveNotificationService.notifyLeaveCreated(req.tenantModels, {
        staff,
        leave: newLeave,
        school_code: staff.school_code,
        academicYearId: req.context.academicYearId || academicYearId,
        Roles,
      });
    } catch (notifErr) {
      console.error("Leave notification error:", notifErr.message);
      // Don't fail the request if notification fails
    }

    return res.status(201).json({
      status: true,
      message: "Leave request submitted successfully",
      data: newLeave,
      notifications_sent: notificationResult.notifications_sent,
    });
  } catch (err) {
    await transaction.rollback();
    console.error("Add Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getLeaves = async (req, res) => {
  try {
    const { staff_id, leave_type, status, school_code } = req.query;

    const { Leave } = req.tenantModels;

    const where = {};
    if (staff_id) where.staff_id = staff_id;
    if (leave_type) where.leave_type = leave_type;
    if (status) where.status = status.toLowerCase();
    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;

    const leaves = await Leave.findAll({
      where,
      include: [
        {
          model: req.tenantModels.Staff,
          as: "staff",
          attributes: ["name"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const data = leaves.map((l) => {
      const plain = l.get({ plain: true });
      plain.staff_name = plain.staff?.name || null;
      delete plain.staff;
      return plain;
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Leaves Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};


exports.getPendingLeaves = async (req, res) => {
  try {
    const { staff_id, leave_type, school_code, academicYearId: qAcademicYearId } = req.query;

    const { Leave } = req.tenantModels;

    const where = { status: "pending" };
    if (staff_id) where.staff_id = staff_id;
    if (leave_type) where.leave_type = leave_type;
    if (school_code) where.school_code = school_code;
    const ayId = qAcademicYearId || req.context.academicYearId;
    if (ayId) where.academicYearId = ayId;

    const leaves = await Leave.findAll({
      where,
      include: [
        {
          model: req.tenantModels.Staff,
          as: "staff",
          attributes: ["id", "name", "email", "phone"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const data = leaves.map((l) => {
      const plain = l.get({ plain: true });
      plain.staff_name = plain.staff?.name || null;
      return plain;
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Pending Leaves Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getLeaveById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Leave ID is required",
      });
    }

    const { Leave } = req.tenantModels;

    const leave = await Leave.findByPk(id);

    if (!leave) {
      return res.status(404).json({
        status: false,
        message: "Leave not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: leave,
    });
  } catch (err) {
    console.error("Get Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateLeave = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Leave ID is required",
      });
    }

    const { Leave } = req.tenantModels;

    const leave = await Leave.findByPk(id);

    if (!leave) {
      return res.status(404).json({
        status: false,
        message: "Leave not found",
      });
    }

    await leave.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Leave updated successfully",
      data: leave,
    });
  } catch (err) {
    console.error("Update Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.approveLeave = async (req, res) => {
  const { Leave, Staff } = req.tenantModels;
  const transaction = await req.tenantModels.Leave.sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { approved_by, remarks } = req.body;

    if (!id || !approved_by) {
      await transaction.rollback();
      return res.status(400).json({
        status: false,
        message: "Leave ID and approver ID are required",
      });
    }

    const leave = await Leave.findByPk(id, { transaction });

    if (!leave) {
      await transaction.rollback();
      return res.status(404).json({
        status: false,
        message: "Leave not found",
      });
    }

    // Check if leave is already processed
    if (leave.status !== "pending") {
      await transaction.rollback();
      return res.status(400).json({
        status: false,
        message: `Leave is already ${leave.status}`,
      });
    }

    // Update leave status
    await leave.update({
      status: "approved",
      approved_by,
      approved_at: new Date(),
      remarks: remarks || leave.remarks,
    }, { transaction });

    // Fetch staff details for notification
    const staff = await Staff.findByPk(leave.staff_id, {
      attributes: ["id", "name", "role", "email", "phone", "school_id", "school_code"],
      transaction,
    });

    // Fetch approver details
    const approver = await Staff.findByPk(approved_by, {
      attributes: ["id", "name", "role"],
      transaction,
    });

    // Commit transaction before sending notifications
    await transaction.commit();

    // Send notification to applicant (non-blocking)
    let notificationResult = { notification: null, fcm_sent: false };
    try {
      notificationResult = await LeaveNotificationService.notifyLeaveApproved(req.tenantModels, {
        staff,
        leave,
        approver,
      });
    } catch (notifErr) {
      console.error("Leave approval notification error:", notifErr.message);
      // Don't fail the request if notification fails
    }

    return res.status(200).json({
      status: true,
      message: "Leave approved successfully",
      data: leave,
      notification_sent: notificationResult.fcm_sent,
    });
  } catch (err) {
    await transaction.rollback();
    console.error("Approve Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.rejectLeave = async (req, res) => {
  const { Leave, Staff } = req.tenantModels;
  const transaction = await req.tenantModels.Leave.sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { approved_by, remarks } = req.body;

    if (!id || !approved_by) {
      await transaction.rollback();
      return res.status(400).json({
        status: false,
        message: "Leave ID and approver ID are required",
      });
    }

    const leave = await Leave.findByPk(id, { transaction });

    if (!leave) {
      await transaction.rollback();
      return res.status(404).json({
        status: false,
        message: "Leave not found",
      });
    }

    // Check if leave is already processed
    if (leave.status !== "pending") {
      await transaction.rollback();
      return res.status(400).json({
        status: false,
        message: `Leave is already ${leave.status}`,
      });
    }

    // Update leave status with rejection reason
    const rejectionReason = remarks || "Leave rejected";
    await leave.update({
      status: "rejected",
      approved_by,
      approved_at: new Date(),
      remarks: rejectionReason,
    }, { transaction });

    // Fetch staff details for notification
    const staff = await Staff.findByPk(leave.staff_id, {
      attributes: ["id", "name", "role", "email", "phone", "school_id", "school_code"],
      transaction,
    });

    // Fetch approver details
    const approver = await Staff.findByPk(approved_by, {
      attributes: ["id", "name", "role"],
      transaction,
    });

    // Commit transaction before sending notifications
    await transaction.commit();

    // Send notification to applicant with rejection reason (non-blocking)
    let notificationResult = { notification: null, fcm_sent: false };
    try {
      notificationResult = await LeaveNotificationService.notifyLeaveRejected(req.tenantModels, {
        staff,
        leave,
        approver,
        reason: rejectionReason,
      });
    } catch (notifErr) {
      console.error("Leave rejection notification error:", notifErr.message);
      // Don't fail the request if notification fails
    }

    return res.status(200).json({
      status: true,
      message: "Leave rejected",
      data: leave,
      notification_sent: notificationResult.fcm_sent,
    });
  } catch (err) {
    await transaction.rollback();
    console.error("Reject Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getLeaveBalance = async (req, res) => {
  try {
    const { staff_id, academic_year } = req.query;

    if (!staff_id) {
      return res.status(400).json({
        status: false,
        message: "staff_id is required",
      });
    }

    const year = academic_year || new Date().getFullYear().toString();

    const { Leave, StaffLeaveAllocation } = req.tenantModels;

    const allocWhere = {};
    if (academic_year) allocWhere.academicYearId = academic_year;

    const allocations = await StaffLeaveAllocation.findAll({
      where: allocWhere,
    });

    if (!allocations.length) {
      return res.status(200).json({
        status: true,
        academic_year: year,
        total_allocated: 0,
        total_used: 0,
        total_balance: 0,
        balance_list: [],
        used_list: [],
        message: "No leave allocations found for this academic year",
      });
    }

    const leaveTypes = allocations.map((a) => a.leave_type);

    const usedLeaves = await Leave.findAll({
      where: {
        staff_id,
        status: "approved",
        leave_type: leaveTypes,
      },
    });

    const usedMap = {};

    usedLeaves.forEach((leave) => {
      usedMap[leave.leave_type] =
        (usedMap[leave.leave_type] || 0) + Number(leave.total_days || 0);
    });

    const balanceList = allocations.map((a) => {
      const used = Number(usedMap[a.leave_type] || 0);
      return {
        leave_type: a.leave_type,
        allocated: Number(a.allocated_days),
        used,
        balance: Number(a.allocated_days) - used,
      };
    });

    const usedList = Object.entries(usedMap).map(([leave_type, days]) => ({
      leave_type,
      total_days: days,
    }));

    const total_allocated = balanceList.reduce(
      (sum, item) => sum + item.allocated,
      0
    );

    const total_used = balanceList.reduce(
      (sum, item) => sum + item.used,
      0
    );

    const total_balance = balanceList.reduce(
      (sum, item) => sum + item.balance,
      0
    );

    return res.status(200).json({
      status: true,
      academic_year: year,
      total_allocated,
      total_used,
      total_balance,
      balance_list: balanceList,
      used_list: usedList,
    });
  } catch (error) {
    console.error("Leave balance error:", error);

    return res.status(500).json({
      status: false,
      message: "Error fetching leave balance",
      error: error.message,
    });
  }
};

exports.deleteLeave = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Leave ID is required",
      });
    }

    const { Leave } = req.tenantModels;

    const leave = await Leave.findByPk(id);

    if (!leave) {
      return res.status(404).json({
        status: false,
        message: "Leave not found",
      });
    }

    // Only allow deletion of pending leaves
    if (leave.status !== "pending") {
      return res.status(400).json({
        status: false,
        message: "Only pending leaves can be deleted",
      });
    }

    await leave.destroy();

    return res.status(200).json({
      status: true,
      message: "Leave deleted successfully",
    });
  } catch (err) {
    console.error("Delete Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

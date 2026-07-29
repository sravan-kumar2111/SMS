const { Op } = require("sequelize");
const FeeNotificationService = require("../../../services/feeNotification.service");
const { FEE_NOTIFICATION_TYPES } = require("../../../utils/feeNotificationTypes");

/**
 * POST /tenant/sendoverduenotifications
 *
 * Finds all students with overdue fees (dueDate < today, unpaid balance)
 * and sends FEE_OVERDUE notifications to students + parents.
 */
exports.sendOverdueNotifications = async (req, res) => {
  try {
    const {
      Student, StudentFeeAssignment, FeeStructure, Payment,
    } = req.tenantModels;

    const { class_id, section_id, feeStructureId, academicYearId: bodyAYId } = req.body || {};
    const academicYearId = bodyAYId || req.context?.academicYearId || req.academicYearId;

    const today = new Date().toISOString().split("T")[0];

    const structureWhere = {};
    if (academicYearId) structureWhere.academicYearId = academicYearId;
    if (feeStructureId) structureWhere.id = feeStructureId;
    if (class_id) structureWhere.classId = class_id;
    if (section_id) structureWhere.sectionId = section_id;

    const allStructures = await FeeStructure.findAll({
      where: structureWhere,
      attributes: ["id", "feeHeadId", "dueDate", "academicYearId", "classId", "sectionId"],
      raw: true,
    });

    const overdueStructures = allStructures.filter(
      (s) => s.dueDate && s.dueDate < today
    );

    if (overdueStructures.length === 0) {
      const withDueDate = allStructures.filter((s) => s.dueDate);
      console.log(`[FeeNotification] No overdue. Today: ${today}, Structures: ${allStructures.length}, With dueDate: ${withDueDate.length}`);

      return res.status(200).json({
        status: true,
        message: "No overdue fee structures found",
        notifications_sent: 0,
      });
    }

    const structureIds = overdueStructures.map((s) => s.id);
    const assignments = await StudentFeeAssignment.findAll({
      where: { feeStructureId: { [Op.in]: structureIds } },
      attributes: ["id", "studentId", "feeStructureId", "finalAmount"],
    });

    if (assignments.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No fee assignments found for overdue structures",
        notifications_sent: 0,
      });
    }

    const studentIds = [...new Set(assignments.map((a) => a.studentId).filter(Boolean))];
    const allPayments = await Payment.findAll({
      where: {
        student_id: { [Op.in]: studentIds },
        fee_type: "feehead",
        fee_reference_id: { [Op.in]: assignments.map((a) => a.id) },
      },
      attributes: ["student_id", "fee_reference_id", "amount_received"],
    });

    const studentWhere = { id: { [Op.in]: studentIds } };
    if (class_id) studentWhere.class_id = class_id;
    if (section_id) studentWhere.sectionId = section_id;

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "first_name", "last_name"],
    });
    const studentMap = {};
    for (const s of students) {
      studentMap[s.id] = `${s.first_name} ${s.last_name || ""}`.trim();
    }

    const overdueList = [];
    for (const assignment of assignments) {
      if (!studentMap[assignment.studentId]) continue;

      const paid = allPayments
        .filter(
          (p) =>
            p.student_id === assignment.studentId &&
            p.fee_reference_id === assignment.id
        )
        .reduce((sum, p) => sum + p.amount_received, 0);

      const dueAmount = Math.max(Number(assignment.finalAmount) - paid, 0);
      if (dueAmount <= 0) continue;

      const structure = overdueStructures.find((s) => s.id === assignment.feeStructureId);

      overdueList.push({
        studentId: assignment.studentId,
        studentName: studentMap[assignment.studentId],
        dueAmount,
        dueDate: structure?.dueDate || null,
        feeId: assignment.id,
      });
    }

    if (overdueList.length === 0) {
      return res.status(200).json({
        status: true,
        message: "All fees are paid. No overdue notifications needed",
        notifications_sent: 0,
      });
    }

    const result = await FeeNotificationService.sendBulkOverdueNotifications(
      req.tenantModels,
      overdueList
    );

    return res.status(200).json({
      status: true,
      message: "Overdue fee notifications processed",
      total_overdue_students: overdueList.length,
      notifications_sent: result.notifications_sent,
      errors: result.errors,
    });
  } catch (err) {
    console.error("Send Overdue Notifications Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

/**
 * POST /tenant/sendfeeduereminders
 *
 * Sends FEE_DUE_REMINDER notifications for fees due within the next N days.
 */
exports.sendFeeDueReminders = async (req, res) => {
  try {
    const {
      Student, StudentFeeAssignment, FeeStructure, Payment,
    } = req.tenantModels;

    const { days = 7, class_id, section_id, academicYearId: bodyAYId } = req.body || {};
    const academicYearId = bodyAYId || req.context?.academicYearId || req.academicYearId;

    const today = new Date();
    const futureDate = new Date(today);
    futureDate.setDate(today.getDate() + Number(days));
    const todayStr = today.toISOString().split("T")[0];
    const futureStr = futureDate.toISOString().split("T")[0];

    const structureWhere = {};
    if (academicYearId) structureWhere.academicYearId = academicYearId;
    if (class_id) structureWhere.classId = class_id;
    if (section_id) structureWhere.sectionId = section_id;

    const allStructures = await FeeStructure.findAll({
      where: structureWhere,
      attributes: ["id", "feeHeadId", "dueDate", "academicYearId", "classId", "sectionId"],
      raw: true,
    });

    const upcomingStructures = allStructures.filter(
      (s) => s.dueDate && s.dueDate >= todayStr && s.dueDate <= futureStr
    );

    if (upcomingStructures.length === 0) {
      return res.status(200).json({
        status: true,
        message: `No fees due within the next ${days} days`,
        notifications_sent: 0,
      });
    }

    const structureIds = upcomingStructures.map((s) => s.id);
    const assignments = await StudentFeeAssignment.findAll({
      where: { feeStructureId: { [Op.in]: structureIds } },
      attributes: ["id", "studentId", "feeStructureId", "finalAmount"],
    });

    if (assignments.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No fee assignments found for upcoming due dates",
        notifications_sent: 0,
      });
    }

    const studentIds = [...new Set(assignments.map((a) => a.studentId).filter(Boolean))];
    const allPayments = await Payment.findAll({
      where: {
        student_id: { [Op.in]: studentIds },
        fee_type: "feehead",
        fee_reference_id: { [Op.in]: assignments.map((a) => a.id) },
      },
      attributes: ["student_id", "fee_reference_id", "amount_received"],
    });

    const studentWhere = { id: { [Op.in]: studentIds } };
    if (class_id) studentWhere.class_id = class_id;
    if (section_id) studentWhere.sectionId = section_id;

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "first_name", "last_name"],
    });
    const studentMap = {};
    for (const s of students) {
      studentMap[s.id] = `${s.first_name} ${s.last_name || ""}`.trim();
    }

    const reminderList = [];
    for (const assignment of assignments) {
      if (!studentMap[assignment.studentId]) continue;

      const paid = allPayments
        .filter(
          (p) =>
            p.student_id === assignment.studentId &&
            p.fee_reference_id === assignment.id
        )
        .reduce((sum, p) => sum + p.amount_received, 0);

      const dueAmount = Math.max(Number(assignment.finalAmount) - paid, 0);
      if (dueAmount <= 0) continue;

      const structure = upcomingStructures.find((s) => s.id === assignment.feeStructureId);

      reminderList.push({
        studentId: assignment.studentId,
        studentName: studentMap[assignment.studentId],
        dueAmount,
        dueDate: structure?.dueDate || null,
        feeId: assignment.id,
      });
    }

    if (reminderList.length === 0) {
      return res.status(200).json({
        status: true,
        message: "All upcoming fees are already paid",
        notifications_sent: 0,
      });
    }

    const result = await FeeNotificationService.sendBulkFeeReminders(
      req.tenantModels,
      reminderList
    );

    return res.status(200).json({
      status: true,
      message: `Fee due reminders sent for fees due within ${days} days`,
      total_students: reminderList.length,
      notifications_sent: result.notifications_sent,
      errors: result.errors,
    });
  } catch (err) {
    console.error("Send Fee Due Reminders Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

/**
 * POST /tenant/sendfeenotification
 *
 * Send a single custom fee notification to a specific user.
 */
exports.sendSingleFeeNotification = async (req, res) => {
  try {
    const {
      notificationType, userId, userType, studentId,
      feeId, receiptId, amount, balanceAmount, dueAmount,
      dueDate, lateFee, totalAmount, receiptNo, studentName, paymentMode,
    } = req.body;

    if (!notificationType || !userId || !userType) {
      return res.status(400).json({
        status: false,
        message: "notificationType, userId, and userType are required",
      });
    }

    const result = await FeeNotificationService.sendFeeNotification(req.tenantModels, {
      notificationType, userId, userType, studentId,
      feeId, receiptId, amount, balanceAmount, dueAmount,
      dueDate, lateFee, totalAmount, receiptNo, studentName, paymentMode,
    });

    return res.status(200).json({
      status: true,
      message: "Fee notification sent successfully",
      data: result,
    });
  } catch (err) {
    console.error("Send Single Fee Notification Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

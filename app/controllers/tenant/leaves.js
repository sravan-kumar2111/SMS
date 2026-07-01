const { Op } = require("sequelize");

exports.addLeave = async (req, res) => {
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
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const start = new Date(start_date);
    const end = new Date(end_date);

    if (end < start) {
      return res.status(400).json({
        status: false,
        message: "End date cannot be before start date",
      });
    }

    const diffTime = Math.abs(end - start);
    const total_days = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const { Leave } = req.tenantModels;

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
    });

    if (existingLeave) {
      return res.status(400).json({
        status: false,
        message:
          "Leave already exists for the selected dates. You can apply again only if the previous leave was rejected.",
      });
    }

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
    });

    return res.status(201).json({
      status: true,
      message: "Leave request submitted successfully",
      data: newLeave,
    });
  } catch (err) {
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
    if (status) where.status = status;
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
  try {
    const { id } = req.params;
    const { approved_by, remarks } = req.body;

    if (!id || !approved_by) {
      return res.status(400).json({
        status: false,
        message: "Leave ID and approver ID are required",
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

    await leave.update({
      status: "approved",
      approved_by,
      approved_at: new Date(),
      remarks: remarks || leave.remarks,
    });

    return res.status(200).json({
      status: true,
      message: "Leave approved successfully",
      data: leave,
    });
  } catch (err) {
    console.error("Approve Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.rejectLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { approved_by, remarks } = req.body;

    if (!id || !approved_by) {
      return res.status(400).json({
        status: false,
        message: "Leave ID and approver ID are required",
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

    await leave.update({
      status: "rejected",
      approved_by,
      approved_at: new Date(),
      remarks: remarks || "Leave rejected",
    });

    return res.status(200).json({
      status: true,
      message: "Leave rejected",
      data: leave,
    });
  } catch (err) {
    console.error("Reject Leave Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// exports.getLeaveBalance = async (req, res) => {
//   try {
//     const { staff_id, academic_year } = req.query;

//     if (!staff_id) {
//       return res.status(400).json({ status: false, message: "staff_id is required" });
//     }

//     const year = academic_year || new Date().getFullYear().toString();

//     const { Leave } = req.tenantModels;

//     const where = {
//       staff_id,
//       status: "approved",
//       leave_type: Object.keys(LEAVE_ALLOCATION),
//     };
//     if (academic_year) where.academic_year = academic_year;

//     const usedLeaves = await Leave.findAll({ where });

//     const usedMap = {};
//     usedLeaves.forEach((l) => {
//       usedMap[l.leave_type] = (usedMap[l.leave_type] || 0) + l.total_days;
//     });

//     const leaveTypes = ["casual", "sick", "personal", "emergency"];

//     const balanceList = leaveTypes.map((type) => {
//       const allocated = LEAVE_ALLOCATION[type];
//       const used = usedMap[type] || 0;
//       return {
//         leave_type: type,
//         allocated,
//         used,
//         balance: allocated - used,
//       };
//     });

//     const usedList = Object.entries(usedMap).map(([leave_type, days]) => ({
//       leave_type,
//       total_days: days,
//     }));

//     return res.json({
//       status: true,
//       academic_year: year,
//       balance_list: balanceList,
//       used_list: usedList,
//     });
//   } catch (error) {
//     console.error("Leave balance error:", error);
//     return res.status(500).json({ status: false, message: "Error fetching leave balance", error: error.message });
//   }
// };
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

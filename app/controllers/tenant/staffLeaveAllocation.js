const { Op } = require("sequelize");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addAllocation = async (req, res) => {
  try {
    const { allocations, academicYearId, school_code } = req.body;

    if (!allocations || !Array.isArray(allocations) || !allocations.length) {
      return res.status(400).json({ status: false, message: "allocations array is required" });
    }

    if (!academicYearId || !uuidRegex.test(academicYearId)) {
      return res.status(400).json({ status: false, message: "Valid academicYearId is required" });
    }

    if (!school_code) {
      return res.status(400).json({ status: false, message: "school_code is required" });
    }

    const { StaffLeaveAllocation } = req.tenantModels;
    const results = [];

    for (const item of allocations) {
      const { leave_type, allocated_days } = item;
      if (!leave_type || allocated_days == null) continue;

      try {
        const [alloc, created] = await StaffLeaveAllocation.findOrCreate({
          where: { leave_type, academicYearId, school_code },
          defaults: { leave_type, allocated_days, academicYearId, school_code },
        });

        if (created) {
          results.push({ leave_type, status: "created", data: alloc });
        } else {
          await alloc.update({ allocated_days });
          results.push({ leave_type, status: "updated", data: alloc });
        }
      } catch (err) {
        results.push({ leave_type, status: "error", message: err.message });
      }
    }

    return res.status(200).json({ status: true, message: "Bulk operation completed", data: results });
  } catch (err) {
    console.error("Add Leave Allocation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllocations = async (req, res) => {
  try {
    const { academicYearId, leave_type, school_code } = req.query;
    const { StaffLeaveAllocation } = req.tenantModels;

    const where = {};
    if (academicYearId) {
      if (!uuidRegex.test(academicYearId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = academicYearId;
    }
    if (leave_type) where.leave_type = leave_type;
    if (school_code) where.school_code = school_code;

    const allocations = await StaffLeaveAllocation.findAll({ where, order: [["createdAt", "DESC"]] });

    return res.status(200).json({ status: true, count: allocations.length, data: allocations });
  } catch (err) {
    console.error("Get Leave Allocations Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllocationById = async (req, res) => {
  try {
    const { id } = req.params;
    const { StaffLeaveAllocation } = req.tenantModels;

    const alloc = await StaffLeaveAllocation.findByPk(id);
    if (!alloc) {
      return res.status(404).json({ status: false, message: "Allocation not found" });
    }

    return res.status(200).json({ status: true, data: alloc });
  } catch (err) {
    console.error("Get Allocation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateAllocation = async (req, res) => {
  try {
    const { id } = req.params;
    const { allocated_days, leave_type, school_code } = req.body;
    const { StaffLeaveAllocation } = req.tenantModels;

    const alloc = await StaffLeaveAllocation.findByPk(id);
    if (!alloc) {
      return res.status(404).json({ status: false, message: "Allocation not found" });
    }

    const updateData = {};
    if (allocated_days != null) updateData.allocated_days = allocated_days;
    if (leave_type) updateData.leave_type = leave_type;
    if (school_code) updateData.school_code = school_code;

    await alloc.update(updateData);
    return res.status(200).json({ status: true, message: "Allocation updated", data: alloc });
  } catch (err) {
    console.error("Update Allocation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteAllocation = async (req, res) => {
  try {
    const { id } = req.params;
    const { StaffLeaveAllocation } = req.tenantModels;

    const alloc = await StaffLeaveAllocation.findByPk(id);
    if (!alloc) {
      return res.status(404).json({ status: false, message: "Allocation not found" });
    }

    await alloc.destroy();
    return res.status(200).json({ status: true, message: "Allocation deleted" });
  } catch (err) {
    console.error("Delete Allocation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getStaffLeaveSummary = async (req, res) => {
  try {
    const { staff_id, academicYearId, school_code } = req.query;

    if (!staff_id) {
      return res.status(400).json({ status: false, message: "staff_id is required" });
    }

    if (academicYearId && !uuidRegex.test(academicYearId)) {
      return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
    }

    const { StaffLeaveAllocation, Leave } = req.tenantModels;

    const where = {};
    if (academicYearId) where.academicYearId = academicYearId;
    if (school_code) where.school_code = school_code;

    const allocations = await StaffLeaveAllocation.findAll({ where });
    if (!allocations.length) {
      return res.status(200).json({ status: true, data: [] });
    }

    const leaveWhere = { staff_id, status: "approved" };
    if (academicYearId) leaveWhere.academicYearId = academicYearId;

    const usedLeaves = await Leave.findAll({ where: leaveWhere });

    const usedMap = {};
    usedLeaves.forEach((l) => {
      usedMap[l.leave_type] = (usedMap[l.leave_type] || 0) + Number(l.total_days || 0);
    });

    const summary = allocations.map((a) => ({
      id: a.id,
      leave_type: a.leave_type,
      allocated: a.allocated_days,
      used: usedMap[a.leave_type] || 0,
      balance: a.allocated_days - (usedMap[a.leave_type] || 0),
    }));

    return res.status(200).json({ status: true, data: summary });
  } catch (err) {
    console.error("Staff Leave Summary Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

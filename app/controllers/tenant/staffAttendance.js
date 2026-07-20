const { Op } = require("sequelize");

// ─── Helper: Check if date falls on Sunday or Holiday ──────────────
async function isHolidayOrSunday(Holiday, date) {
  const day = new Date(date + "T00:00:00").getDay();
  if (day === 0) return { blocked: true, reason: "Sunday" };

  const holiday = await Holiday.findOne({ where: { date }, attributes: ["id", "holidayname"] });
  if (holiday) return { blocked: true, reason: `Holiday (${holiday.holidayname})` };

  return { blocked: false };
}

// ─── Helper: Find approved leave for staff on a given date ─────────
async function findApprovedLeave(Leave, staff_id, date) {
  return Leave.findOne({
    where: {
      staff_id,
      status: "approved",
      start_date: { [Op.lte]: date },
      end_date: { [Op.gte]: date },
    },
    attributes: ["id", "leave_type", "start_date", "end_date"],
  });
}

// ─── Helper: Check if attendance already exists for staff on date ──
async function findExistingAttendance(StaffAttendance, staff_id, date) {
  return StaffAttendance.findOne({ where: { staff_id, date } });
}

// ─── 1. Mark Staff Attendance (with auto-leave) ────────────────────
exports.markStaffAttendance = async (req, res) => {
  try {
    const { attendance_records, school_code } = req.body;

    if (!attendance_records || !Array.isArray(attendance_records) || attendance_records.length === 0) {
      return res.status(400).json({
        status: false,
        message: "attendance_records array is required",
      });
    }

    if (!school_code) {
      return res.status(400).json({
        status: false,
        message: "school_code is required",
      });
    }

    const { StaffAttendance, Holiday, Leave } = req.tenantModels;

    const created = [];
    const autoLeaves = [];
    const errors = [];

    for (const record of attendance_records) {
      try {
        const { staff_id, date, status, working_day, remarks } = record;

        if (!staff_id || !date) {
          errors.push({ data: record, error: "Missing required fields (staff_id, date)" });
          continue;
        }

        // Priority 1: Block on Holiday/Sunday
        const holidayCheck = await isHolidayOrSunday(Holiday, date);
        if (holidayCheck.blocked) {
          return res.status(400).json({
            status: false,
            message: `Cannot mark attendance on ${holidayCheck.reason}. Date: ${date}`,
          });
        }

        // Priority 2: Check existing attendance
        const existing = await findExistingAttendance(StaffAttendance, staff_id, date);
        if (existing) {
          errors.push({ data: record, error: "Attendance already marked for this staff on this date" });
          continue;
        }

        // Priority 3: Check approved leave → auto-mark as leave
        const approvedLeave = await findApprovedLeave(Leave, staff_id, date);
        if (approvedLeave) {
          const newAttendance = await StaffAttendance.create({
            staff_id,
            date,
            status: "leave",
            working_day: true,
            school_code,
            remarks: approvedLeave.leave_type,
            academicYearId: req.context.academicYearId || null,
          });
          autoLeaves.push({
            staff_id,
            date,
            status: "leave",
            leave_type: approvedLeave.leave_type,
            leave_id: approvedLeave.id,
          });
          created.push(newAttendance);
          continue;
        }

        // Priority 4: Normal attendance marking
        const validStatuses = ["present", "absent", "halfday", "leave"];
        const finalStatus = status || "present";
        if (!validStatuses.includes(finalStatus)) {
          errors.push({ data: record, error: `Invalid status '${finalStatus}'. Must be one of: ${validStatuses.join(", ")}` });
          continue;
        }

        const newAttendance = await StaffAttendance.create({
          staff_id,
          date,
          status: finalStatus,
          working_day: working_day !== undefined ? working_day : true,
          school_code,
          remarks,
          academicYearId: req.context.academicYearId || null,
        });

        created.push(newAttendance);
      } catch (err) {
        errors.push({ data: record, error: err.message });
      }
    }

    // If no records were created, return 400 with the error
    if (created.length === 0 && errors.length > 0) {
      return res.status(400).json({
        status: false,
        message: errors[0].error,
      });
    }

    return res.status(201).json({
      status: true,
      message: `Successfully marked ${created.length} staff attendance records`,
      data: created,
      auto_leaves: autoLeaves.length > 0 ? autoLeaves : undefined,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Mark Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 2. Bulk Add Staff Attendance (with auto-leave) ────────────────
exports.bulkAddStaffAttendance = async (req, res) => {
  try {
    if (!req.body || !Array.isArray(req.body.attendance_records)) {
      return res.status(400).json({
        status: false,
        message: "An array of attendance records is required in the 'attendance_records' field",
      });
    }

    const { school_code } = req.body;
    if (!school_code) {
      return res.status(400).json({
        status: false,
        message: "school_code is required",
      });
    }

    const { StaffAttendance, Holiday, Leave } = req.tenantModels;
    const { attendance_records } = req.body;
    const validStatuses = ["present", "absent", "halfday", "leave"];
    const errors = [];
    const autoLeaves = [];
    const validRecords = [];

    for (let i = 0; i < attendance_records.length; i++) {
      const { staff_id, date, status, working_day, remarks } = attendance_records[i];
      const rowErrors = [];

      if (!staff_id) rowErrors.push("staff_id is required");
      if (!date) rowErrors.push("date is required");

      const finalStatus = status || "present";
      if (!validStatuses.includes(finalStatus)) {
        rowErrors.push(`status must be one of: ${validStatuses.join(", ")}`);
      }

      if (rowErrors.length) {
        errors.push({ row: i, errors: rowErrors });
        continue;
      }

      // Priority 1: Block on Holiday/Sunday
      const holidayCheck = await isHolidayOrSunday(Holiday, date);
      if (holidayCheck.blocked) {
        errors.push({ row: i, errors: [`Cannot mark attendance on ${holidayCheck.reason}. Date: ${date}`] });
        continue;
      }

      // Priority 2: Check existing attendance
      const existing = await findExistingAttendance(StaffAttendance, staff_id, date);
      if (existing) {
        errors.push({ row: i, errors: ["Attendance already marked for this staff on this date"] });
        continue;
      }

      // Priority 3: Check approved leave → auto-mark as leave
      const approvedLeave = await findApprovedLeave(Leave, staff_id, date);
      if (approvedLeave) {
        validRecords.push({
          staff_id,
          date,
          status: "leave",
          working_day: true,
          school_code,
          remarks: approvedLeave.leave_type,
          _autoLeave: true,
          _leaveType: approvedLeave.leave_type,
          _leaveId: approvedLeave.id,
        });
        continue;
      }

      // Priority 4: Normal attendance
      validRecords.push({
        staff_id,
        date,
        status: finalStatus,
        working_day: working_day !== undefined ? working_day : true,
        school_code,
        remarks,
      });
    }

    if (!validRecords.length && !errors.length) {
      return res.status(400).json({
        status: false,
        message: "No valid attendance records to insert",
      });
    }

    // If no valid records but errors exist, return400
    if (!validRecords.length && errors.length > 0) {
      return res.status(400).json({
        status: false,
        message: errors[0].errors ? errors[0].errors[0] : "No valid attendance records to insert",
      });
    }

    // Separate auto-leave records from manual records for clean bulkCreate
    const manualRecords = validRecords.filter((r) => !r._autoLeave);
    const autoLeaveRecords = validRecords.filter((r) => r._autoLeave);

    // Strip internal flags before DB insert
    const cleanManual = manualRecords.map(({ _autoLeave, _leaveType, _leaveId, ...rest }) => rest);
    const cleanAutoLeave = autoLeaveRecords.map(({ _autoLeave, _leaveType, _leaveId, ...rest }) => rest);

    const allToInsert = [...cleanAutoLeave, ...cleanManual];
    const created = allToInsert.length > 0 ? await StaffAttendance.bulkCreate(allToInsert) : [];

    // Build auto_leaves response
    autoLeaveRecords.forEach((r) => {
      autoLeaves.push({
        staff_id: r.staff_id,
        date: r.date,
        status: "leave",
        leave_type: r._leaveType,
        leave_id: r._leaveId,
      });
    });

    return res.status(201).json({
      status: true,
      message: `${created.length} staff attendance record(s) added successfully`,
      count: created.length,
      data: created,
      auto_leaves: autoLeaves.length > 0 ? autoLeaves : undefined,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    console.error("Bulk Add Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── Get Staff Attendance ─────────────────────────────────────────
exports.getStaffAttendance = async (req, res) => {
  try {
    const { staff_id, date, start_date, end_date, status, school_code } = req.query;

    const { StaffAttendance } = req.tenantModels;

    const where = {};
    if (staff_id) where.staff_id = staff_id;
    if (date) where.date = date;
    if (status) where.status = status;
    if (school_code) where.school_code = school_code;
    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;

    if (start_date && end_date) {
      where.date = { [Op.between]: [start_date, end_date] };
    }

    const records = await StaffAttendance.findAll({
      where,
      order: [["date", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: records.length,
      data: records,
    });
  } catch (err) {
    console.error("Get Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 5. Get Staff Attendance By ID ─────────────────────────────────
exports.getStaffAttendanceById = async (req, res) => {
  try {
    const { id } = req.params;

    const { StaffAttendance } = req.tenantModels;

    const record = await StaffAttendance.findByPk(id);

    if (!record) {
      return res.status(404).json({
        status: false,
        message: "Staff attendance record not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: record,
    });
  } catch (err) {
    console.error("Get Staff Attendance By Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 6. Update Staff Attendance ────────────────────────────────────
exports.updateStaffAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    const { StaffAttendance } = req.tenantModels;

    const record = await StaffAttendance.findByPk(id);

    if (!record) {
      return res.status(404).json({
        status: false,
        message: "Staff attendance record not found",
      });
    }

    if (req.body.status) {
      const validStatuses = ["present", "absent", "halfday", "leave"];
      if (!validStatuses.includes(req.body.status)) {
        return res.status(400).json({
          status: false,
          message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
        });
      }
    }

    await record.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Staff attendance updated successfully",
      data: record,
    });
  } catch (err) {
    console.error("Update Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 7. Delete Staff Attendance ────────────────────────────────────
exports.deleteStaffAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    const { StaffAttendance } = req.tenantModels;

    const record = await StaffAttendance.findByPk(id);

    if (!record) {
      return res.status(404).json({
        status: false,
        message: "Staff attendance record not found",
      });
    }

    await record.destroy();

    return res.status(200).json({
      status: true,
      message: "Staff attendance deleted successfully",
    });
  } catch (err) {
    console.error("Delete Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 8. Get Monthly Staff Attendance ───────────────────────────────
exports.getMonthlyStaffAttendance = async (req, res) => {
  try {
    const { staff_id, month, year, school_code } = req.query;

    if (!staff_id) {
      return res.status(400).json({ status: false, message: "staff_id is required" });
    }
    if (!month || !year) {
      return res.status(400).json({ status: false, message: "month and year are required" });
    }

    const { StaffAttendance } = req.tenantModels;

    const monthNum = parseInt(month);
    const yearNum = parseInt(year);

    const startDate = `${yearNum}-${String(monthNum).padStart(2, "0")}-01`;
    const endDate = new Date(yearNum, monthNum, 0).toISOString().split("T")[0];

    const totalDaysInMonth = new Date(yearNum, monthNum, 0).getDate();

    const where = {
      staff_id,
      date: { [Op.between]: [startDate, endDate] },
    };
    if (school_code) where.school_code = school_code;

    const records = await StaffAttendance.findAll({
      where,
      order: [["date", "ASC"]],
    });

    const present = records.filter(r => r.status === "present").length;
    const absent = records.filter(r => r.status === "absent").length;
    const halfday = records.filter(r => r.status === "halfday").length;
    const leave = records.filter(r => r.status === "leave").length;
    const workingDays = records.filter(r => r.working_day === true).length;
    const markedDays = records.length;
    const unmarkedDays = totalDaysInMonth - markedDays;

    return res.status(200).json({
      status: true,
      staff_id,
      month: monthNum,
      year: yearNum,
      summary: {
        totalDaysInMonth,
        workingDays,
        present,
        absent,
        halfday,
        leave,
        markedDays,
        unmarkedDays,
      },
      records,
    });
  } catch (err) {
    console.error("Get Monthly Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 9. Get Date Range Staff Attendance ────────────────────────────
exports.getDateRangeStaffAttendance = async (req, res) => {
  try {
    const { staff_id, start_date, end_date, school_code } = req.query;

    const { StaffAttendance, Staff, AcademicYear } = req.tenantModels;

    const where = {};
    if (staff_id) where.staff_id = staff_id;
    if (start_date && end_date) {
      where.date = { [Op.between]: [start_date, end_date] };
    } else if (start_date) {
      where.date = { [Op.gte]: start_date };
    } else if (end_date) {
      where.date = { [Op.lte]: end_date };
    }
    if (school_code) where.school_code = school_code;
    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;

    const records = await StaffAttendance.findAll({
      where,
      order: [["date", "ASC"]],
    });

    // Fetch staff info
    let staffInfo = null;
    const staffIds = [...new Set(records.map(r => r.staff_id).filter(Boolean))];
    if (staff_id) {
      staffInfo = await Staff.findByPk(staff_id, {
        attributes: ["id", "name", "emp_number"],
        raw: true,
      });
    } else if (staffIds.length) {
      const staffList = await Staff.findAll({
        where: { id: { [Op.in]: staffIds } },
        attributes: ["id", "name", "emp_number"],
        raw: true,
      });
      staffInfo = {};
      staffList.forEach(s => { staffInfo[s.id] = s; });
    }

    // Fetch academic year info
    const academicYearIds = [...new Set(records.map(r => r.academicYearId).filter(Boolean))];
    let academicYearMap = {};
    if (academicYearIds.length) {
      const years = await AcademicYear.findAll({
        where: { id: { [Op.in]: academicYearIds } },
        attributes: ["id", "yearName"],
        raw: true,
      });
      years.forEach(y => { academicYearMap[y.id] = y; });
    }

    const present = records.filter(r => r.status === "present").length;
    const absent = records.filter(r => r.status === "absent").length;
    const halfday = records.filter(r => r.status === "halfday").length;
    const leave = records.filter(r => r.status === "leave").length;
    const workingDays = records.filter(r => r.working_day === true).length;

    // Build top-level staff info
    let topStaff = null;
    if (staff_id && staffInfo) {
      topStaff = {
        id: staffInfo.id,
        name: staffInfo.name,
        employee_id: staffInfo.emp_number,
      };
    }

    // Build records with nested staff and academicYear
    const enrichedRecords = records.map(r => {
      const plain = r.get({ plain: true });
      const s = staffInfo && staffInfo[r.staff_id] ? staffInfo[r.staff_id] : (staff_id && staffInfo ? staffInfo : null);
      const ay = academicYearMap[r.academicYearId] || null;

      return {
        ...plain,
        staff: s ? { id: s.id, name: s.name, employee_id: s.emp_number } : null,
        academicYear: ay ? { id: ay.id, yearName: ay.yearName } : null,
      };
    });

    // Get academic year from first record if available
    const firstAY = records.length > 0 ? academicYearMap[records[0].academicYearId] : null;

    return res.status(200).json({
      status: true,
      staff_id: staff_id || null,
      staff_name: topStaff?.name || null,
      employee_id: topStaff?.employee_id || null,
      academicYearId: firstAY?.id || null,
      academicYearName: firstAY?.yearName || null,
      start_date: start_date || null,
      end_date: end_date || null,
      summary: {
        totalDays: records.length,
        workingDays,
        present,
        absent,
        halfday,
        leave,
      },
      records: enrichedRecords,
    });
  } catch (err) {
    console.error("Get Date Range Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 10. Get Yearly Staff Attendance ───────────────────────────────
exports.getYearlyStaffAttendance = async (req, res) => {
  try {
    const { staff_id, year, school_code } = req.query;

    if (!staff_id) {
      return res.status(400).json({ status: false, message: "staff_id is required" });
    }
    if (!year) {
      return res.status(400).json({ status: false, message: "year is required" });
    }

    const { StaffAttendance } = req.tenantModels;

    const yearNum = parseInt(year);
    const startDate = `${yearNum}-01-01`;
    const endDate = `${yearNum}-12-31`;

    const where = {
      staff_id,
      date: { [Op.between]: [startDate, endDate] },
    };
    if (school_code) where.school_code = school_code;

    const records = await StaffAttendance.findAll({
      where,
      order: [["date", "ASC"]],
    });

    const monthlyBreakdown = {};
    for (let m = 1; m <= 12; m++) {
      monthlyBreakdown[m] = { present: 0, absent: 0, halfday: 0, leave: 0, workingDays: 0 };
    }

    records.forEach(r => {
      const m = new Date(r.date).getMonth() + 1;
      if (monthlyBreakdown[m]) {
        monthlyBreakdown[m][r.status]++;
        if (r.working_day) monthlyBreakdown[m].workingDays++;
      }
    });

    const present = records.filter(r => r.status === "present").length;
    const absent = records.filter(r => r.status === "absent").length;
    const halfday = records.filter(r => r.status === "halfday").length;
    const leave = records.filter(r => r.status === "leave").length;
    const workingDays = records.filter(r => r.working_day === true).length;
    const markedDays = records.length;

    return res.status(200).json({
      status: true,
      staff_id,
      year: yearNum,
      summary: {
        markedDays,
        workingDays,
        present,
        absent,
        halfday,
        leave,
      },
      monthlyBreakdown,
      records,
    });
  } catch (err) {
    console.error("Get Yearly Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ─── 11. Get Staff Attendance By Staff ID ──────────────────────────
exports.getStaffAttendanceByStaffId = async (req, res) => {
  try {
    const { staff_id } = req.params;

    if (!staff_id) {
      return res.status(400).json({
        status: false,
        message: "staff_id is required",
      });
    }

    const { StaffAttendance } = req.tenantModels;

    const records = await StaffAttendance.findAll({
      where: { staff_id },
      order: [["date", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: records.length,
      data: records,
    });
  } catch (err) {
    console.error("Get Staff Attendance By Staff Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

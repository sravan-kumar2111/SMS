const { Op } = require("sequelize");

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

    const { StaffAttendance } = req.tenantModels;

    const created = [];
    const errors = [];

    for (const record of attendance_records) {
      try {
        const { staff_id, date, status, working_day, remarks } = record;

        if (!staff_id || !date) {
          errors.push({ data: record, error: "Missing required fields (staff_id, date)" });
          continue;
        }

        const validStatuses = ["present", "absent", "halfday", "leave"];
        const finalStatus = status || "present";
        if (!validStatuses.includes(finalStatus)) {
          errors.push({ data: record, error: `Invalid status '${finalStatus}'. Must be one of: ${validStatuses.join(", ")}` });
          continue;
        }

        const existing = await StaffAttendance.findOne({
          where: { staff_id, date },
        });

        if (existing) {
          errors.push({ data: record, error: "Attendance already marked for this staff on this date" });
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

    return res.status(201).json({
      status: true,
      message: `Successfully marked ${created.length} staff attendance records`,
      data: created,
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

exports.getDateRangeStaffAttendance = async (req, res) => {
  try {
    const { staff_id, start_date, end_date, school_code } = req.query;

    if (!staff_id) {
      return res.status(400).json({ status: false, message: "staff_id is required" });
    }
    if (!start_date || !end_date) {
      return res.status(400).json({ status: false, message: "start_date and end_date are required" });
    }

    const { StaffAttendance } = req.tenantModels;

    const where = {
      staff_id,
      date: { [Op.between]: [start_date, end_date] },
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

    return res.status(200).json({
      status: true,
      staff_id,
      start_date,
      end_date,
      summary: {
        totalDays: records.length,
        workingDays,
        present,
        absent,
        halfday,
        leave,
      },
      records,
    });
  } catch (err) {
    console.error("Get Date Range Staff Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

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

    const { StaffAttendance } = req.tenantModels;
    const { attendance_records } = req.body;
    const validStatuses = ["present", "absent", "halfday", "leave"];
    const errors = [];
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

      const existing = await StaffAttendance.findOne({
        where: { staff_id, date },
      });

      if (existing) {
        errors.push({ row: i, errors: ["Attendance already marked for this staff on this date"] });
        continue;
      }

      validRecords.push({
        staff_id,
        date,
        status: finalStatus,
        working_day: working_day !== undefined ? working_day : true,
        school_code,
        remarks,
      });
    }

    if (!validRecords.length) {
      return res.status(400).json({
        status: false,
        message: "No valid attendance records to insert",
        errors,
      });
    }

    const created = await StaffAttendance.bulkCreate(validRecords);

    return res.status(201).json({
      status: true,
      message: `${created.length} staff attendance record(s) added successfully`,
      count: created.length,
      data: created,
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

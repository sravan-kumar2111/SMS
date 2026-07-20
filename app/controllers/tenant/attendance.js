const { Op, Sequelize } = require("sequelize");
const { sendNotification } = require("../../../services/notification.service");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function isHolidayOrSunday(Holiday, date) {
  const day = new Date(date + "T00:00:00").getDay();
  if (day === 0) return { blocked: true, reason: "Sunday" };

  const holiday = await Holiday.findOne({ where: { date }, attributes: ["id", "holidayname"] });
  if (holiday) return { blocked: true, reason: `Holiday (${holiday.holidayname})` };

  return { blocked: false };
}

exports.markAttendance = async (req, res) => {
  try {
    const { class_id, section_id, teacher_id, date, academicYearId: bodyAcademicYearId, attendance } = req.body;

    const academicYearId = bodyAcademicYearId || req.context.academicYearId;

    if (!class_id || !section_id || !teacher_id || !date || !academicYearId || !attendance) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const { Attendance, Student, Holiday } = req.tenantModels;

        const holidayCheck = await isHolidayOrSunday(Holiday, date);
    if (holidayCheck.blocked) {
      return res.status(400).json({ status: false, message: `Cannot mark attendance on ${holidayCheck.reason}. Date: ${date}` });
    }

    const created = [];
    const errors = [];

    for (const record of attendance) {
      try {
        const { studentId, status } = record;

        if (!studentId) {
          errors.push({ data: record, error: "Missing studentId" });
          continue;
        }

        const existing = await Attendance.findOne({ where: { studentId, date } });

        if (existing) {
          errors.push({ data: record, error: "Attendance already marked for this student on this date" });
          continue;
        }

        const newAttendance = await Attendance.create({
          studentId,
          class_id,
          section_id,
          teacher_id,
          academicYearId,
          date,
          status: status || "present",
        });

        created.push(newAttendance);

        const attStatus = (status || "present").toLowerCase();
        const student = await Student.findByPk(studentId, { attributes: ["id", "first_name", "last_name"] });
        const studentName = student ? `${student.first_name} ${student.last_name}`.trim() : "Student";

        const statusMessages = {
          present: `${studentName} has been marked Present for ${date}.`,
          absent: `${studentName} has been marked Absent for ${date}.`,
          late: `${studentName} arrived late for ${date}.`,
          "half-day": `${studentName} has been marked Half-Day for ${date}.`,
        };

        const statusTitles = {
          present: "✅ Attendance Marked",
          absent: "⚠️ Absence Recorded",
          late: "🕐 Late Attendance",
          "half-day": "🕑 Half-Day Attendance",
        };

        const sendNotif = async (opts) => {
          try {
            await sendNotification(req.tenantModels, opts);
          } catch (e) {
            console.error("Attendance notification failed (non-blocking):", e.message);
          }
        };
        await sendNotif({ receiver_id: studentId, receiver_type: "STUDENT", title: statusTitles[attStatus] || "📅 Attendance Marked", message: statusMessages[attStatus] || `${studentName} has been marked ${attStatus} for ${date}.`, type: "ATTENDANCE", reference_id: newAttendance.id, fcm_token: record.fcm_token || null, created_by: teacher_id });
        await sendNotif({ receiver_id: teacher_id, receiver_type: "STAFF", title: "✅ Attendance Marked", message: `${studentName} marked as ${attStatus} for ${date}.`, type: "ATTENDANCE", reference_id: newAttendance.id, created_by: teacher_id });
        const parentIds = new Set();
        const junctionLinks = await req.tenantModels.ParentStudent.findAll({ where: { studentId }, attributes: ["parentId"] });
        junctionLinks.forEach(l => parentIds.add(l.parentId));
        const studentRec = await req.tenantModels.Student.findByPk(studentId, { attributes: ["parentId"] });
        if (studentRec?.parentId) parentIds.add(studentRec.parentId);
        for (const pid of parentIds) {
          await sendNotif({ receiver_id: pid, receiver_type: "PARENT", title: statusTitles[attStatus] || "📅 Attendance Marked", message: `${studentName} marked as ${attStatus} for ${date}.`, type: "ATTENDANCE", reference_id: newAttendance.id, created_by: teacher_id });
        }
      } catch (err) {
        errors.push({ data: record, error: err.message });
      }
    }

    const presentCount = attendance.filter(r => r.status === "present").length;
    const absentCount = attendance.filter(r => r.status === "absent").length;

    return res.status(201).json({
      status: true,
      class_id,
      section_id,
      date,
      total: attendance.length,
      present: presentCount,
      absent: absentCount,
      data: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Mark Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// exports.getAttendance = async (req, res) => {
//   try {
//     const { studentId, class_id, section_id, date, teacher_id, academicYearId } = req.query;

//     const { Attendance } = req.tenantModels;

//     const where = {};
//     if (studentId) where.studentId = studentId;
//     if (class_id) where.class_id = class_id;
//     if (section_id) where.section_id = section_id;
//     if (date) where.date = date;
//     if (teacher_id) where.teacher_id = teacher_id;
//     if (academicYearId) where.academicYearId = academicYearId;

//     const attendance = await Attendance.findAll({
//       where,
//       order: [["date", "DESC"]],
//     });

//     return res.status(200).json({
//       status: true,
//       count: attendance.length,
//       data: attendance,
//     });
//   } catch (err) {
//     console.error("Get Attendance Error:", err);
//     return res.status(500).json({ status: false, message: "Internal Server Error" });
//   }
// };
exports.getAttendance = async (req, res) => {
  try {
    const {
      studentId,
      class_id,
      section_id,
      date,
      teacher_id,
      academicYearId,
    } = req.query;

    const {
      Attendance,
      Student,
      Class,
      Section,
      Staff,
      AcademicYear,
    } = req.tenantModels;

    const where = {};

    if (studentId) where.studentId = studentId;
    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (date) where.date = date;
    if (teacher_id) where.teacher_id = teacher_id;
    const ayId = academicYearId || req.context.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }

    const attendance = await Attendance.findAll({
      where,
      include: [
        {
          model: Student,
          as: "student",
          attributes: [
            "id",
            "first_name",
            "last_name",
            "roll_number",
            "admission_number",
          ],
          required: false,
        },
        {
          model: Class,
          as: "class",
          attributes: ["id", "class_name"],
          required: false,
        },
        {
          model: Section,
          as: "section",
          attributes: ["id", "sectionName"],
          required: false,
        },
        {
          model: Staff,
          as: "teacher",
          attributes: ["id", "name"],
          required: false,
        },
        {
          model: AcademicYear,
          as: "academicYear",
          attributes: ["id", "yearName"],
          required: false,
        },
      ],
      order: [["date", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: attendance.length,
      data: attendance,
    });
  } catch (err) {
    console.error("Get Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};
exports.getStudentAttendanceById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Attendance ID is required" });
    }

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid Attendance ID format" });
    }

    const { Attendance } = req.tenantModels;

    const attendance = await Attendance.findByPk(id);

    if (!attendance) {
      return res.status(404).json({ status: false, message: "Attendance not found" });
    }

    return res.status(200).json({ status: true, data: attendance });
  } catch (err) {
    console.error("Get Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Attendance ID is required" });
    }

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid Attendance ID format" });
    }

    const { Attendance } = req.tenantModels;

    const attendance = await Attendance.findByPk(id);

    if (!attendance) {
      return res.status(404).json({ status: false, message: "Attendance not found" });
    }

    await attendance.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Attendance updated successfully",
      data: attendance,
    });
  } catch (err) {
    console.error("Update Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.markBulkAttendance = async (req, res) => {
  try {
    const { attendance_records } = req.body;

    if (!attendance_records || !Array.isArray(attendance_records) || attendance_records.length === 0) {
      return res.status(400).json({
        status: false,
        message: "attendance_records array is required",
      });
    }

    const { Attendance, Student, Holiday } = req.tenantModels;

    const created = [];
    const errors = [];

    for (const record of attendance_records) {
      try {
        const { studentId, class_id, section_id, teacher_id, academicYearId, date, status } = record;

        if (!studentId || !class_id || !section_id || !teacher_id || !academicYearId || !date) {
          errors.push({ data: record, error: "Missing required fields" });
          continue;
        }

    const holidayCheck = await isHolidayOrSunday(Holiday, date);
        if (holidayCheck.blocked) {
          errors.push({ data: record, error: `Cannot mark attendance on ${holidayCheck.reason}. Date: ${date}` });
          continue;
        }

        const existing = await Attendance.findOne({ where: { studentId, date } });

        if (existing) {
          errors.push({ data: record, error: "Attendance already marked" });
          continue;
        }

        const newAttendance = await Attendance.create({
          studentId,
          class_id,
          section_id,
          teacher_id,
          academicYearId,
          date,
          status: status || "present",
        });

        created.push(newAttendance);

        const attStatus = (status || "present").toLowerCase();
        const student = await Student.findByPk(studentId, { attributes: ["id", "first_name", "last_name"] });
        const studentName = student ? `${student.first_name} ${student.last_name}`.trim() : "Student";

        const statusMessages = {
          present: `${studentName} has been marked Present for ${date}.`,
          absent: `${studentName} has been marked Absent for ${date}.`,
          late: `${studentName} arrived late for ${date}.`,
          "half-day": `${studentName} has been marked Half-Day for ${date}.`,
        };

        const statusTitles = {
          present: "✅ Attendance Marked",
          absent: "⚠️ Absence Recorded",
          late: "🕐 Late Attendance",
          "half-day": "🕑 Half-Day Attendance",
        };

        const sendNotif = async (opts) => {
          try {
            await sendNotification(req.tenantModels, opts);
          } catch (e) {
            console.error("Attendance notification failed (non-blocking):", e.message);
          }
        };
        await sendNotif({ receiver_id: studentId, receiver_type: "STUDENT", title: statusTitles[attStatus] || "📅 Attendance Marked", message: statusMessages[attStatus] || `${studentName} has been marked ${attStatus} for ${date}.`, type: "ATTENDANCE", reference_id: newAttendance.id, fcm_token: record.fcm_token || null, created_by: teacher_id });
        await sendNotif({ receiver_id: teacher_id, receiver_type: "STAFF", title: "✅ Attendance Marked", message: `${studentName} marked as ${attStatus} for ${date}.`, type: "ATTENDANCE", reference_id: newAttendance.id, created_by: teacher_id });
        const parentIds = new Set();
        const junctionLinks = await req.tenantModels.ParentStudent.findAll({ where: { studentId }, attributes: ["parentId"] });
        junctionLinks.forEach(l => parentIds.add(l.parentId));
        const studentRec = await req.tenantModels.Student.findByPk(studentId, { attributes: ["parentId"] });
        if (studentRec?.parentId) parentIds.add(studentRec.parentId);
        for (const pid of parentIds) {
          await sendNotif({ receiver_id: pid, receiver_type: "PARENT", title: statusTitles[attStatus] || "📅 Attendance Marked", message: `${studentName} marked as ${attStatus} for ${date}.`, type: "ATTENDANCE", reference_id: newAttendance.id, created_by: teacher_id });
        }
      } catch (err) {
        errors.push({ data: record, error: err.message });
      }
    }

    return res.status(201).json({
      status: true,
      message: `Successfully marked ${created.length} attendance records`,
      data: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Mark Bulk Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getMonthlyAttendanceByStudentId = async (req, res) => {
  try {
    const { studentId, month, year } = req.query;

    if (!studentId) {
      return res.status(400).json({ status: false, message: "studentId is required" });
    }

    if (!month || !year) {
      return res.status(400).json({ status: false, message: "month and year are required" });
    }

    const { Attendance } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.context.academicYearId;

    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(year, Number(month), 0).toISOString().split("T")[0];

    const where = {
      studentId,
      date: { [Op.between]: [startDate, endDate] },
    };
    if (academicYearId) where.academicYearId = academicYearId;

    const records = await Attendance.findAll({ where, order: [["date", "ASC"]] });

    const presentDates = [];
    const absentDates = [];
    records.forEach(r => {
      if (r.status === "present") presentDates.push(r.date);
      else if (r.status === "absent") absentDates.push(r.date);
    });

    const summary = {
      total: records.length,
      present: presentDates.length,
      absent: absentDates.length,
      present_dates: presentDates,
      absent_dates: absentDates,
    };

    return res.status(200).json({
      status: true,
      studentId,
      month: Number(month),
      year: Number(year),
      summary,
      records,
    });
  } catch (err) {
    console.error("Get Monthly Attendance By Student Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getWeeklyAttendanceByStudentId = async (req, res) => {
  try {
    const { studentId, start_date, end_date } = req.query;

    if (!studentId) {
      return res.status(400).json({ status: false, message: "studentId is required" });
    }

    if (!start_date || !end_date) {
      return res.status(400).json({ status: false, message: "start_date and end_date are required" });
    }

    const { Attendance } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.context.academicYearId;

    const where = {
      studentId,
      date: { [Op.between]: [start_date, end_date] },
    };
    if (academicYearId) where.academicYearId = academicYearId;

    const records = await Attendance.findAll({ where, order: [["date", "ASC"]] });

    const summary = { present: 0, absent: 0, total: records.length };
    records.forEach(r => { if (r.status === "present") summary.present++; else if (r.status === "absent") summary.absent++; });

    return res.status(200).json({
      status: true,
      studentId,
      start_date,
      end_date,
      summary,
      records,
    });
  } catch (err) {
    console.error("Get Weekly Attendance By Student Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// exports.getYearlyAttendance = async (req, res) => {
//   try {
//     const { studentId, year } = req.query;

//     if (!studentId) {
//       return res.status(400).json({ status: false, message: "studentId is required" });
//     }

//     if (!year) {
//       return res.status(400).json({ status: false, message: "year is required" });
//     }

//     const { Attendance } = req.tenantModels;

//     const startDate = `${year}-01-01`;
//     const endDate = `${year}-12-31`;

//     const where = {
//       studentId,
//       date: { [Op.between]: [startDate, endDate] },
//     };

//     const records = await Attendance.findAll({ where, order: [["date", "ASC"]] });

//     const summary = { present: 0, absent: 0, total: records.length };
//     records.forEach(r => { if (r.status === "present") summary.present++; else if (r.status === "absent") summary.absent++; });

//     return res.status(200).json({
//       status: true,
//       studentId,
//       year: Number(year),
//       summary,
//       records,
//     });
//   } catch (err) {
//     console.error("Get Yearly Attendance Error:", err);
//     return res.status(500).json({ status: false, message: "Internal Server Error" });
//   }
// };


exports.getYearlyAttendance = async (req, res) => {
  try {
    const { studentId, academicYearId } = req.query;

    if (!studentId) {
      return res.status(400).json({
        status: false,
        message: "studentId is required",
      });
    }

    if (!academicYearId) {
      return res.status(400).json({
        status: false,
        message: "academicYearId is required",
      });
    }

    if (!uuidRegex.test(academicYearId)) {
      return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
    }

    const { Attendance } = req.tenantModels;

    const records = await Attendance.findAll({
      where: {
        studentId,
        academicYearId,
      },
      order: [["date", "ASC"]],
    });

    const summary = {
      present: 0,
      absent: 0,
      total: records.length,
    };

    records.forEach((record) => {
      if (record.status?.toLowerCase() === "present") {
        summary.present++;
      } else if (record.status?.toLowerCase() === "absent") {
        summary.absent++;
      }
    });

    return res.status(200).json({
      status: true,
      studentId,
      academicYearId,
      summary,
      records,
    });
  } catch (err) {
    console.error("Get Attendance By Academic Year Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
exports.getAllClassesTodayAttendance = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];

    const { Attendance, Class, Section, Staff } = req.tenantModels;

    const sections = await Section.findAll({
      include: [
        {
          model: Class,
          as: "class",
          attributes: ["id", "class_name"],
        },
        {
          model: Staff,
          as: "classTeacher",
          attributes: ["id", "name"],
        },
      ],
    });

    const attendanceRecords = await Attendance.findAll({
      where: { date: today },
    });

    const attendanceMap = {};
    attendanceRecords.forEach((r) => {
      const key = `${r.class_id}_${r.section_id}`;
      if (!attendanceMap[key]) {
        attendanceMap[key] = { total: 0, present: 0, absent: 0 };
      }
      attendanceMap[key].total += 1;
      if (r.status === "present") attendanceMap[key].present += 1;
      if (r.status === "absent") attendanceMap[key].absent += 1;
    });

    const data = sections.map((section) => {
      const key = `${section.classId}_${section.id}`;
      const att = attendanceMap[key];

      return {
        class: section.class
          ? { id: section.class.id, name: section.class.class_name }
          : null,
        section: {
          id: section.id,
          name: section.sectionName,
        },
        teacher: section.classTeacher
          ? { id: section.classTeacher.id, name: section.classTeacher.name }
          : null,
        attendance_status: att ? "marked" : "not_marked",
        total_students: att?.total || 0,
        present_students: att?.present || 0,
        absent_students: att?.absent || 0,
      };
    });

    return res.status(200).json({
      status: true,
      date: today,
      total_classes: data.length,
      data,
    });
  } catch (err) {
    console.error("Get All Classes Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getClassAttendanceStatus = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];

    const { Attendance, Class, Section } = req.tenantModels;

    const sections = await Section.findAll({
      include: [
        {
          model: Class,
          as: "class",
          attributes: ["id", "class_name"],
        },
      ],
    });

    const totalClasses = sections.length;

    const markedToday = await Attendance.count({
      where: { date: today },
      distinct: true,
      col: "section_id",
    });

    const pending = totalClasses - markedToday;

    return res.status(200).json({
      status: true,
      date: today,
      total_classes: totalClasses,
      marked_today: markedToday,
      pending: pending < 0 ? 0 : pending,
    });
  } catch (err) {
    console.error("Get Class Attendance Status Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getClassTodayAttendance = async (req, res) => {
  try {
    const { class_id, section_id } = req.query;
    const today = new Date().toISOString().split("T")[0];

    if (!class_id) {
      return res.status(400).json({
        status: false,
        message: "class_id is required",
      });
    }

    const { Attendance, Student, Class, Section } = req.tenantModels;

    const where = {
      date: today,
      class_id,
    };

    if (section_id) {
      where.section_id = section_id;
    }

    const total = await Attendance.count({ where });

    const present = await Attendance.count({
      where: { ...where, status: "present" },
    });

    const absent = await Attendance.count({
      where: { ...where, status: "absent" },
    });

    const classData = await Class.findByPk(class_id, {
      attributes: ["id", "class_name"],
    });

    const sectionData = section_id
      ? await Section.findByPk(section_id, {
          attributes: ["id", "sectionName"],
        })
      : null;

    const studentWhere = { class_id, status: "active" };
    if (section_id) studentWhere.sectionId = section_id;

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "first_name", "last_name", "roll_number"],
      order: [["roll_number", "ASC"]],
    });

    const attendanceRecords = await Attendance.findAll({
      where: { date: today, class_id, ...(section_id && { section_id }) },
      attributes: ["studentId", "status"],
    });

    const attendanceMap = {};
    attendanceRecords.forEach((a) => {
      attendanceMap[a.studentId] = a.status;
    });

    const studentList = students.map((s) => ({
      id: s.id,
      student_name: `${s.first_name} ${s.last_name}`.trim(),
      roll_no: s.roll_number,
      attendance_status: attendanceMap[s.id] || null,
    }));

    return res.status(200).json({
      status: true,
      date: today,
      attendance_status: total > 0 ? "marked" : "not_marked",

      class: classData
        ? {
            id: classData.id,
            name: classData.class_name,
          }
        : null,

      section: sectionData
        ? {
            id: sectionData.id,
            name: sectionData.sectionName,
          }
        : null,

      total_students: students.length,
      present_students: present,
      absent_students: absent,
      students: studentList,
    });
  } catch (err) {
    console.error("Get Class Today Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};
exports.getSchoolTodayAttendance = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];

    const { Attendance } = req.tenantModels;

    const where = { date: today };

    const total = await Attendance.count({ where });
    const present = await Attendance.count({ where: { ...where, status: "present" } });
    const absent = await Attendance.count({ where: { ...where, status: "absent" } });

    return res.status(200).json({
      status: true,
      date: today,
      total,
      present,
      absent,
    });
  } catch (err) {
    console.error("Get School Today Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getClassRoster = async (req, res) => {
  try {
    const { class_id, section_id, date } = req.method === "POST" ? req.body : req.query;

    if (!class_id) {
      return res.status(400).json({ status: false, message: "class_id is required" });
    }

    const { Student, Attendance } = req.tenantModels;

    const where = { class_id, status: "active" };
    if (section_id) where.sectionId = section_id;

    const students = await Student.findAll({
      where,
      attributes: ["id", "first_name", "last_name", "roll_number", "sectionId"],
      order: [["roll_number", "ASC"]],
    });

    let data = students;
    if (date) {
      const attendanceRecords = await Attendance.findAll({
        where: { date, class_id, section_id: section_id || null },
        attributes: ["studentId", "status"],
      });
      const attendanceMap = {};
      attendanceRecords.forEach(a => { attendanceMap[a.studentId] = a.status; });
      data = students.map(s => ({
        ...s.toJSON(),
        attendance_status: attendanceMap[s.id] || null,
      }));
    }

    return res.status(200).json({
      status: true,
      class_id,
      section_id: section_id || null,
      date: date || null,
      count: students.length,
      data,
    });
  } catch (err) {
    console.error("Get Class Roster Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getStudentAttendancePercentage = async (req, res) => {
  try {
    const { studentId, class_id, section_id, start_date, end_date } = req.query;
    const academicYearId = req.query.academicYearId || req.context.academicYearId;

    const { Attendance } = req.tenantModels;

    const where = {};
    if (studentId) where.studentId = studentId;
    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (academicYearId) where.academicYearId = academicYearId;
    if (start_date && end_date) {
      where.date = { [Op.between]: [start_date, end_date] };
    }

    const records = await Attendance.findAll({ where, attributes: ["studentId", "status", "date"] });

    if (!records.length) {
      return res.status(200).json({
        status: true,
        studentId: studentId || null,
        class_id: class_id || null,
        total: 0,
        present: 0,
        absent: 0,
        percentage: 0,
      });
    }

    const present = records.filter(r => r.status === "present").length;
    const absent = records.filter(r => r.status === "absent").length;
    const total = records.length;
    const percentage = ((present / total) * 100).toFixed(2);

    return res.status(200).json({
      status: true,
      studentId: studentId || null,
      class_id: class_id || null,
      total,
      present,
      absent,
      percentage: Number(percentage),
    });
  } catch (err) {
    console.error("Get Attendance Percentage Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTeacherClassAttendance = async (req, res) => {
  try {
    let { teacherId, start_date, end_date } = req.query;
    if (teacherId) teacherId = teacherId.trim();

    if (!teacherId) {
      return res.status(400).json({ status: false, message: "teacherId is required" });
    }

    const { Attendance } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.context.academicYearId;

    const where = { teacher_id: teacherId };
    if (academicYearId) where.academicYearId = academicYearId;
    if (start_date && end_date) {
      where.date = { [Op.between]: [start_date, end_date] };
    }

    const attendance = await Attendance.findAll({
      where,
      order: [["date", "DESC"]],
    });

    const total = attendance.length;
    const present = attendance.filter(r => r.status === "present").length;
    const absent = attendance.filter(r => r.status === "absent").length;
    const percentage = total > 0 ? Number(((present / total) * 100).toFixed(2)) : 0;

    return res.status(200).json({
      status: true,
      teacherId,
      summary: { total, present, absent, percentage },
      data: attendance,
    });
  } catch (err) {
    console.error("Get Teacher Class Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Attendance ID is required" });
    }

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid Attendance ID format" });
    }

    const { Attendance } = req.tenantModels;

    const attendance = await Attendance.findByPk(id);

    if (!attendance) {
      return res.status(404).json({ status: false, message: "Attendance not found" });
    }

    await attendance.destroy();

    return res.status(200).json({ status: true, message: "Attendance deleted successfully" });
  } catch (err) {
    console.error("Delete Attendance Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getStudentsByClassAndSection = async (req, res) => {
  try {
    const { class_id, section_id } = req.query;

    if (!class_id || !section_id) {
      return res.status(400).json({
        status: false,
        message: "class_id and section_id are required",
      });
    }

    const { Student, Class, Section } = req.tenantModels;

    const students = await Student.findAll({
      where: {
        class_id,
        sectionId: section_id,
      },
      attributes: [
        "id",
        "first_name",
        "last_name",
        "roll_number",
        "admission_number",
        "class_id",
        "sectionId",
      ],
      include: [
        {
          model: Class,
          as: "classDetail",
          attributes: ["id", "class_name"],
          required: false,
        },
        {
          model: Section,
          as: "sectionDetail",
          attributes: ["id", "sectionName"],
          required: false,
        },
      ],
    });

    const result = students.map((student) => ({
      id: student.id,
      first_name: student.first_name,
      last_name: student.last_name,
      roll_number: student.roll_number,
      admission_number: student.admission_number,

      class_id: student.class_id,
      class_name: student.classDetail?.class_name || null,

      section_id: student.sectionId,
      section_name: student.sectionDetail?.sectionName || null,
    }));

    return res.status(200).json({
      status: true,
      count: result.length,
      class_id,
      section_id,
      data: result,
    });
  } catch (error) {
    console.error("Get Students By Class And Section Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

exports.getStudentTodayAttendanceByStudentId = async (req, res) => {
  try {
    const { studentId } = req.query;

    if (!studentId) {
      return res.status(400).json({ status: false, message: "studentId is required" });
    }

    const today = new Date().toISOString().split("T")[0];
    const { Attendance } = req.tenantModels;

    const records = await Attendance.findAll({
      where: {
        studentId,
        date: today,
      },
      order: [["createdAt", "DESC"]],
    });

    const summary = { present: 0, absent: 0, total: records.length };
    records.forEach((r) => {
      if (r.status === "present") summary.present++;
      else if (r.status === "absent") summary.absent++;
    });

    return res.status(200).json({
      status: true,
      studentId,
      date: today,
      summary,
      records,
    });
  } catch (err) {
    console.error("Get Student Today Attendance By Student Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getStudentsAbsentMoreThan5Days = async (req, res) => {
  try {
    const { Attendance, Student, Class, Section } = req.tenantModels;

    const absentStudents = await Attendance.findAll({
      attributes: [
        "studentId",
        [Sequelize.fn("COUNT", Sequelize.col("Attendance.id")), "absentDays"],
        [Sequelize.fn("MAX", Sequelize.col("Attendance.date")), "lastAbsentDate"],
      ],
      where: { status: "absent" },
      group: ["studentId"],
      having: Sequelize.where(Sequelize.fn("COUNT", Sequelize.col("Attendance.id")), Op.gt, 5),
      raw: true,
    });

    if (!absentStudents.length) {
      return res.status(200).json({ status: true, count: 0, data: [] });
    }

    const studentIds = absentStudents.map((a) => a.studentId);

    const students = await Student.findAll({
      where: { id: studentIds },
      include: [
        { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
        { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
      ],
    });

    const studentMap = {};
    students.forEach((s) => { studentMap[s.id] = s; });

    const data = absentStudents.map((record) => {
      const student = studentMap[record.studentId];
      return {
        studentId: record.studentId,
        studentName: student ? `${student.first_name} ${student.last_name}`.trim() : null,
        class: student?.classDetail?.class_name || null,
        section: student?.sectionDetail?.sectionName || null,
        absentDays: Number(record.absentDays),
        lastAbsentDate: record.lastAbsentDate,
        parentNumber: null,
        action: { call: true, view: true },
      };
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Students Absent More Than 5 Days Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getTeacherTodayAttendanceSummary = async (req, res) => {
  try {
    const { teacher_id, from_date, to_date } = req.query;

    if (!teacher_id) {
      return res.status(400).json({ status: false, message: "teacher_id is required" });
    }

    const today = new Date().toISOString().split("T")[0];
    const fromDate = from_date || `${today.slice(0, 7)}-01`;
    const toDate = to_date || today;

    const from = new Date(fromDate);
    const to = new Date(toDate);
    const totalDays = Math.floor((to - from) / (1000 * 60 * 60 * 24)) + 1;

    const { Attendance, Student, Class, Section, Staff } = req.tenantModels;

    const [teacher, records] = await Promise.all([
      Staff.findOne({
        where: { id: teacher_id.trim() },
        attributes: ["id", "name"],
        raw: true,
      }),
      Attendance.findAll({
        where: {
          teacher_id: teacher_id.trim(),
          date: { [Op.between]: [fromDate, toDate] },
        },
        order: [["date", "DESC"]],
        raw: true,
      }),
    ]);

    const teacherName = teacher?.name || null;

    if (!records.length) {
      return res.status(200).json({
        status: true,
        teacher_id,
        from_date: fromDate,
        to_date: toDate,
        total_days: totalDays,
        data: [],
      });
    }

    const classIds = [...new Set(records.map((r) => r.class_id).filter(Boolean))];
    const sectionIds = [...new Set(records.map((r) => r.section_id).filter(Boolean))];
    const studentIds = [...new Set(records.map((r) => r.studentId).filter(Boolean))];

    const [classes, sections, students] = await Promise.all([
      Class.findAll({ where: { id: classIds }, raw: true }),
      Section.findAll({ where: { id: sectionIds }, raw: true }),
      Student.findAll({ where: { id: studentIds }, attributes: ["id", "first_name", "last_name", "roll_number"], raw: true }),
    ]);

    const classMap = Object.fromEntries(classes.map((c) => [c.id, c]));
    const sectionMap = Object.fromEntries(sections.map((s) => [s.id, s]));
    const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));

    const dateMap = {};

    for (const r of records) {
      const d = r.date;

      if (!dateMap[d]) {
        dateMap[d] = {};
      }

      const secKey = `${r.class_id}_${r.section_id}`;
      const cls = classMap[r.class_id];
      const sec = sectionMap[r.section_id];
      const stu = studentMap[r.studentId];

      if (!dateMap[d][secKey]) {
        dateMap[d][secKey] = {
          class_id: r.class_id,
          class_name: cls?.class_name || null,
          section_id: r.section_id,
          section_name: sec?.sectionName || null,
          teacher_id: r.teacher_id,
          teacher_name: teacherName,
          total_strength: 0,
          ontime_count: 0,
          late_count: 0,
          absent_count: 0,
          halfday_count: 0,
          marked_time: null,
          students: [],
          absent_students: [],
          earliestCreatedAt: null,
        };
      }

      const section = dateMap[d][secKey];
      section.total_strength++;

      if (r.createdAt && (!section.earliestCreatedAt || new Date(r.createdAt) < new Date(section.earliestCreatedAt))) {
        section.earliestCreatedAt = r.createdAt;
        section.marked_time = new Date(r.createdAt).toTimeString().slice(0, 8);
      }

      const attStatus = ["ontime", "late", "present", "absent", "half-day"].includes(r.status) ? r.status : "present";

      const studentEntry = {
        student_id: r.studentId,
        student_name: stu ? `${stu.first_name} ${stu.last_name}`.trim() : null,
        roll_number: stu?.roll_number || null,
        marked_time: section.marked_time,
        ...(attStatus && attStatus !== "present" && { status: attStatus }),
      };

      section.students.push(studentEntry);

      if (r.status === "ontime" || r.status === "late" || r.status === "present") {
        section.ontime_count++;
      } else if (r.status === "absent") {
        section.absent_count++;
        section.absent_students.push({ ...studentEntry });
      } else if (r.status === "half-day") {
        section.halfday_count++;
      }
    }

    const data = Object.entries(dateMap)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, sections]) => ({
        attendance_date: date,
        total_sections: Object.keys(sections).length,
        sections: Object.values(sections).map(({ earliestCreatedAt, ontime_count, late_count, absent_count, halfday_count, ...rest }) => ({
          ...rest,
          summary: {
            total_strength: rest.total_strength,
            present_count: ontime_count,
            absent_count: absent_count,
            halfday_count: halfday_count,
          },
        })),
      }));

    return res.status(200).json({
      status: true,
      teacher_id,
      from_date: fromDate,
      to_date: toDate,
      total_days: totalDays,
      data,
    });
  } catch (err) {
    console.error("Get Teacher Today Attendance Summary Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};



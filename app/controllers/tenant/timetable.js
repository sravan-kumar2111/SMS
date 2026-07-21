const { Op, Sequelize } = require("sequelize");
const PDFDocument = require("pdfkit");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getWorkingDays = async (tenantModels, academicYearId, schoolWorkingDayId) => {
  if (schoolWorkingDayId) {
    const record = await tenantModels.SchoolWorkingDay.findByPk(schoolWorkingDayId);
    return record ? record.selected_days.map(d => d.toLowerCase()) : null;
  }
  if (!academicYearId) return null;
  const record = await tenantModels.SchoolWorkingDay.findOne({ where: { academicYearId } });
  return record ? record.selected_days.map(d => d.toLowerCase()) : null;
};

function parseTimeToMinutes(t) {
  if (!t || typeof t !== "string") return null;
  t = t.trim();
  const isPM = /PM$/i.test(t);
  const isAM = /AM$/i.test(t);
  t = t.replace(/\s*(AM|PM)\s*$/i, "").trim();
  const parts = t.split(":");
  if (parts.length !== 2) return null;
  let [h, m] = parts.map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  if (isPM && h !== 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
}

function isTimeOverlap(start1, end1, start2, end2) {
  return start1 < end2 && end1 > start2;
}

exports.addTimetable = async (req, res) => {
  try {
    const {
      class_id,
      section_id,
      subject_id,
      teacher_id,
      period_no,
      time_sloat,
      day_of_week,
      room_no,
      academicYearId,
      schoolWorkingDayId,
      break_start,
      break_end,
      lunch_start,
      lunch_end,
    } = req.body;

    if (!day_of_week) {
      return res.status(400).json({ status: false, message: "day_of_week is required" });
    }
    req.body.day_of_week = day_of_week.toLowerCase();
    if (!class_id) {
      return res.status(400).json({ status: false, message: "class_id is required" });
    }
    if (!section_id) {
      return res.status(400).json({ status: false, message: "section_id is required" });
    }
    if (!teacher_id) {
      return res.status(400).json({ status: false, message: "teacher_id is required" });
    }

    const { Timetable } = req.tenantModels;

    const workingDays = await getWorkingDays(req.tenantModels, academicYearId, schoolWorkingDayId);
    if (workingDays && !workingDays.includes(req.body.day_of_week)) {
      return res.status(400).json({ status: false, message: `${req.body.day_of_week} is not a working day for this academic year` });
    }

    // Break / lunch overlap validation
    if (time_sloat) {
      const parts = time_sloat.split("-");
      if (parts.length === 2) {
        const periodStart = parseTimeToMinutes(parts[0].trim());
        const periodEnd = parseTimeToMinutes(parts[1].trim());
        if (periodStart !== null && periodEnd !== null) {
          if (break_start && break_end) {
            const breakStart = parseTimeToMinutes(break_start);
            const breakEnd = parseTimeToMinutes(break_end);
            if (breakStart !== null && breakEnd !== null && isTimeOverlap(periodStart, periodEnd, breakStart, breakEnd)) {
              return res.status(400).json({ status: false, message: "This period overlaps with the break time." });
            }
          }
          if (lunch_start && lunch_end) {
            const lunchStart = parseTimeToMinutes(lunch_start);
            const lunchEnd = parseTimeToMinutes(lunch_end);
            if (lunchStart !== null && lunchEnd !== null && isTimeOverlap(periodStart, periodEnd, lunchStart, lunchEnd)) {
              return res.status(400).json({ status: false, message: "This period overlaps with the lunch time." });
            }
          }
        }
      }
    }

    const conflicting = await Timetable.findOne({
      where: {
        class_id,
        section_id,
        day_of_week: req.body.day_of_week,
        period_no,
        subject_id: subject_id || null,
      },
    });

    if (conflicting) {
      return res.status(400).json({
        status: false,
        message: "This subject is already assigned to this period for this class and section on this day",
      });
    }

    // Check if the teacher is already assigned to another class/section at the same time
    if (time_sloat && teacher_id) {
      const { Class: ClassModel, Section: SectionModel } = req.tenantModels;
      const teacherEntries = await Timetable.findAll({
        where: {
          teacher_id,
          day_of_week: req.body.day_of_week,
        },
        raw: true,
      });

      const newStart = parseTimeToMinutes(time_sloat.split("-")[0]?.trim());
      const newEnd = parseTimeToMinutes(time_sloat.split("-")[1]?.trim());

      if (newStart !== null && newEnd !== null) {
        for (const entry of teacherEntries) {
          if (!entry.time_sloat) continue;
          const entryParts = entry.time_sloat.split("-");
          if (entryParts.length !== 2) continue;
          const entryStart = parseTimeToMinutes(entryParts[0].trim());
          const entryEnd = parseTimeToMinutes(entryParts[1].trim());
          if (entryStart === null || entryEnd === null) continue;

          if (isTimeOverlap(newStart, newEnd, entryStart, entryEnd)) {
            const classNames = await ClassModel.findAll({ attributes: ["id", "class_name"], raw: true });
            const sectionNames = await SectionModel.findAll({ attributes: ["id", "sectionName"], raw: true });
            const classMap = Object.fromEntries(classNames.map(c => [c.id, c.class_name]));
            const sectionMap = Object.fromEntries(sectionNames.map(s => [s.id, s.sectionName]));
            const className = classMap[entry.class_id] || entry.class_id;
            const sectionName = sectionMap[entry.section_id] || entry.section_id;
            return res.status(400).json({
              status: false,
              message: `This teacher is already assigned to class ${className} section ${sectionName} during ${entry.time_sloat} on ${req.body.day_of_week}`,
            });
          }
        }
      }
    }

    const newTimetable = await Timetable.create({
      class_id,
      section_id,
      subject_id,
      teacher_id,
      period_no,
      time_sloat,
      day_of_week: req.body.day_of_week,
      room_no,
      academicYearId,
      schoolWorkingDayId,
      break_start,
      break_end,
      lunch_start,
      lunch_end,
    });

    return res.status(201).json({
      status: true,
      message: "Timetable entry added successfully",
      data: newTimetable,
    });
  } catch (err) {
    console.error("Add Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// exports.getTimetables = async (req, res) => {
//   try {
//     const { class_id, section_id, subject_id, teacher_id, day_of_week, academicYearId } = req.query;

//     const { Timetable } = req.tenantModels;

//     const where = {};
//     if (class_id) where.class_id = class_id;
//     if (section_id) where.section_id = section_id;
//     if (subject_id) where.subject_id = subject_id;
//     if (teacher_id) where.teacher_id = teacher_id;
//     if (day_of_week) where.day_of_week = day_of_week;
//     if (academicYearId) where.academicYearId = academicYearId;

//     const timetables = await Timetable.findAll({
//       where,
//       include: [
//         { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
//         { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
//         { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
//         { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
//       ],
//       order: [["day_of_week", "ASC"], ["period_no", "ASC"]],
//     });

//     const data = timetables.map((t) => ({
//       id: t.id,
//       period_no: t.period_no,
//       day_of_week: t.day_of_week,
//       room_no: t.room_no,
//       class: t.class
//         ? { id: t.class.id, class_name: t.class.class_name }
//         : null,
//       section: t.section
//         ? { id: t.section.id, sectionName: t.section.sectionName }
//         : null,
//       subject: t.subject
//         ? { id: t.subject.id, subject_name: t.subject.subject_name }
//         : null,
//       teacher: t.teacher
//         ? { id: t.teacher.id, name: t.teacher.name }
//         : null,
//     }));

//     return res.status(200).json({
//       status: true,
//       count: data.length,
//       data,
//     });
//   } catch (err) {
//     console.error("Get Timetables Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };
exports.getTimetables = async (req, res) => {
  try {
    const {
      class_id,
      section_id,
      subject_id,
      teacher_id,
      day_of_week,
      academicYearId,
    } = req.query;

    const { Timetable, Class, Section, Subject, Staff } = req.tenantModels;

    const where = {};

    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (subject_id) where.subject_id = subject_id;
    if (teacher_id) where.teacher_id = teacher_id;
    if (day_of_week) where.day_of_week = day_of_week.toLowerCase();

    const queryAcademicYearId = academicYearId || req.context.academicYearId;
    const querySchoolWorkingDayId = req.query.schoolWorkingDayId;
    if (queryAcademicYearId) {
      where.academicYearId = queryAcademicYearId;
    }
    if (querySchoolWorkingDayId) {
      where.schoolWorkingDayId = querySchoolWorkingDayId;
    }
    const workingDays = await getWorkingDays(req.tenantModels, queryAcademicYearId, querySchoolWorkingDayId);
    if (workingDays) {
      where.day_of_week = where.day_of_week
        ? { [Op.and]: [{ [Op.eq]: where.day_of_week }, { [Op.in]: workingDays }] }
        : { [Op.in]: workingDays };
    }

    const timetables = await Timetable.findAll({
      where,
      include: [
        {
          model: Class,
          as: "class",
          attributes: ["id", "class_name"],
        },
        {
          model: Section,
          as: "section",
          attributes: ["id", "sectionName"],
        },
        {
          model: Subject,
          as: "subject",
          attributes: ["id", "subject_name"],
        },
        {
          model: Staff,
          as: "teacher",
          attributes: ["id", "name"],
        },
      ],
      order: [
        ["day_of_week", "ASC"],
        ["period_no", "ASC"],
      ],
    });

    const data = timetables.map((t) => ({
      id: t.id,
      class_id: t.class_id,
      section_id: t.section_id,
      subject_id: t.subject_id,
      teacher_id: t.teacher_id,
      period_no: t.period_no,
      time_sloat: t.time_sloat,
      day_of_week: t.day_of_week,
      room_no: t.room_no,
      academicYearId: t.academicYearId,
      schoolWorkingDayId: t.schoolWorkingDayId,
      break_start: t.break_start,
      break_end: t.break_end,
      lunch_start: t.lunch_start,
      lunch_end: t.lunch_end,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,

      class: t.class
        ? {
            id: t.class.id,
            class_name: t.class.class_name,
          }
        : null,

      section: t.section
        ? {
            id: t.section.id,
            sectionName: t.section.sectionName,
          }
        : null,

      subject: t.subject
        ? {
            id: t.subject.id,
            subject_name: t.subject.subject_name,
          }
        : null,

      teacher: t.teacher
        ? {
            id: t.teacher.id,
            name: t.teacher.name,
          }
        : null,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Timetables Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};
exports.getTimetableById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Timetable } = req.tenantModels;

    const timetable = await Timetable.findByPk(id, {
      include: [
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
    });

    if (!timetable) {
      return res.status(404).json({
        status: false,
        message: "Timetable entry not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: {
        id: timetable.id,
        period_no: timetable.period_no,
        day_of_week: timetable.day_of_week,
        room_no: timetable.room_no,
        class: timetable.class
          ? { id: timetable.class.id, class_name: timetable.class.class_name }
          : null,
        section: timetable.section
          ? { id: timetable.section.id, sectionName: timetable.section.sectionName }
          : null,
        subject: timetable.subject
          ? { id: timetable.subject.id, subject_name: timetable.subject.subject_name }
          : null,
        teacher: timetable.teacher
          ? { id: timetable.teacher.id, name: timetable.teacher.name }
          : null,
      },
    });
  } catch (err) {
    console.error("Get Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateTimetable = async (req, res) => {
  try {
    const { id } = req.params;

    const { Timetable } = req.tenantModels;

    const timetable = await Timetable.findByPk(id);

    if (!timetable) {
      return res.status(404).json({
        status: false,
        message: "Timetable entry not found",
      });
    }

    if (req.body.day_of_week) {
      req.body.day_of_week = req.body.day_of_week.toLowerCase();
      const academicYearId = req.body.academicYearId || timetable.academicYearId;
      const schoolWorkingDayId = req.body.schoolWorkingDayId || timetable.schoolWorkingDayId;
      const workingDays = await getWorkingDays(req.tenantModels, academicYearId, schoolWorkingDayId);
      if (workingDays && !workingDays.includes(req.body.day_of_week)) {
        return res.status(400).json({ status: false, message: `${req.body.day_of_week} is not a working day for this academic year` });
      }
    }

    // Break / lunch overlap validation
    const timeSloat = req.body.time_sloat || timetable.time_sloat;
    const breakStart = req.body.break_start !== undefined ? req.body.break_start : timetable.break_start;
    const breakEnd = req.body.break_end !== undefined ? req.body.break_end : timetable.break_end;
    const lunchStart = req.body.lunch_start !== undefined ? req.body.lunch_start : timetable.lunch_start;
    const lunchEnd = req.body.lunch_end !== undefined ? req.body.lunch_end : timetable.lunch_end;
    if (timeSloat) {
      const parts = timeSloat.split("-");
      if (parts.length === 2) {
        const periodStart = parseTimeToMinutes(parts[0].trim());
        const periodEnd = parseTimeToMinutes(parts[1].trim());
        if (periodStart !== null && periodEnd !== null) {
          if (breakStart && breakEnd) {
            const bStart = parseTimeToMinutes(breakStart);
            const bEnd = parseTimeToMinutes(breakEnd);
            if (bStart !== null && bEnd !== null && isTimeOverlap(periodStart, periodEnd, bStart, bEnd)) {
              return res.status(400).json({ status: false, message: "This period overlaps with the break time." });
            }
          }
          if (lunchStart && lunchEnd) {
            const lStart = parseTimeToMinutes(lunchStart);
            const lEnd = parseTimeToMinutes(lunchEnd);
            if (lStart !== null && lEnd !== null && isTimeOverlap(periodStart, periodEnd, lStart, lEnd)) {
              return res.status(400).json({ status: false, message: "This period overlaps with the lunch time." });
            }
          }
        }
      }
    }

    const updatedClass = req.body.class_id || timetable.class_id;
    const updatedSection = req.body.section_id || timetable.section_id;
    const updatedDay = req.body.day_of_week || timetable.day_of_week;
    const updatedPeriod = req.body.period_no || timetable.period_no;

    const updatedSubject = req.body.subject_id !== undefined ? (req.body.subject_id || null) : timetable.subject_id;

    const conflicting = await Timetable.findOne({
      where: {
        id: { [Op.ne]: id },
        class_id: updatedClass,
        section_id: updatedSection,
        day_of_week: updatedDay,
        period_no: updatedPeriod,
        subject_id: updatedSubject,
      },
    });

    if (conflicting) {
      return res.status(400).json({
        status: false,
        message: "This subject is already assigned to this period for this class and section on this day",
      });
    }

    // Check if the teacher is already assigned to another class/section at the same time
    const updatedTeacherId = req.body.teacher_id || timetable.teacher_id;
    if (timeSloat && updatedTeacherId) {
      const { Class: ClassModel, Section: SectionModel } = req.tenantModels;
      const teacherEntries = await Timetable.findAll({
        where: {
          teacher_id: updatedTeacherId,
          day_of_week: updatedDay,
          id: { [Op.ne]: id },
        },
        raw: true,
      });

      const newStart = parseTimeToMinutes(timeSloat.split("-")[0]?.trim());
      const newEnd = parseTimeToMinutes(timeSloat.split("-")[1]?.trim());

      if (newStart !== null && newEnd !== null) {
        for (const entry of teacherEntries) {
          if (!entry.time_sloat) continue;
          const entryParts = entry.time_sloat.split("-");
          if (entryParts.length !== 2) continue;
          const entryStart = parseTimeToMinutes(entryParts[0].trim());
          const entryEnd = parseTimeToMinutes(entryParts[1].trim());
          if (entryStart === null || entryEnd === null) continue;

          if (isTimeOverlap(newStart, newEnd, entryStart, entryEnd)) {
            const classNames = await ClassModel.findAll({ attributes: ["id", "class_name"], raw: true });
            const sectionNames = await SectionModel.findAll({ attributes: ["id", "sectionName"], raw: true });
            const classMap = Object.fromEntries(classNames.map(c => [c.id, c.class_name]));
            const sectionMap = Object.fromEntries(sectionNames.map(s => [s.id, s.sectionName]));
            const className = classMap[entry.class_id] || entry.class_id;
            const sectionName = sectionMap[entry.section_id] || entry.section_id;
            return res.status(400).json({
              status: false,
              message: `This teacher is already assigned to class ${className} section ${sectionName} during ${entry.time_sloat} on ${updatedDay}`,
            });
          }
        }
      }
    }

    await timetable.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Timetable entry updated successfully",
      data: timetable,
    });
  } catch (err) {
    console.error("Update Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getCurrentRunningPeriod = async (req, res) => {
  try {
    const { class_id, section_id, teacher_id } = req.query;

    const { Timetable } = req.tenantModels;

    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const today = days[new Date().getDay()];

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const where = { day_of_week: today };
    if (class_id) where.class_id = class_id.trim();
    if (section_id) where.section_id = section_id.trim();
    if (teacher_id) where.teacher_id = teacher_id.trim();

    const periods = await Timetable.findAll({
      where,
      order: [["period_no", "ASC"]],
    });

    const runningPeriod = periods.find((p) => {
      if (!p.time_sloat) return false;
      const parts = p.time_sloat.split("-");
      if (parts.length !== 2) return false;
      const [startH, startM] = parts[0].trim().split(":").map(Number);
      const [endH, endM] = parts[1].trim().split(":").map(Number);
      if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) return false;
      const startTotal = startH * 60 + startM;
      const endTotal = endH * 60 + endM;
      return currentMinutes >= startTotal && currentMinutes < endTotal;
    });

    if (!runningPeriod) {
      return res.status(200).json({
        status: true,
        message: "No period is currently running",
        data: null,
      });
    }

    return res.status(200).json({
      status: true,
      message: "Current running period found",
      data: runningPeriod,
    });
  } catch (err) {
    console.error("Get Current Running Period Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};


exports.getTeachingHours = async (req, res) => {
  try {
    const { teacher_id, class_id, section_id, academicYearId } = req.query;

    if (!teacher_id) {
      return res.status(400).json({
        status: false,
        message: "teacher_id is required",
      });
    }

    const { Timetable, Staff } = req.tenantModels;

    const where = {
      teacher_id,
    };

    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (academicYearId) {
      if (!uuidRegex.test(academicYearId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = academicYearId;
    }

    const periods = await Timetable.findAll({
      where,
      attributes: [
        "day_of_week",
        [Sequelize.fn("COUNT", Sequelize.col("Timetable.id")), "periods"],
      ],
      group: ["day_of_week"],
      raw: true,
    });

    const teacher = await Staff.findOne({
      where: { id: teacher_id },
      attributes: ["id", "name"],
      raw: true,
    });

    const MINUTES_PER_PERIOD = 45;
    const dayOrder = [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    let totalPeriods = 0;

    const dayBreakdown = periods.map((p) => {
      const count = Number(p.periods);
      totalPeriods += count;

      return {
        day: p.day_of_week,
        periods: count,
        hours: Number(((count * MINUTES_PER_PERIOD) / 60).toFixed(1)),
      };
    });

    const orderedDayBreakdown = dayOrder
      .filter((day) =>
        dayBreakdown.some((item) => item.day === day)
      )
      .map((day) =>
        dayBreakdown.find((item) => item.day === day)
      );

    const totalTeachingHours = Number(
      ((totalPeriods * MINUTES_PER_PERIOD) / 60).toFixed(1)
    );

    return res.status(200).json({
      status: true,
      teacher_id,
      teacher_name: teacher?.name || "Unknown",
      total_periods: totalPeriods,
      total_teaching_hours: totalTeachingHours,
      minutes_per_period: MINUTES_PER_PERIOD,
      day_breakdown: orderedDayBreakdown,
    });
  } catch (err) {
    console.error("Get Teaching Hours Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};
exports.addTimetableBulk = async (req, res) => {
  try {
    let { timetables } = req.body || {};

    const { Timetable } = req.tenantModels;

    let entries = [];

    if (req.file) {
      const XLSX = require("xlsx");
      const fs = require("fs");
      const filePath = req.file.path;
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      fs.unlinkSync(filePath);

      const excelEntries = data
        .filter(row => row.class_id && row.section_id && row.day_of_week && row.teacher_id)
        .map(row => ({
          class_id: String(row.class_id).trim(),
          section_id: String(row.section_id).trim(),
          subject_id: row.subject_id ? String(row.subject_id).trim() : null,
          teacher_id: String(row.teacher_id).trim(),
          period_no: row.period_no ? Number(row.period_no) : null,
          time_sloat: row.time_sloat ? String(row.time_sloat).trim() : null,
          day_of_week: String(row.day_of_week).trim().toLowerCase(),
          room_no: row.room_no ? String(row.room_no).trim() : null,
          academicYearId: row.academicYearId ? String(row.academicYearId).trim() : null,
          schoolWorkingDayId: row.schoolWorkingDayId ? String(row.schoolWorkingDayId).trim() : null,
          break_start: row.break_start || null,
          break_end: row.break_end || null,
          lunch_start: row.lunch_start || null,
          lunch_end: row.lunch_end || null,
        }));

      entries.push(...excelEntries);
    }

    if (Array.isArray(timetables)) {
      const manualEntries = timetables
        .filter(t => t.class_id && t.section_id && t.day_of_week && t.teacher_id)
        .map(t => ({
          class_id: t.class_id.trim(),
          section_id: t.section_id.trim(),
          subject_id: t.subject_id?.trim() || null,
          teacher_id: t.teacher_id.trim(),
          period_no: t.period_no ? Number(t.period_no) : null,
          time_sloat: t.time_sloat?.trim() || null,
          day_of_week: t.day_of_week.trim().toLowerCase(),
          room_no: t.room_no?.trim() || null,
          academicYearId: t.academicYearId?.trim() || null,
          schoolWorkingDayId: t.schoolWorkingDayId?.trim() || null,
          break_start: t.break_start || null,
          break_end: t.break_end || null,
          lunch_start: t.lunch_start || null,
          lunch_end: t.lunch_end || null,
        }));

      entries.push(...manualEntries);
    }

    if (!entries.length) {
      return res.status(400).json({ status: false, message: "No valid timetable data provided. Each row needs class_id, section_id, day_of_week, and teacher_id." });
    }

    const workingDayCache = {};
    const workingDayLookups = new Map();

    for (const entry of entries) {
      const key = entry.schoolWorkingDayId || entry.academicYearId || "default";
      if (!workingDayLookups.has(key)) {
        workingDayLookups.set(key, { schoolWorkingDayId: entry.schoolWorkingDayId, academicYearId: entry.academicYearId });
      }
    }

    await Promise.all(
      [...workingDayLookups].map(([key, lookup]) =>
        getWorkingDays(req.tenantModels, lookup.academicYearId, lookup.schoolWorkingDayId)
          .then(days => { workingDayCache[key] = days; })
      )
    );

    const errors = [];
    const validEntries = [];

    entries.forEach((entry, idx) => {
      const row = idx + 1;
      const key = entry.schoolWorkingDayId || entry.academicYearId || "default";
      const workingDays = workingDayCache[key];

      if (workingDays === null) {
        validEntries.push(entry);
        return;
      }

      const day = entry.day_of_week.toLowerCase();
      if (!workingDays.includes(day)) {
        errors.push({
          row,
          day,
          message: `${day.charAt(0).toUpperCase() + day.slice(1)} is not a working day in the selected School Working Day calendar`,
        });
      } else {
        validEntries.push(entry);
      }
    });

    if (!validEntries.length) {
      return res.status(400).json({
        status: false,
        message: "No valid records found. All entries fall on holidays/non-working days.",
        errors,
      });
    }

    const failedCount = errors.length;
    entries = validEntries;

    const totalBeforeDedup = entries.length;

    const seen = new Set();
    entries = entries.filter(e => {
      const key = `${e.class_id}|${e.section_id}|${e.day_of_week}|${e.period_no || ""}|${e.subject_id || ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const skippedInBatch = totalBeforeDedup - entries.length;

    const orConditions = entries.map(e => ({
      class_id: e.class_id,
      section_id: e.section_id,
      day_of_week: e.day_of_week,
      period_no: e.period_no || null,
      subject_id: e.subject_id || null,
    }));

    const existingRecords = await Timetable.findAll({
      attributes: ["class_id", "section_id", "day_of_week", "period_no", "subject_id"],
      where: { [Op.or]: orConditions },
      raw: true,
    });

    const existingKeys = new Set(
      existingRecords.map(r => `${r.class_id}|${r.section_id}|${r.day_of_week}|${r.period_no || ""}|${r.subject_id || ""}`)
    );

    let newEntries = entries.filter(e => !existingKeys.has(`${e.class_id}|${e.section_id}|${e.day_of_week}|${e.period_no || ""}|${e.subject_id || ""}`));

    const skippedInDb = entries.length - newEntries.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    // Teacher time overlap validation
    const { Class: ClassModel, Section: SectionModel } = req.tenantModels;
    const classNames = await ClassModel.findAll({ attributes: ["id", "class_name"], raw: true });
    const sectionNames = await SectionModel.findAll({ attributes: ["id", "sectionName"], raw: true });
    const classMap = Object.fromEntries(classNames.map(c => [c.id, c.class_name]));
    const sectionMap = Object.fromEntries(sectionNames.map(s => [s.id, s.sectionName]));

    // Fetch all existing timetable entries for the same teacher+day combos in one query
    const teacherDayPairs = newEntries
      .filter(e => e.teacher_id && e.time_sloat && e.day_of_week)
      .map(e => ({ teacher_id: e.teacher_id, day_of_week: e.day_of_week }));

    const uniqueTeacherDays = [];
    const seenTeacherDay = new Set();
    for (const pair of teacherDayPairs) {
      const key = `${pair.teacher_id}|${pair.day_of_week}`;
      if (!seenTeacherDay.has(key)) {
        seenTeacherDay.add(key);
        uniqueTeacherDays.push(pair);
      }
    }

    const existingTeacherEntries = await Timetable.findAll({
      where: {
        [Op.or]: uniqueTeacherDays.map(p => ({ teacher_id: p.teacher_id, day_of_week: p.day_of_week })),
      },
      attributes: ["teacher_id", "day_of_week", "time_sloat", "class_id", "section_id"],
      raw: true,
    });

    // Build a map: teacher_id|day_of_week -> [existing entries]
    const existingByTeacherDay = {};
    for (const rec of existingTeacherEntries) {
      const key = `${rec.teacher_id}|${rec.day_of_week}`;
      if (!existingByTeacherDay[key]) existingByTeacherDay[key] = [];
      existingByTeacherDay[key].push(rec);
    }

    const teacherErrors = [];

    for (let i = 0; i < newEntries.length; i++) {
      const entry = newEntries[i];
      if (!entry.teacher_id || !entry.time_sloat || !entry.day_of_week) continue;

      const entryStart = parseTimeToMinutes(entry.time_sloat.split("-")[0]?.trim());
      const entryEnd = parseTimeToMinutes(entry.time_sloat.split("-")[1]?.trim());
      if (entryStart === null || entryEnd === null) continue;

      const teacherDayKey = `${entry.teacher_id}|${entry.day_of_week}`;

      // Check against existing DB entries
      const existingList = existingByTeacherDay[teacherDayKey] || [];
      for (const ex of existingList) {
        if (!ex.time_sloat) continue;
        const exStart = parseTimeToMinutes(ex.time_sloat.split("-")[0]?.trim());
        const exEnd = parseTimeToMinutes(ex.time_sloat.split("-")[1]?.trim());
        if (exStart === null || exEnd === null) continue;
        if (isTimeOverlap(entryStart, entryEnd, exStart, exEnd)) {
          const cn = classMap[ex.class_id] || ex.class_id;
          const sn = sectionMap[ex.section_id] || ex.section_id;
          teacherErrors.push({
            row: i + 1,
            teacher_id: entry.teacher_id,
            message: `Teacher already assigned to class ${cn} section ${sn} during ${ex.time_sloat} on ${entry.day_of_week}`,
          });
          break;
        }
      }

      // Check against earlier entries in the same batch
      for (let j = 0; j < i; j++) {
        const prev = newEntries[j];
        if (prev.teacher_id !== entry.teacher_id || prev.day_of_week !== entry.day_of_week) continue;
        if (!prev.time_sloat) continue;
        const prevStart = parseTimeToMinutes(prev.time_sloat.split("-")[0]?.trim());
        const prevEnd = parseTimeToMinutes(prev.time_sloat.split("-")[1]?.trim());
        if (prevStart === null || prevEnd === null) continue;
        if (isTimeOverlap(entryStart, entryEnd, prevStart, prevEnd)) {
          const cn = classMap[prev.class_id] || prev.class_id;
          const sn = sectionMap[prev.section_id] || prev.section_id;
          teacherErrors.push({
            row: i + 1,
            teacher_id: entry.teacher_id,
            message: `Teacher already assigned to class ${cn} section ${sn} during ${prev.time_sloat} on ${entry.day_of_week} (duplicate in same batch)`,
          });
          break;
        }
      }
    }

    if (teacherErrors.length) {
      errors.push(...teacherErrors);
      // Remove entries with teacher conflicts from newEntries
      const errorRows = new Set(teacherErrors.map(e => e.row));
      newEntries = newEntries.filter((_, idx) => !errorRows.has(idx + 1));
    }

    if (!newEntries.length) {
      return res.status(200).json({
        status: true,
        message: `All entries skipped.`,
        inserted: 0,
        failed: failedCount + teacherErrors.length,
        skipped: totalSkipped,
        ...(errors.length ? { errors } : {}),
      });
    }

    const created = await Timetable.bulkCreate(newEntries);

    return res.status(201).json({
      status: true,
      message: `${created.length} timetable entry(s) added successfully.`,
      inserted: created.length,
      failed: failedCount,
      skipped: totalSkipped,
      ...(errors.length ? { errors } : {}),
      data: created,
    });
  } catch (err) {
    console.error("Bulk Add Timetable Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error", error: err.message });
  }
};

exports.deleteTimetable = async (req, res) => {
  try {
    const { id } = req.params;

    const { Timetable } = req.tenantModels;

    const timetable = await Timetable.findByPk(id);

    if (!timetable) {
      return res.status(404).json({
        status: false,
        message: "Timetable entry not found",
      });
    }

    await timetable.destroy();

    return res.status(200).json({
      status: true,
      message: "Timetable entry deleted successfully",
    });
  } catch (err) {
    console.error("Delete Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getTotalPeriodsPerWeek = async (req, res) => {
  try {
    const { teacher_id } = req.query;

    if (!teacher_id) {
      return res.status(400).json({
        status: false,
        message: "teacher_id is required",
      });
    }

    const { Timetable, Class, Staff } = req.tenantModels;

    const periods = await Timetable.findAll({
      where: {
        teacher_id,
      },
      attributes: [
        "class_id",
        "section_id",
        "day_of_week",
        [Sequelize.fn("COUNT", Sequelize.col("Timetable.id")), "periods"],
      ],
      group: ["class_id", "section_id", "day_of_week"],
      raw: true,
    });

    const classIds = [
      ...new Set(periods.map((p) => p.class_id).filter(Boolean)),
    ];

    const classes = await Class.findAll({
      where: { id: classIds },
      attributes: ["id", "class_name"],
      raw: true,
    });

    const classMap = Object.fromEntries(
      classes.map((c) => [c.id, c.class_name])
    );

    const dayOrder = [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    const dayWise = {};
    let grandTotal = 0;

    periods.forEach((p) => {
      const count = Number(p.periods);

      grandTotal += count;

      if (!dayWise[p.day_of_week]) {
        dayWise[p.day_of_week] = 0;
      }

      dayWise[p.day_of_week] += count;
    });

    const dayBreakdown = dayOrder
      .filter((d) => dayWise[d])
      .map((d) => ({
        day: d,
        periods: dayWise[d],
      }));

    const classStats = {};

    periods.forEach((p) => {
      const className = classMap[p.class_id] || "Unknown";

      if (!classStats[className]) {
        classStats[className] = 0;
      }

      classStats[className] += Number(p.periods);
    });

    return res.status(200).json({
      status: true,
      teacher_id,
      total_periods_per_week: grandTotal,
      day_breakdown: dayBreakdown,
      class_breakdown: Object.entries(classStats).map(
        ([className, periods]) => ({
          class: className,
          periods,
        })
      ),
    });
  } catch (err) {
    console.error("Get Total Periods Per Week Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getFreePeriods = async (req, res) => {
  try {
    const { teacher_id, class_id, section_id, academicYearId } = req.query;

    if (!teacher_id) {
      return res.status(400).json({
        status: false,
        message: "teacher_id is required",
      });
    }

    const { Timetable, Staff } = req.tenantModels;

    const where = { teacher_id };

    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (academicYearId) {
      if (!uuidRegex.test(academicYearId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = academicYearId;
    }

    const maxPeriodResult = await Timetable.findOne({
      attributes: [
        [Sequelize.fn("MAX", Sequelize.col("period_no")), "max_period"],
      ],
      where,
      raw: true,
    });

    const maxPeriodsPerDay = Number(maxPeriodResult?.max_period || 0);

    const daysResult = await Timetable.findAll({
      attributes: [
        [Sequelize.fn("DISTINCT", Sequelize.col("day_of_week")), "day"],
      ],
      where,
      raw: true,
    });

    const activeDays = daysResult.map((d) => d.day);
    const schoolDays = activeDays.length;

    const totalWeeklySlots = maxPeriodsPerDay * schoolDays;

    const scheduledResult = await Timetable.count({
      where,
    });

    const scheduledPeriods = Number(scheduledResult || 0);

    const freePeriods = Math.max(
      totalWeeklySlots - scheduledPeriods,
      0
    );

    const teacher = await Staff.findOne({
      where: { id: teacher_id },
      attributes: ["id", "name"],
      raw: true,
    });

    return res.status(200).json({
      status: true,
      teacher_id,
      teacher_name: teacher?.name || "Unknown",
      scheduled_periods: scheduledPeriods,
      free_periods: freePeriods,
      max_periods_per_day: maxPeriodsPerDay,
      school_days_per_week: schoolDays,
      total_weekly_slots: totalWeeklySlots,
    });
  } catch (err) {
    console.error("Get Free Periods Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getTeacherTodayTimetable = async (req, res) => {
  try {
    const { teacher_id, academicYearId } = req.query;

    if (!teacher_id) {
      return res.status(400).json({
        status: false,
        message: "teacher_id is required",
      });
    }

    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const today = days[new Date().getDay()];

    const { Timetable, Class, Section, Subject, Staff } = req.tenantModels;

    const where = { teacher_id: teacher_id.trim(), day_of_week: today };
    if (academicYearId) {
      if (!uuidRegex.test(academicYearId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = academicYearId;
    }

    const timetables = await Timetable.findAll({
      where,
      include: [
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: Section, as: "section", attributes: ["id", "sectionName"] },
        { model: Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["period_no", "ASC"]],
    });

    if (!timetables.length) {
      return res.status(404).json({
        status: false,
        message: "No timetable entries found for this teacher today",
      });
    }

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    let currentRunningPeriod = null;

    const data = timetables.map((t) => {
      let isRunning = false;

      if (t.time_sloat) {
        const parts = t.time_sloat.split("-");
        if (parts.length === 2) {
          const [startH, startM] = parts[0].trim().split(":").map(Number);
          const [endH, endM] = parts[1].trim().split(":").map(Number);
          if (!isNaN(startH) && !isNaN(startM) && !isNaN(endH) && !isNaN(endM)) {
            const startTotal = startH * 60 + startM;
            const endTotal = endH * 60 + endM;
            isRunning = currentMinutes >= startTotal && currentMinutes < endTotal;
            if (isRunning) {
              currentRunningPeriod = t.period_no;
            }
          }
        }
      }

      return {
        id: t.id,
        class_id: t.class_id,
        section_id: t.section_id,
        subject_id: t.subject_id,
        teacher_id: t.teacher_id,
        period_no: t.period_no,
        time_sloat: t.time_sloat,
        day_of_week: t.day_of_week,
        room_no: t.room_no,
        academicYearId: t.academicYearId,
        break_start: t.break_start,
        break_end: t.break_end,
        lunch_start: t.lunch_start,
        lunch_end: t.lunch_end,
        is_running: isRunning,
        class: t.class
          ? { id: t.class.id, class_name: t.class.class_name }
          : null,
        section: t.section
          ? { id: t.section.id, sectionName: t.section.sectionName }
          : null,
        subject: t.subject
          ? { id: t.subject.id, subject_name: t.subject.subject_name }
          : null,
        teacher: t.teacher
          ? { id: t.teacher.id, name: t.teacher.name }
          : null,
      };
    });

    return res.status(200).json({
      status: true,
      teacher_id,
      day: today,
      current_running_period: currentRunningPeriod,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Teacher Today Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getRemainingPeriodsByClassSection = async (req, res) => {
  try {
    const { class_id, section_id } = req.query;

    if (!class_id) {
      return res.status(400).json({ status: false, message: "class_id is required" });
    }
    if (!section_id) {
      return res.status(400).json({ status: false, message: "section_id is required" });
    }

    const { Timetable, SchoolWorkingDay, Subject, Staff, Class } = req.tenantModels;

    const records = await Timetable.findAll({
      where: { class_id: class_id.trim(), section_id: section_id.trim() },
      attributes: [
        "period_no",
        "day_of_week",
        "break_start",
        "break_end",
        "lunch_start",
        "lunch_end",
        "subject_id",
        "teacher_id",
        "time_sloat",
      ],
      include: [
        { model: Subject, as: "subject", attributes: ["subject_name"] },
        { model: Staff, as: "teacher", attributes: ["name"] },
      ],
      raw: true,
    });

    if (!records.length) {
      return res.status(404).json({
        status: false,
        message: "No timetable found for this class and section.",
      });
    }

    let totalPeriods = 8;
    try {
      const classRecord = await Class.findByPk(class_id.trim(), { attributes: ["academicYearId"], raw: true });
      if (classRecord?.academicYearId) {
        const workingDay = await SchoolWorkingDay.findOne({
          where: { academicYearId: classRecord.academicYearId },
          attributes: ["no_of_periods"],
          raw: true,
        });
        if (workingDay?.no_of_periods) {
          totalPeriods = workingDay.no_of_periods;
        }
      }
    } catch (_) { }

    const allDays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

    const dayData = {};
    for (const day of allDays) {
      dayData[day] = { assigned: [], breakStart: null, breakEnd: null, lunchStart: null, lunchEnd: null };
    }

    for (const r of records) {
      const day = r.day_of_week;
      if (!dayData[day]) continue;
      dayData[day].assigned.push({
        period_no: r.period_no,
        subject_name: r["subject.subject_name"] || null,
        teacher_name: r["teacher.name"] || null,
        time_sloat: r.time_sloat,
      });
      if (r.break_start && r.break_end) {
        dayData[day].breakStart = r.break_start;
        dayData[day].breakEnd = r.break_end;
      }
      if (r.lunch_start && r.lunch_end) {
        dayData[day].lunchStart = r.lunch_start;
        dayData[day].lunchEnd = r.lunch_end;
      }
    }

    const weekSummary = allDays.map((day) => {
      const data = dayData[day];
      const assigned = [...data.assigned].sort((a, b) => a.period_no - b.period_no);
      const assignedPeriodNos = assigned.map(a => a.period_no);
      const assignedSet = new Set(assignedPeriodNos);
      const remaining = [];
      for (let i = 1; i <= totalPeriods; i++) {
        if (!assignedSet.has(i)) remaining.push(i);
      }
      return {
        day_of_week: day,
        total_periods: totalPeriods,
        assigned_periods: assigned,
        remaining_periods: remaining,
        break: data.breakStart ? { start: data.breakStart, end: data.breakEnd } : null,
        lunch: data.lunchStart ? { start: data.lunchStart, end: data.lunchEnd } : null,
      };
    });

    return res.status(200).json({
      status: true,
      message: "Remaining periods fetched successfully.",
      class_id,
      section_id,
      week_summary: weekSummary,
    });
  } catch (err) {
    console.error("Get Remaining Periods Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getCurrentFreeTeachers = async (req, res) => {
  try {
    const { academicYearId } = req.query;

    const { Timetable, Staff, Department, Designation, Leave, StaffAttendance } = req.tenantModels;

    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const today = days[new Date().getDay()];
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    const todayStr = now.toISOString().split("T")[0];

    const where = { day_of_week: today };
    if (academicYearId) where.academicYearId = academicYearId;

    const periods = await Timetable.findAll({
      where,
      order: [["period_no", "ASC"]],
    });

    const runningPeriod = periods.find((p) => {
      if (!p.time_sloat) return false;
      const parts = p.time_sloat.split("-");
      if (parts.length !== 2) return false;
      const [startH, startM] = parts[0].trim().split(":").map(Number);
      const [endH, endM] = parts[1].trim().split(":").map(Number);
      if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) return false;
      const startTotal = startH * 60 + startM;
      const endTotal = endH * 60 + endM;
      return currentMinutes >= startTotal && currentMinutes < endTotal;
    });

    const staffWhere = { status: "active" };
    if (academicYearId) staffWhere.academicYearId = academicYearId;

    const [activeStaff, absentToday, onLeave] = await Promise.all([
      Staff.findAll({
        where: staffWhere,
        attributes: ["id", "emp_number", "name", "department_id", "designation_id"],
        include: [
          { model: Department, as: "department", attributes: ["id", "departmentName"] },
          { model: Designation, as: "designation", attributes: ["id", "name"] },
        ],
        order: [["name", "ASC"]],
      }),
      StaffAttendance.findAll({
        where: {
          date: todayStr,
          status: "absent",
          ...(academicYearId && { academicYearId }),
        },
        attributes: ["staff_id"],
        raw: true,
      }),
      Leave.findAll({
        where: {
          status: "approved",
          start_date: { [Op.lte]: todayStr },
          end_date: { [Op.gte]: todayStr },
          ...(academicYearId && { academicYearId }),
        },
        attributes: ["staff_id"],
        raw: true,
      }),
    ]);

    const absentIds = new Set(absentToday.map((r) => r.staff_id));
    const leaveIds = new Set(onLeave.map((r) => r.staff_id));

    if (!runningPeriod) {
      const freeTeachers = activeStaff
        .filter((s) => !absentIds.has(s.id) && !leaveIds.has(s.id))
      .map((s) => ({
        id: s.id,
        employee_id: s.emp_number || null,
        name: s.name || null,
        designation: s.designation?.name || null,
        department: s.department?.departmentName || null,
      }));

      return res.status(200).json({
        status: true,
        message: "No period is currently running.",
        current_day: today,
        current_time: currentTime,
        count: freeTeachers.length,
        data: freeTeachers,
      });
    }

    const busyTeacherIds = new Set(
      periods
        .filter((p) => p.period_no === runningPeriod.period_no && p.teacher_id)
        .map((p) => p.teacher_id)
    );

    const freeTeachers = activeStaff
      .filter((s) => !busyTeacherIds.has(s.id) && !absentIds.has(s.id) && !leaveIds.has(s.id))
      .map((s) => ({
        id: s.id,
        employee_id: s.emp_number || null,
        name: s.name || null,
        designation: s.designation?.name || null,
        department: s.department?.departmentName || null,
      }));

    return res.status(200).json({
      status: true,
      current_day: today,
      current_period: runningPeriod.period_no,
      current_time: currentTime,
      count: freeTeachers.length,
      data: freeTeachers,
    });
  } catch (err) {
    console.error("Get Current Free Teachers Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.downloadTimetablePdf = async (req, res) => {
  try {
    const { teacher_id, class_id, section_id, academicYearId, schoolWorkingDayId } = req.query;

    const { Timetable, Class, Section, Subject, Staff } = req.tenantModels;

    const where = {};
    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (teacher_id) where.teacher_id = teacher_id;

    const queryAcademicYearId = academicYearId || req.context?.academicYearId;
    if (queryAcademicYearId) where.academicYearId = queryAcademicYearId;
    if (schoolWorkingDayId) where.schoolWorkingDayId = schoolWorkingDayId;

    const workingDays = await getWorkingDays(req.tenantModels, queryAcademicYearId, schoolWorkingDayId);
    if (workingDays) {
      where.day_of_week = { [Op.in]: workingDays };
    }

    const timetables = await Timetable.findAll({
      where,
      include: [
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: Section, as: "section", attributes: ["id", "sectionName"] },
        { model: Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [
        ["day_of_week", "ASC"],
        ["period_no", "ASC"],
      ],
    });

    if (!timetables.length) {
      return res.status(404).json({ status: false, message: "No timetable entries found" });
    }

    const { drawHeader } = await createHeaderDrawer(req.user?.school_id || req.schoolId);

    const doc = new PDFDocument({ margin: 40, size: "A4", bufferPages: true });
    const pageWidth = doc.page.width - 80;
    const left = 40;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=timetable_${Date.now()}.pdf`);
    doc.pipe(res);

    drawHeader(doc);
    doc.on("pageAdded", () => drawHeader(doc));

    let filterLabel = "All";
    if (teacher_id) {
      const t = timetables.find(e => e.teacher);
      filterLabel = `Teacher: ${t?.teacher?.name || teacher_id}`;
    } else if (class_id || section_id) {
      const parts = [];
      const c = timetables.find(e => e.class);
      const s = timetables.find(e => e.section);
      if (c) parts.push(c.class.class_name);
      if (s) parts.push(s.section.sectionName);
      filterLabel = `Class: ${parts.join(" - ")}`;
    }

    doc.fontSize(14).font("Helvetica-Bold").text("Timetable", left, doc.y, { align: "center", width: pageWidth });
    doc.moveDown(0.15);
    doc.fontSize(9).font("Helvetica").fillColor("#666666");
    doc.text(filterLabel, { align: "center", width: pageWidth });
    doc.text(`Generated on: ${new Date().toLocaleString()}`, { align: "center", width: pageWidth });
    doc.fillColor("#000000");
    doc.moveDown(0.4);

    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.4);

    const grouped = {};
    timetables.forEach(t => {
      const day = t.day_of_week?.toLowerCase();
      if (!grouped[day]) grouped[day] = [];
      grouped[day].push(t);
    });

    const dayOrder = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const colWidths = [50, 120, 160, 120, 50];
    const headers = ["Period", "Time", "Subject", "Teacher", "Room"];
    const rowHeight = 20;

    function drawTableHeader(docRef, y) {
      docRef.fontSize(9).font("Helvetica-Bold").fillColor("#FFFFFF");
      docRef.rect(left, y, pageWidth, rowHeight).fill("#2563EB");
      let x = left;
      for (let i = 0; i < headers.length; i++) {
        docRef.fillColor("#FFFFFF").text(headers[i], x + 4, y + 5, { width: colWidths[i] - 8 });
        x += colWidths[i];
      }
      docRef.fillColor("#000000");
      return y + rowHeight;
    }

    let currentY = doc.y;

    for (const day of dayOrder) {
      if (!grouped[day]) continue;
      const entries = grouped[day];

      if (currentY + 30 + rowHeight > doc.page.height - 60) {
        doc.addPage();
        currentY = doc.y;
      }

      doc.fontSize(11).font("Helvetica-Bold").fillColor("#2563EB");
      doc.text(day.charAt(0).toUpperCase() + day.slice(1), left, currentY);
      doc.fillColor("#000000");
      currentY = doc.y + 4;

      currentY = drawTableHeader(doc, currentY);

      for (let i = 0; i < entries.length; i++) {
        if (currentY + rowHeight > doc.page.height - 60) {
          doc.addPage();
          currentY = drawTableHeader(doc, doc.y);
        }

        const t = entries[i];
        const bgColor = i % 2 === 1 ? "#F3F4F6" : "#FFFFFF";

        doc.save();
        doc.rect(left, currentY, pageWidth, rowHeight).fill(bgColor);
        doc.restore();

        let x = left;
        const cellY = currentY + 5;
        doc.fontSize(8).font("Helvetica").fillColor("#000000");

        doc.text(String(t.period_no || "-"), x + 4, cellY, { width: colWidths[0] - 8 });
        x += colWidths[0];

        doc.text(t.time_sloat || "-", x + 4, cellY, { width: colWidths[1] - 8 });
        x += colWidths[1];

        doc.text(t.subject?.subject_name || "-", x + 4, cellY, { width: colWidths[2] - 8 });
        x += colWidths[2];

        doc.text(t.teacher?.name || "-", x + 4, cellY, { width: colWidths[3] - 8 });
        x += colWidths[3];

        doc.text(t.room_no || "-", x + 4, cellY, { width: colWidths[4] - 8 });

        doc.save();
        doc.moveTo(left, currentY + rowHeight).lineTo(left + pageWidth, currentY + rowHeight).stroke("#E5E7EB");
        doc.restore();

        currentY += rowHeight;
      }

      currentY += 12;
    }

    const totalPages = doc.bufferedPageRange().count;
    for (let i = 0; i < totalPages; i++) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 30;
      doc.fontSize(8).font("Helvetica-Oblique").fillColor("#999999");
      doc.text(
        `Page ${i + 1} of ${totalPages}  |  Generated by School ERP`,
        left,
        footerY,
        { align: "center", width: pageWidth }
      );
    }
    doc.fillColor("#000000");

    doc.end();
  } catch (err) {
    console.error("Download Timetable PDF Error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: "Failed to generate timetable PDF" });
    }
  }
};
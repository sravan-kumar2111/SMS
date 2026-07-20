const { Op, Sequelize } = require("sequelize");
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
  const parts = t.split(":");
  if (parts.length !== 2) return null;
  const [h, m] = parts.map(Number);
  if (isNaN(h) || isNaN(m)) return null;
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

    const newEntries = entries.filter(e => !existingKeys.has(`${e.class_id}|${e.section_id}|${e.day_of_week}|${e.period_no || ""}|${e.subject_id || ""}`));

    const skippedInDb = entries.length - newEntries.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    if (!newEntries.length) {
      return res.status(200).json({
        status: true,
        message: `All ${totalSkipped} timetable entry(s) already exist.`,
        inserted: 0,
        failed: failedCount,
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
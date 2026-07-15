const { Op } = require("sequelize");
const { sendNotification, sendBulkNotifications } = require("../../../services/notification.service");

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const getWorkingDays = async (tenantModels, academicYearId, schoolWorkingDayId) => {
  if (schoolWorkingDayId) {
    const record = await tenantModels.SchoolWorkingDay.findByPk(schoolWorkingDayId);
    return record ? record.selected_days.map(d => d.toLowerCase()) : null;
  }
  if (!academicYearId) return null;
  const record = await tenantModels.SchoolWorkingDay.findOne({ where: { academicYearId } });
  return record ? record.selected_days.map(d => d.toLowerCase()) : null;
};

exports.addExamsTimetable = async (req, res) => {
  try {
    const {
      class_id,
      subject_id,
      section_id,
      examnameid,
      exam_date,
      start_time,
      end_time,
      room_no,
      academicYearId,
      teacher_id,
      schoolWorkingDayId,
    } = req.body;

    if (!class_id || !subject_id || !section_id || !examnameid || !exam_date || !start_time || !end_time || !academicYearId) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const { ExamsTimetable } = req.tenantModels;

    const examDay = DAY_NAMES[new Date(exam_date).getDay()];
    const workingDays = await getWorkingDays(req.tenantModels, academicYearId, schoolWorkingDayId);
    if (workingDays && !workingDays.includes(examDay)) {
      return res.status(400).json({ status: false, message: `Cannot schedule exam on ${examDay} (${exam_date}) as it is not a working day` });
    }

    const conflicting = await ExamsTimetable.findOne({
      where: {
        class_id,
        section_id,
        exam_date,
        [Op.and]: [
          { start_time: { [Op.lt]: end_time } },
          { end_time: { [Op.gt]: start_time } },
        ],
      },
    });

    if (conflicting) {
      return res.status(400).json({
        status: false,
        message: "Time slot conflicts with an existing exam for this class on the same date",
      });
    }

    const newExamsTimetable = await ExamsTimetable.create({
      class_id,
      subject_id,
      section_id,
      examnameid,
      exam_date,
      start_time,
      end_time,
      room_no,
      academicYearId,
      teacher_id,
      schoolWorkingDayId,
    });

    try {
      const { Student, Subject, Exam, ParentStudent } = req.tenantModels;

      const whereClause = { class_id, sectionId: section_id };
      if (academicYearId) whereClause.academicYearId = academicYearId;

      const students = await Student.findAll({ where: whereClause, attributes: ["id"] });
      const subject = await Subject.findByPk(subject_id, { attributes: ["id", "subject_name"] });
      const subjectName = subject?.subject_name || "General";

      const examName = await Exam.findByPk(examnameid, { attributes: ["id", "exam_name"] });
      const examLabel = examName?.exam_name || "Exam";

      const notifications = students.map(s => ({
        receiver_id: s.id,
        receiver_type: "STUDENT",
        title: "📝 Exam Scheduled",
        message: `${examLabel} - ${subjectName} on ${exam_date} from ${start_time} to ${end_time}${room_no ? `. Room: ${room_no}` : ""}`,
        type: "EXAM",
        reference_id: newExamsTimetable.id,
        created_by: teacher_id || null,
      }));

      const studentIds = students.map(s => s.id);
      if (studentIds.length) {
        const parentIdSet = new Set();
        try {
          const junctionLinks = await ParentStudent.findAll({ where: { studentId: studentIds }, attributes: ["parentId"] });
          junctionLinks.forEach(l => parentIdSet.add(l.parentId));
        } catch (e) { console.error("ParentStudent lookup failed:", e.message); }
        try {
          const studentsWithParentId = await Student.findAll({ where: { id: studentIds, parentId: { [Op.ne]: null } }, attributes: ["parentId"] });
          studentsWithParentId.forEach(s => parentIdSet.add(s.parentId));
        } catch (e) { console.error("Student.parentId lookup failed:", e.message); }
        for (const pid of parentIdSet) {
          notifications.push({
            receiver_id: pid,
            receiver_type: "PARENT",
            title: "📝 Exam Scheduled",
            message: `${examLabel} - ${subjectName} on ${exam_date} from ${start_time} to ${end_time}${room_no ? `. Room: ${room_no}` : ""}`,
            type: "EXAM",
            reference_id: newExamsTimetable.id,
            created_by: teacher_id || null,
          });
        }
      }

      const notifResult = await sendBulkNotifications(req.tenantModels, notifications);
      if (notifResult.errors.length) {
        console.error("Exam notification errors:", JSON.stringify(notifResult.errors));
      }
    } catch (notifErr) {
      console.error("Exam timetable notification failed:", notifErr);
    }

    return res.status(201).json({
      status: true,
      message: "Exam timetable entry added successfully",
      data: {
        id: newExamsTimetable.id,
        class_id: newExamsTimetable.class_id,
        subject_id: newExamsTimetable.subject_id,
        section_id: newExamsTimetable.section_id,
        examnameid: newExamsTimetable.examnameid,
        exam_date: newExamsTimetable.exam_date,
        start_time: newExamsTimetable.start_time,
        end_time: newExamsTimetable.end_time,
        room_no: newExamsTimetable.room_no,
        academicYearId: newExamsTimetable.academicYearId,
        teacher_id: newExamsTimetable.teacher_id,
        schoolWorkingDayId: newExamsTimetable.schoolWorkingDayId,
        createdAt: newExamsTimetable.createdAt,
        updatedAt: newExamsTimetable.updatedAt,
      },
    });
  } catch (err) {
    console.error("Add Exams Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.getExamsTimetables = async (req, res) => {
  try {
    const { class_id, subject_id, section_id, examnameid, exam_date, academicYearId: qAcademicYearId, teacher_id, schoolWorkingDayId } = req.query;

    const { ExamsTimetable } = req.tenantModels;

    const where = {};
    if (class_id) where.class_id = class_id;
    if (subject_id) where.subject_id = subject_id;
    if (section_id) where.section_id = section_id;
    if (examnameid) where.examnameid = examnameid;
    if (exam_date) where.exam_date = exam_date;
    const ayId = qAcademicYearId || req.context.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }
    if (teacher_id) where.teacher_id = teacher_id;
    if (schoolWorkingDayId) where.schoolWorkingDayId = schoolWorkingDayId;

    const examsTimetables = await ExamsTimetable.findAll({
      where,
      include: [
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Exam, as: "exam", attributes: ["id", "exam_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["exam_date", "ASC"], ["start_time", "ASC"]],
    });

    const data = examsTimetables.map((t) => ({
      id: t.id,
      exam_date: t.exam_date,
      schoolWorkingDayId: t.schoolWorkingDayId,
      start_time: t.start_time,
      end_time: t.end_time,
      room_no: t.room_no,
      class: t.class
        ? { id: t.class.id, class_name: t.class.class_name }
        : null,
      section: t.section
        ? { id: t.section.id, sectionName: t.section.sectionName }
        : null,
      subject: t.subject
        ? { id: t.subject.id, subject_name: t.subject.subject_name }
        : null,
      exam: t.exam
        ? { id: t.exam.id, exam_name: t.exam.exam_name }
        : null,
      teacher: t.teacher
        ? { id: t.teacher.id, name: t.teacher.name }
        : null,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Exams Timetables Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getExamsTimetableById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Exams Timetable ID is required",
      });
    }

    const { ExamsTimetable } = req.tenantModels;

    const examsTimetable = await ExamsTimetable.findByPk(id, {
      include: [
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Exam, as: "exam", attributes: ["id", "exam_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
    });

    if (!examsTimetable) {
      return res.status(404).json({
        status: false,
        message: "Exams timetable entry not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: {
        id: examsTimetable.id,
        exam_date: examsTimetable.exam_date,
        schoolWorkingDayId: examsTimetable.schoolWorkingDayId,
        start_time: examsTimetable.start_time,
        end_time: examsTimetable.end_time,
        room_no: examsTimetable.room_no,
        class: examsTimetable.class
          ? { id: examsTimetable.class.id, class_name: examsTimetable.class.class_name }
          : null,
        section: examsTimetable.section
          ? { id: examsTimetable.section.id, sectionName: examsTimetable.section.sectionName }
          : null,
        subject: examsTimetable.subject
          ? { id: examsTimetable.subject.id, subject_name: examsTimetable.subject.subject_name }
          : null,
        exam: examsTimetable.exam
          ? { id: examsTimetable.exam.id, exam_name: examsTimetable.exam.exam_name }
          : null,
        teacher: examsTimetable.teacher
          ? { id: examsTimetable.teacher.id, name: examsTimetable.teacher.name }
          : null,
      },
    });
  } catch (err) {
    console.error("Get Exams Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateExamsTimetable = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Exams Timetable ID is required",
      });
    }

    const { ExamsTimetable } = req.tenantModels;

    const examsTimetable = await ExamsTimetable.findByPk(id);

    if (!examsTimetable) {
      return res.status(404).json({
        status: false,
        message: "Exams timetable entry not found",
      });
    }

    if (req.body.exam_date) {
      const examDay = DAY_NAMES[new Date(req.body.exam_date).getDay()];
      const academicYearId = req.body.academicYearId || examsTimetable.academicYearId;
      const schoolWorkingDayId = req.body.schoolWorkingDayId || examsTimetable.schoolWorkingDayId;
      const workingDays = await getWorkingDays(req.tenantModels, academicYearId, schoolWorkingDayId);
      if (workingDays && !workingDays.includes(examDay)) {
        return res.status(400).json({ status: false, message: `Cannot reschedule exam on ${examDay} (${req.body.exam_date}) as it is not a working day` });
      }
    }

    const updatedClass = req.body.class_id || examsTimetable.class_id;
    const updatedSection = req.body.section_id || examsTimetable.section_id;
    const updatedDate = req.body.exam_date || examsTimetable.exam_date;
    const updatedStart = req.body.start_time || examsTimetable.start_time;
    const updatedEnd = req.body.end_time || examsTimetable.end_time;

    const conflicting = await ExamsTimetable.findOne({
      where: {
        id: { [Op.ne]: id },
        class_id: updatedClass,
        section_id: updatedSection,
        exam_date: updatedDate,
        [Op.and]: [
          { start_time: { [Op.lt]: updatedEnd } },
          { end_time: { [Op.gt]: updatedStart } },
        ],
      },
    });

    if (conflicting) {
      return res.status(400).json({
        status: false,
        message: "Time slot conflicts with an existing exam for this class on the same date",
      });
    }

    const oldTeacherId = examsTimetable.teacher_id;
    const oldRoomNo = examsTimetable.room_no;

    await examsTimetable.update(req.body);

    try {
      const newTeacherId = examsTimetable.teacher_id;
      const newRoomNo = examsTimetable.room_no;

      if (newTeacherId && (oldTeacherId !== newTeacherId || (oldRoomNo !== newRoomNo && oldTeacherId === newTeacherId))) {
        const { Staff, Class, Section, Subject, Exam } = req.tenantModels;
        const [classData, sectionData, subjectData, examData] = await Promise.all([
          Class.findByPk(examsTimetable.class_id, { attributes: ["class_name"] }),
          Section.findByPk(examsTimetable.section_id, { attributes: ["sectionName"] }),
          Subject.findByPk(examsTimetable.subject_id, { attributes: ["subject_name"] }),
          Exam.findByPk(examsTimetable.examnameid, { attributes: ["exam_name"] }),
        ]);

        const examDate = examsTimetable.exam_date;
        const startTime = examsTimetable.start_time?.slice(0, 5);
        const endTime = examsTimetable.end_time?.slice(0, 5);
        const roomNo = newRoomNo || "N/A";
        const className = classData?.class_name || "N/A";
        const sectionName = sectionData?.sectionName || "N/A";
        const subjectName = subjectData?.subject_name || "N/A";
        const examName = examData?.exam_name || "N/A";

        let title, message;

        if (!oldTeacherId && newTeacherId) {
          title = "📝 Exam Duty Assigned";
          message = `You have been assigned as the invigilator for the exam.\nExam: ${examName}\nSubject: ${subjectName}\nClass: ${className} - ${sectionName}\nDate: ${examDate}\nTime: ${startTime} - ${endTime}\nRoom: ${roomNo}`;
        } else if (oldTeacherId && oldTeacherId !== newTeacherId) {
          title = "🔄 Exam Duty Updated";
          message = `Your exam duty has been updated.\nExam: ${examName}\nSubject: ${subjectName}\nClass: ${className} - ${sectionName}\nDate: ${examDate}\nTime: ${startTime} - ${endTime}\nRoom: ${roomNo}`;
        } else if (oldRoomNo !== newRoomNo) {
          title = "🏫 Exam Room Updated";
          message = `The exam room has been changed.\nExam: ${examName}\nSubject: ${subjectName}\nClass: ${className} - ${sectionName}\nDate: ${examDate}\nTime: ${startTime} - ${endTime}\nRoom: ${roomNo}`;
        }

        if (title) {
          await sendNotification(req.tenantModels, {
            receiver_id: newTeacherId,
            receiver_type: "STAFF",
            title,
            message,
            type: "EXAM_DUTY",
            reference_id: examsTimetable.id,
            created_by: req.user?.id || null,
          });
        }
      }
    } catch (notifErr) {
      console.error("Teacher notification failed:", notifErr.message);
    }

    return res.status(200).json({
      status: true,
      message: "Exams timetable entry updated successfully",
      data: examsTimetable,
    });
  } catch (err) {
    console.error("Update Exams Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getExamSubjects = async (req, res) => {
  try {
    const academicYearId = req.query.academicYearId || req.context.academicYearId;

    const { ExamsTimetable } = req.tenantModels;

    const where = {};
    if (academicYearId) {
      if (!uuidRegex.test(academicYearId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = academicYearId;
    }

    const rows = await ExamsTimetable.findAll({
      where,
      attributes: ["subject_id"],
      group: ["subject_id"],
    });

    const subjectIds = rows.map(r => r.subject_id);

    return res.status(200).json({
      status: true,
      count: subjectIds.length,
      data: subjectIds,
    });
  } catch (err) {
    console.error("Get Exam Subjects Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getExamsTimetableByTeacherId = async (req, res) => {
  try {
    const { teacherId } = req.params;

    if (!teacherId) {
      return res.status(400).json({
        status: false,
        message: "Teacher ID is required",
      });
    }

    const { ExamsTimetable } = req.tenantModels;

    const academicYearId = req.query.academicYearId || req.context.academicYearId;
    const where = { teacher_id: teacherId };
    if (academicYearId) where.academicYearId = academicYearId;

    const examsTimetables = await ExamsTimetable.findAll({
      where,
      include: [
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Exam, as: "exam", attributes: ["id", "exam_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["exam_date", "ASC"], ["start_time", "ASC"]],
    });

    const data = examsTimetables.map((t) => ({
      id: t.id,
      exam_date: t.exam_date,
      schoolWorkingDayId: t.schoolWorkingDayId,
      start_time: t.start_time,
      end_time: t.end_time,
      room_no: t.room_no,
      class: t.class
        ? { id: t.class.id, name: t.class.class_name }
        : null,
      section: t.section
        ? { id: t.section.id, name: t.section.sectionName }
        : null,
      subject: t.subject
        ? { id: t.subject.id, name: t.subject.subject_name }
        : null,
      exam: t.exam
        ? { id: t.exam.id, name: t.exam.exam_name }
        : null,
      teacher: t.teacher
        ? { id: t.teacher.id, name: t.teacher.name }
        : null,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Exams Timetable By Teacher Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addExamsTimetableBulk = async (req, res) => {
  try {
    let { examsTimetables } = req.body || {};

    const { ExamsTimetable } = req.tenantModels;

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
        .filter(row => row.class_id && row.subject_id && row.section_id && row.examnameid && row.exam_date && row.start_time && row.end_time && row.academicYearId)
        .map(row => ({
          class_id: String(row.class_id).trim(),
          subject_id: String(row.subject_id).trim(),
          section_id: String(row.section_id).trim(),
          examnameid: String(row.examnameid).trim(),
          exam_date: String(row.exam_date).trim(),
          start_time: String(row.start_time).trim(),
          end_time: String(row.end_time).trim(),
          room_no: row.room_no ? String(row.room_no).trim() : null,
          academicYearId: String(row.academicYearId).trim(),
          teacher_id: row.teacher_id ? String(row.teacher_id).trim() : null,
          schoolWorkingDayId: row.schoolWorkingDayId ? String(row.schoolWorkingDayId).trim() : null,
        }));

      entries.push(...excelEntries);
    }

    if (Array.isArray(examsTimetables)) {
      const manualEntries = examsTimetables
        .filter(t => t.class_id && t.subject_id && t.section_id && t.examnameid && t.exam_date && t.start_time && t.end_time && t.academicYearId)
        .map(t => ({
          class_id: t.class_id.trim(),
          subject_id: t.subject_id.trim(),
          section_id: t.section_id.trim(),
          examnameid: t.examnameid.trim(),
          exam_date: t.exam_date.trim(),
          start_time: t.start_time.trim(),
          end_time: t.end_time.trim(),
          room_no: t.room_no?.trim() || null,
          academicYearId: t.academicYearId.trim(),
          teacher_id: t.teacher_id?.trim() || null,
          schoolWorkingDayId: t.schoolWorkingDayId?.trim() || null,
        }));

      entries.push(...manualEntries);
    }

    if (!entries.length) {
      return res.status(400).json({ status: false, message: "No valid exam timetable data provided. Each row needs class_id, subject_id, section_id, examnameid, exam_date, start_time, end_time, and academicYearId." });
    }

    const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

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

      const parsed = new Date(entry.exam_date);
      if (isNaN(parsed.getTime())) {
        validEntries.push(entry);
        return;
      }

      const day = dayNames[parsed.getDay()];
      if (!workingDays.includes(day)) {
        errors.push({
          row,
          exam_date: entry.exam_date,
          day,
          message: "Exam cannot be scheduled on a holiday/non-working day",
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
      const key = `${e.class_id}|${e.section_id}|${e.exam_date}|${e.start_time}|${e.end_time}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const skippedInBatch = totalBeforeDedup - entries.length;

    const orConditions = entries.map(e => ({
      class_id: e.class_id,
      section_id: e.section_id,
      exam_date: e.exam_date,
      [Op.and]: [
        { start_time: { [Op.lt]: e.end_time } },
        { end_time: { [Op.gt]: e.start_time } },
      ],
    }));

    const existingRecords = await ExamsTimetable.findAll({
      attributes: ["id", "class_id", "section_id", "exam_date", "start_time", "end_time"],
      where: { [Op.or]: orConditions },
      raw: true,
    });

    const conflictKeys = new Set(
      existingRecords.map(r => `${r.class_id}|${r.section_id}|${r.exam_date}|${r.start_time}|${r.end_time}`)
    );

    const newEntries = entries.filter(e => !conflictKeys.has(`${e.class_id}|${e.section_id}|${e.exam_date}|${e.start_time}|${e.end_time}`));

    const skippedInDb = entries.length - newEntries.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    if (!newEntries.length) {
      return res.status(200).json({
        status: true,
        message: `All ${totalSkipped} exam timetable entry(s) already exist.`,
        inserted: 0,
        failed: failedCount,
        skipped: totalSkipped,
        ...(errors.length ? { errors } : {}),
      });
    }

    const created = await ExamsTimetable.bulkCreate(newEntries);

    return res.status(201).json({
      status: true,
      message: `${created.length} exam timetable entry(s) added successfully.`,
      inserted: created.length,
      failed: failedCount,
      skipped: totalSkipped,
      ...(errors.length ? { errors } : {}),
      data: created,
    });
  } catch (err) {
    console.error("Bulk Add Exams Timetable Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error", error: err.message });
  }
};

exports.deleteExamsTimetable = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Exams Timetable ID is required",
      });
    }

    const { ExamsTimetable } = req.tenantModels;

    const examsTimetable = await ExamsTimetable.findByPk(id);

    if (!examsTimetable) {
      return res.status(404).json({
        status: false,
        message: "Exams timetable entry not found",
      });
    }

    await examsTimetable.destroy();

    return res.status(200).json({
      status: true,
      message: "Exams timetable entry deleted successfully",
    });
  } catch (err) {
    console.error("Delete Exams Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getUpcomingExamTimetable = async (req, res) => {
  try {
    const { class_id, section_id, date } = req.query;
    const examDate = date || new Date().toISOString().split("T")[0];

    if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      return res.status(400).json({
        status: false,
        message: "Invalid date format. Use YYYY-MM-DD.",
      });
    }

    const { ExamsTimetable } = req.tenantModels;

    const dateOp = date ? Op.gte : Op.gt;
    const where = { exam_date: { [dateOp]: examDate } };
    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;

    const examsTimetables = await ExamsTimetable.findAll({
      where,
      include: [
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Exam, as: "exam", attributes: ["id", "exam_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["exam_date", "ASC"], ["start_time", "ASC"]],
    });

    if (!examsTimetables.length) {
      return res.status(200).json({
        status: true,
        message: "No upcoming exams found.",
        count: 0,
        data: [],
      });
    }

    const data = examsTimetables.map((t) => ({
      id: t.id,
      exam_date: t.exam_date,
      start_time: t.start_time,
      end_time: t.end_time,
      room_no: t.room_no,
      class: t.class
        ? { id: t.class.id, class_name: t.class.class_name }
        : null,
      section: t.section
        ? { id: t.section.id, sectionName: t.section.sectionName }
        : null,
      subject: t.subject
        ? { id: t.subject.id, subject_name: t.subject.subject_name }
        : null,
      exam: t.exam
        ? { id: t.exam.id, exam_name: t.exam.exam_name }
        : null,
      teacher: t.teacher
        ? { id: t.teacher.id, name: t.teacher.name }
        : null,
    }));

    return res.status(200).json({
      status: true,
      message: "Upcoming exam timetable fetched successfully.",
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Upcoming Exam Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getTodayExamTimetable = async (req, res) => {
  try {
    const { date } = req.query;
    const examDate = date || new Date().toISOString().split("T")[0];

    if (typeof examDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      return res.status(400).json({
        status: false,
        message: "Invalid date format. Use YYYY-MM-DD.",
      });
    }

    const { ExamsTimetable } = req.tenantModels;

    const exams = await ExamsTimetable.findAll({
      where: { exam_date: examDate },
      include: [
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Exam, as: "exam", attributes: ["id", "exam_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["exam_date", "ASC"], ["start_time", "ASC"]],
    });

    if (!exams.length) {
      return res.status(200).json({
        status: true,
        message: "No exams scheduled for the selected date.",
        exam_date: examDate,
        total_classes: 0,
        total_exams: 0,
        data: [],
      });
    }

    const grouped = {};
    for (const exam of exams) {
      const classId = exam.class_id;
      if (!grouped[classId]) {
        grouped[classId] = {
          class_id: classId,
          class_name: exam.class ? exam.class.class_name : null,
          total_exams: 0,
          exams: [],
        };
      }
      grouped[classId].exams.push({
        id: exam.id,
        section_id: exam.section_id,
        section_name: exam.section ? exam.section.sectionName : null,
        subject_id: exam.subject_id,
        subject_name: exam.subject ? exam.subject.subject_name : null,
        exam_id: exam.examnameid,
        exam_name: exam.exam ? exam.exam.exam_name : null,
        teacher_id: exam.teacher_id,
        teacher_name: exam.teacher ? exam.teacher.name : null,
        exam_date: exam.exam_date,
        start_time: exam.start_time,
        end_time: exam.end_time,
        room_no: exam.room_no,
      });
      grouped[classId].total_exams++;
    }

    const data = Object.values(grouped);

    return res.status(200).json({
      status: true,
      message: "Exam timetable fetched successfully.",
      exam_date: examDate,
      total_classes: data.length,
      total_exams: exams.length,
      data,
    });
  } catch (err) {
    console.error("Get Today Exam Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

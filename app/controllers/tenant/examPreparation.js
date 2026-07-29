const { Op } = require("sequelize");
const { sendNotification, sendBulkNotifications } = require("../../../services/notification.service");

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addExamPreparation = async (req, res) => {
  try {
    const {
      exam_timetable_id,
      subject_id,
      class_id,
      section_id,
      teacher_id,
      academicYearId,
      syllabus_topics,
      completed_topics,
      status,
      prep_start_date,
      prep_end_date,
      total_hours_planned,
      total_hours_spent,
      remarks,
    } = req.body;

    if (!exam_timetable_id || !subject_id || !class_id || !section_id || !teacher_id || !academicYearId) {
      return res.status(400).json({
        status: false,
        message: "exam_timetable_id, subject_id, class_id, section_id, teacher_id, and academicYearId are required",
      });
    }

    const { ExamPreparation, ExamsTimetable, Class, Section, Subject, Staff } = req.tenantModels;

    const examEntry = await ExamsTimetable.findByPk(exam_timetable_id);
    if (!examEntry) {
      return res.status(404).json({ status: false, message: "Linked exam timetable entry not found" });
    }

    const existing = await ExamPreparation.findOne({
      where: { exam_timetable_id, subject_id, class_id, section_id },
    });
    if (existing) {
      return res.status(409).json({
        status: false,
        message: "Exam preparation already exists for this exam slot, subject, class, and section",
      });
    }

    const newPrep = await ExamPreparation.create({
      exam_timetable_id,
      subject_id,
      class_id,
      section_id,
      teacher_id,
      academicYearId,
      school_id: examEntry.school_id || null,
      syllabus_topics: syllabus_topics || [],
      completed_topics: completed_topics || [],
      status: status || "PENDING",
      prep_start_date: prep_start_date || null,
      prep_end_date: prep_end_date || null,
      total_hours_planned: total_hours_planned || 0,
      total_hours_spent: total_hours_spent || 0,
      remarks: remarks || null,
      created_by: req.user?.id || null,
    });

    try {
      const [classData, sectionData, subjectData, staffData, examData] = await Promise.all([
        Class.findByPk(class_id, { attributes: ["class_name"] }),
        Section.findByPk(section_id, { attributes: ["sectionName"] }),
        Subject.findByPk(subject_id, { attributes: ["subject_name"] }),
        Staff.findByPk(teacher_id, { attributes: ["id", "name"] }),
        ExamsTimetable.findByPk(exam_timetable_id, { attributes: ["exam_date", "start_time", "end_time"] }),
      ]);

      const className = classData?.class_name || "N/A";
      const sectionName = sectionData?.sectionName || "N/A";
      const subjectName = subjectData?.subject_name || "N/A";
      const examDate = examEntry.exam_date || "N/A";
      const startTime = examEntry.start_time?.slice(0, 5) || "";
      const endTime = examEntry.end_time?.slice(0, 5) || "";

      const title = "📚 Exam Preparation Assigned";
      const message = `You have been assigned exam preparation duty.\nSubject: ${subjectName}\nClass: ${className} - ${sectionName}\nExam Date: ${examDate}\nTime: ${startTime} - ${endTime}`;

      if (staffData) {
        await sendNotification(req.tenantModels, {
          receiver_id: staffData.id,
          receiver_type: "STAFF",
          title,
          message,
          type: "EXAM_PREPARATION",
          priority: "HIGH",
          reference_id: newPrep.id,
          created_by: req.user?.id || null,
        });
      }
    } catch (notifErr) {
      console.error("Exam preparation notification failed:", notifErr.message);
    }

    return res.status(201).json({
      status: true,
      message: "Exam preparation added successfully",
      data: newPrep,
    });
  } catch (err) {
    console.error("Add Exam Preparation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getExamPreparations = async (req, res) => {
  try {
    const {
      class_id,
      subject_id,
      section_id,
      teacher_id,
      exam_timetable_id,
      status: qStatus,
      academicYearId: qAcademicYearId,
    } = req.query;

    const { ExamPreparation } = req.tenantModels;

    const where = {};
    if (class_id) where.class_id = class_id;
    if (subject_id) where.subject_id = subject_id;
    if (section_id) where.section_id = section_id;
    if (teacher_id) where.teacher_id = teacher_id;
    if (exam_timetable_id) where.exam_timetable_id = exam_timetable_id;
    if (qStatus) where.status = qStatus.toUpperCase();

    const ayId = qAcademicYearId || req.context?.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }

    const prepList = await ExamPreparation.findAll({
      where,
      include: [
        { model: req.tenantModels.ExamsTimetable, as: "examTimetable", attributes: ["id", "exam_date", "start_time", "end_time", "room_no"] },
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    const data = prepList.map((p) => ({
      id: p.id,
      exam_timetable_id: p.exam_timetable_id,
      syllabus_topics: p.syllabus_topics,
      completed_topics: p.completed_topics,
      status: p.status,
      prep_start_date: p.prep_start_date,
      prep_end_date: p.prep_end_date,
      total_hours_planned: p.total_hours_planned,
      total_hours_spent: p.total_hours_spent,
      remarks: p.remarks,
      examTimetable: p.examTimetable
        ? { id: p.examTimetable.id, exam_date: p.examTimetable.exam_date, start_time: p.examTimetable.start_time, end_time: p.examTimetable.end_time, room_no: p.examTimetable.room_no }
        : null,
      class: p.class ? { id: p.class.id, class_name: p.class.class_name } : null,
      section: p.section ? { id: p.section.id, sectionName: p.section.sectionName } : null,
      subject: p.subject ? { id: p.subject.id, subject_name: p.subject.subject_name } : null,
      teacher: p.teacher ? { id: p.teacher.id, name: p.teacher.name } : null,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get Exam Preparations Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getExamPreparationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Exam Preparation ID is required" });
    }

    const { ExamPreparation } = req.tenantModels;

    const prep = await ExamPreparation.findByPk(id, {
      include: [
        { model: req.tenantModels.ExamsTimetable, as: "examTimetable", attributes: ["id", "exam_date", "start_time", "end_time", "room_no"] },
        { model: req.tenantModels.Class, as: "class", attributes: ["id", "class_name"] },
        { model: req.tenantModels.Section, as: "section", attributes: ["id", "sectionName"] },
        { model: req.tenantModels.Subject, as: "subject", attributes: ["id", "subject_name"] },
        { model: req.tenantModels.Staff, as: "teacher", attributes: ["id", "name"] },
      ],
    });

    if (!prep) {
      return res.status(404).json({ status: false, message: "Exam preparation entry not found" });
    }

    return res.status(200).json({
      status: true,
      data: {
        id: prep.id,
        exam_timetable_id: prep.exam_timetable_id,
        syllabus_topics: prep.syllabus_topics,
        completed_topics: prep.completed_topics,
        status: prep.status,
        prep_start_date: prep.prep_start_date,
        prep_end_date: prep.prep_end_date,
        total_hours_planned: prep.total_hours_planned,
        total_hours_spent: prep.total_hours_spent,
        remarks: prep.remarks,
        examTimetable: prep.examTimetable
          ? { id: prep.examTimetable.id, exam_date: prep.examTimetable.exam_date, start_time: prep.examTimetable.start_time, end_time: prep.examTimetable.end_time, room_no: prep.examTimetable.room_no }
          : null,
        class: prep.class ? { id: prep.class.id, class_name: prep.class.class_name } : null,
        section: prep.section ? { id: prep.section.id, sectionName: prep.section.sectionName } : null,
        subject: prep.subject ? { id: prep.subject.id, subject_name: prep.subject.subject_name } : null,
        teacher: prep.teacher ? { id: prep.teacher.id, name: prep.teacher.name } : null,
        createdAt: prep.createdAt,
        updatedAt: prep.updatedAt,
      },
    });
  } catch (err) {
    console.error("Get Exam Preparation By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateExamPreparation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Exam Preparation ID is required" });
    }

    const { ExamPreparation } = req.tenantModels;

    const prep = await ExamPreparation.findByPk(id);

    if (!prep) {
      return res.status(404).json({ status: false, message: "Exam preparation entry not found" });
    }

    const oldStatus = prep.status;
    await prep.update(req.body);

    const newStatus = prep.status;

    if (newStatus === "COMPLETED" && oldStatus !== "COMPLETED") {
      try {
        const { Staff, Class, Section, Subject, ExamsTimetable } = req.tenantModels;
        const [staffData, classData, sectionData, subjectData, examEntry] = await Promise.all([
          Staff.findByPk(prep.teacher_id, { attributes: ["id", "name"] }),
          Class.findByPk(prep.class_id, { attributes: ["class_name"] }),
          Section.findByPk(prep.section_id, { attributes: ["sectionName"] }),
          Subject.findByPk(prep.subject_id, { attributes: ["subject_name"] }),
          ExamsTimetable.findByPk(prep.exam_timetable_id, { attributes: ["exam_date"] }),
        ]);

        if (staffData) {
          const className = classData?.class_name || "N/A";
          const sectionName = sectionData?.sectionName || "N/A";
          const subjectName = subjectData?.subject_name || "N/A";
          const examDate = examEntry?.exam_date || "N/A";

          await sendNotification(req.tenantModels, {
            receiver_id: staffData.id,
            receiver_type: "STAFF",
            title: "✅ Exam Preparation Completed",
            message: `Exam preparation for ${subjectName} (${className} - ${sectionName}) has been marked as completed.\nExam Date: ${examDate}`,
            type: "EXAM_PREPARATION",
            priority: "MEDIUM",
            reference_id: prep.id,
            created_by: req.user?.id || null,
          });
        }
      } catch (notifErr) {
        console.error("Completion notification failed:", notifErr.message);
      }
    }

    if (req.body.status && newStatus !== oldStatus && newStatus !== "COMPLETED") {
      try {
        const { Staff, Class, Section, Subject } = req.tenantModels;
        const [staffData, classData, sectionData, subjectData] = await Promise.all([
          Staff.findByPk(prep.teacher_id, { attributes: ["id", "name"] }),
          Class.findByPk(prep.class_id, { attributes: ["class_name"] }),
          Section.findByPk(prep.section_id, { attributes: ["sectionName"] }),
          Subject.findByPk(prep.subject_id, { attributes: ["subject_name"] }),
        ]);

        if (staffData) {
          const className = classData?.class_name || "N/A";
          const sectionName = sectionData?.sectionName || "N/A";
          const subjectName = subjectData?.subject_name || "N/A";

          const statusMessages = {
            IN_PROGRESS: "started",
            PENDING: "reset to pending",
          };

          await sendNotification(req.tenantModels, {
            receiver_id: staffData.id,
            receiver_type: "STAFF",
            title: "📝 Exam Preparation Updated",
            message: `Exam preparation for ${subjectName} (${className} - ${sectionName}) has been ${statusMessages[newStatus] || "updated"} to ${newStatus}.`,
            type: "EXAM_PREPARATION",
            priority: "MEDIUM",
            reference_id: prep.id,
            created_by: req.user?.id || null,
          });
        }
      } catch (notifErr) {
        console.error("Status update notification failed:", notifErr.message);
      }
    }

    return res.status(200).json({
      status: true,
      message: "Exam preparation updated successfully",
      data: prep,
    });
  } catch (err) {
    console.error("Update Exam Preparation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteExamPreparation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Exam Preparation ID is required" });
    }

    const { ExamPreparation } = req.tenantModels;

    const prep = await ExamPreparation.findByPk(id);

    if (!prep) {
      return res.status(404).json({ status: false, message: "Exam preparation entry not found" });
    }

    await prep.destroy();

    return res.status(200).json({
      status: true,
      message: "Exam preparation deleted successfully",
    });
  } catch (err) {
    console.error("Delete Exam Preparation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.addExamPreparationBulk = async (req, res) => {
  try {
    let { examPreparations } = req.body || {};

    const { ExamPreparation, ExamsTimetable } = req.tenantModels;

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
        .filter(row => row.exam_timetable_id && row.subject_id && row.class_id && row.section_id && row.teacher_id && row.academicYearId)
        .map(row => ({
          exam_timetable_id: String(row.exam_timetable_id).trim(),
          subject_id: String(row.subject_id).trim(),
          class_id: String(row.class_id).trim(),
          section_id: String(row.section_id).trim(),
          teacher_id: String(row.teacher_id).trim(),
          academicYearId: String(row.academicYearId).trim(),
          syllabus_topics: row.syllabus_topics ? (typeof row.syllabus_topics === "string" ? row.syllabus_topics.split(",").map(t => t.trim()) : row.syllabus_topics) : [],
          completed_topics: row.completed_topics ? (typeof row.completed_topics === "string" ? row.completed_topics.split(",").map(t => t.trim()) : row.completed_topics) : [],
          status: row.status ? String(row.status).trim().toUpperCase() : "PENDING",
          prep_start_date: row.prep_start_date ? String(row.prep_start_date).trim() : null,
          prep_end_date: row.prep_end_date ? String(row.prep_end_date).trim() : null,
          total_hours_planned: row.total_hours_planned ? parseFloat(row.total_hours_planned) : 0,
          total_hours_spent: row.total_hours_spent ? parseFloat(row.total_hours_spent) : 0,
          remarks: row.remarks ? String(row.remarks).trim() : null,
          created_by: req.user?.id || null,
        }));
      entries.push(...excelEntries);
    }

    if (Array.isArray(examPreparations)) {
      const manualEntries = examPreparations
        .filter(e => e.exam_timetable_id && e.subject_id && e.class_id && e.section_id && e.teacher_id && e.academicYearId)
        .map(e => ({
          exam_timetable_id: e.exam_timetable_id.trim(),
          subject_id: e.subject_id.trim(),
          class_id: e.class_id.trim(),
          section_id: e.section_id.trim(),
          teacher_id: e.teacher_id.trim(),
          academicYearId: e.academicYearId.trim(),
          syllabus_topics: e.syllabus_topics || [],
          completed_topics: e.completed_topics || [],
          status: e.status ? e.status.toUpperCase() : "PENDING",
          prep_start_date: e.prep_start_date || null,
          prep_end_date: e.prep_end_date || null,
          total_hours_planned: e.total_hours_planned || 0,
          total_hours_spent: e.total_hours_spent || 0,
          remarks: e.remarks || null,
          created_by: req.user?.id || null,
        }));
      entries.push(...manualEntries);
    }

    if (!entries.length) {
      return res.status(400).json({
        status: false,
        message: "No valid exam preparation data provided. Each entry needs exam_timetable_id, subject_id, class_id, section_id, teacher_id, and academicYearId.",
      });
    }

    const seen = new Set();
    entries = entries.filter(e => {
      const key = `${e.exam_timetable_id}|${e.subject_id}|${e.class_id}|${e.section_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const lookupKeys = entries.map(e => ({
      exam_timetable_id: e.exam_timetable_id,
      subject_id: e.subject_id,
      class_id: e.class_id,
      section_id: e.section_id,
    }));

    const existingRecords = await ExamPreparation.findAll({
      where: {
        [Op.or]: lookupKeys,
      },
      attributes: ["exam_timetable_id", "subject_id", "class_id", "section_id"],
      raw: true,
    });

    const conflictKeys = new Set(
      existingRecords.map(r => `${r.exam_timetable_id}|${r.subject_id}|${r.class_id}|${r.section_id}`)
    );

    const newEntries = entries.filter(e =>
      !conflictKeys.has(`${e.exam_timetable_id}|${e.subject_id}|${e.class_id}|${e.section_id}`)
    );

    const skippedCount = entries.length - newEntries.length;

    if (!newEntries.length) {
      return res.status(200).json({
        status: true,
        message: `All ${skippedCount} exam preparation entry(ies) already exist.`,
        inserted: 0,
        skipped: skippedCount,
      });
    }

    const created = await ExamPreparation.bulkCreate(newEntries);

    return res.status(201).json({
      status: true,
      message: `${created.length} exam preparation entry(ies) added successfully.`,
      inserted: created.length,
      skipped: skippedCount,
      data: created,
    });
  } catch (err) {
    console.error("Bulk Add Exam Preparation Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error", error: err.message });
  }
};

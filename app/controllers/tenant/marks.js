const { Op } = require("sequelize");
const { sendNotification } = require("../../../services/notification.service");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Send result published notifications to student and linked parent(s).
 * Non-blocking: failures are logged but never thrown.
 */
async function sendResultNotifications(tenantModels, { studentId, studentName, examName, examId, academicYearId, marks }) {
  if (!studentId || !uuidRegex.test(String(studentId))) {
    console.error("sendResultNotifications: SKIPPING — invalid studentId:", studentId);
    return { student_sent: false, parent_sent: false };
  }

  try {
    const { Student, ParentStudent } = tenantModels;

    const student = await Student.findByPk(studentId, {
      attributes: ["id", "first_name", "last_name", "parentId"],
    });
    if (!student) return;

    const name = studentName || `${student.first_name || ""} ${student.last_name || ""}`.trim() || "Student";

    const fcmData = {
      type: "EXAM_RESULT_PUBLISHED",
      student_id: String(studentId),
      exam_id: String(examId || ""),
      academic_year_id: String(academicYearId || ""),
      reference_id: String(marks?.[0]?.id || ""),
      click_action: "RESULT_DETAILS",
    };

    // Send to student (only if valid UUID)
    if (uuidRegex.test(studentId)) {
      try {
        await sendNotification(tenantModels, {
          receiver_id: studentId,
          receiver_type: "STUDENT",
          title: "📊 Exam Results Published",
          message: `Your ${examName || "exam"} results have been published. Check your report card.`,
          type: "EXAM_RESULT_PUBLISHED",
          priority: "HIGH",
          reference_type: "MARK",
          reference_id: marks?.[0]?.id || null,
          created_by: null,
          data: fcmData,
        });
      } catch (e) {
        console.error("publishResults student notification failed (non-blocking):", e.message);
      }
    } else {
      console.error("publishResults: skipping student notification — invalid UUID:", studentId);
    }

  // Collect parent IDs
  const parentIds = new Set();
  if (student.parentId && uuidRegex.test(student.parentId)) parentIds.add(student.parentId);
  if (ParentStudent) {
    try {
      const links = await ParentStudent.findAll({ where: { studentId }, attributes: ["parentId"] });
      links.forEach(l => { if (l.parentId && uuidRegex.test(l.parentId)) parentIds.add(l.parentId); });
    } catch (e) {
      console.error("publishResults ParentStudent lookup failed (non-blocking):", e.message);
    }
  }

  // Send to each parent
  for (const parentId of parentIds) {
    try {
      await sendNotification(tenantModels, {
        receiver_id: parentId,
        receiver_type: "PARENT",
        title: "📊 Student Exam Results Published",
        message: `${name}'s ${examName || "exam"} results have been published. Check the report card.`,
        type: "EXAM_RESULT_PUBLISHED",
        priority: "HIGH",
        reference_type: "MARK",
        reference_id: marks?.[0]?.id || null,
        created_by: null,
          data: fcmData,
        });
      } catch (e) {
        console.error("publishResults parent notification failed (non-blocking):", e.message);
      }
    }
  } catch (err) {
    console.error("sendResultNotifications failed (non-blocking):", err.message);
  }
}

exports.addMark = async (req, res) => {
  try {
    const {
      student_id,
      exam_id,
      rollNumber,
      academicYearId,
      subject_id,
      class_id,
      section_id,
      marks_obtained,
      max_marks,
      grade,
      remarks,
      is_absent,
      school_code,
    } = req.body;

    if (!student_id || !exam_id || !subject_id || marks_obtained === undefined || !max_marks || !school_code) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    if (marks_obtained > max_marks) {
      return res.status(400).json({
        status: false,
        message: "Marks obtained cannot exceed max marks",
      });
    }

    const { Mark } = req.tenantModels;

    const existing = await Mark.findOne({
      where: {
        student_id,
        exam_id,
        subject_id,
      },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Mark already exists for this student, exam, and subject",
      });
    }

    const newMark = await Mark.create({
      student_id,
      exam_id,
      rollNumber,
      academicYearId,
      subject_id,
      class_id,
      section_id,
      marks_obtained,
      max_marks,
      grade,
      remarks,
      is_absent: is_absent || false,
      is_published: false,
      school_code,
    });

    return res.status(201).json({
      status: true,
      message: "Mark added successfully",
      data: newMark,
    });
  } catch (err) {
    console.error("Add Mark Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getMarks = async (req, res) => {
  try {
    let { exam_id, class_id, section_id, subject_id } = req.query;

    exam_id = exam_id?.trim();
    class_id = class_id?.trim();
    section_id = section_id?.trim();
    subject_id = subject_id?.trim();

    if (!exam_id || !class_id || !section_id || !subject_id) {
      return res.status(400).json({
        status: false,
        message: "exam_id, class_id, section_id and subject_id are required",
      });
    }

    const { Mark, Exam, Class, Section, Subject, Student, ExamsTimetable, AcademicYear } = req.tenantModels;

    const [exam, classData, sectionData, subjectData, timetable] = await Promise.all([
      Exam.findByPk(exam_id, { attributes: ["id", "exam_name", "academicYearId"] }),
      Class.findByPk(class_id, { attributes: ["id", "class_name"] }),
      Section.findByPk(section_id, { attributes: ["id", "sectionName"] }),
      Subject.findByPk(subject_id, { attributes: ["id", "subject_name"] }),
      ExamsTimetable.findOne({
        where: { examnameid: exam_id, class_id, section_id, subject_id },
        attributes: ["exam_date"],
      }),
    ]);

    const academicYear = exam ? await AcademicYear.findByPk(exam.academicYearId, { attributes: ["id", "yearName"] }) : null;

    const marksWhere = { exam_id, class_id, section_id, subject_id };

    const [marks, totalStudents] = await Promise.all([
      Mark.findAll({ where: marksWhere, attributes: ["marks_obtained", "is_published"] }),
      Student.count({
        where: { class_id, sectionId: section_id, academicYearId: exam?.academicYearId || null },
      }),
    ]);

    const marksEntered = marks.length;
    const totalMarks = marks.reduce((sum, m) => sum + Number(m.marks_obtained), 0);
    const averageMarks = marksEntered > 0 ? Math.round((totalMarks / marksEntered) * 10) / 10 : 0;
    const completionPercentage = totalStudents > 0 ? Math.round((marksEntered / totalStudents) * 1000) / 10 : 0;

    const publishedCount = marks.filter((m) => m.is_published).length;

    let status;
    if (marksEntered === 0) {
      status = "NOT_PUBLISHED";
    } else if (publishedCount === marksEntered) {
      status = "PUBLISHED";
    } else {
      status = "PARTIALLY_PUBLISHED";
    }

    const report = {
      id: `rep_${exam_id?.slice(0, 8) || "001"}`,
      examName: exam?.exam_name || null,
      academicYear: academicYear?.yearName || null,
      className: classData?.class_name || null,
      subjectName: subjectData?.subject_name || null,
      examDate: timetable?.exam_date || null,
      marksEntered,
      totalStudents,
      averageMarks,
      completionPercentage,
      status,
    };

    return res.status(200).json({
      status: true,
      count: 1,
      data: [report],
    });
  } catch (err) {
    console.error("Get Marks Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getMarkById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Mark ID is required",
      });
    }

    const { Mark } = req.tenantModels;

    const mark = await Mark.findByPk(id);

    if (!mark) {
      return res.status(404).json({
        status: false,
        message: "Mark not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: mark,
    });
  } catch (err) {
    console.error("Get Mark Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateMark = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Mark ID is required",
      });
    }

    const { Mark } = req.tenantModels;

    const mark = await Mark.findByPk(id);

    if (!mark) {
      return res.status(404).json({
        status: false,
        message: "Mark not found",
      });
    }

    if (req.body.marks_obtained !== undefined && req.body.max_marks !== undefined) {
      if (req.body.marks_obtained > req.body.max_marks) {
        return res.status(400).json({
          status: false,
          message: "Marks obtained cannot exceed max marks",
        });
      }
    } else if (req.body.marks_obtained !== undefined && mark.max_marks) {
      if (req.body.marks_obtained > mark.max_marks) {
        return res.status(400).json({
          status: false,
          message: "Marks obtained cannot exceed max marks",
        });
      }
    }

    await mark.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Mark updated successfully",
      data: mark,
    });
  } catch (err) {
    console.error("Update Mark Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteMark = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Mark ID is required",
      });
    }

    const { Mark } = req.tenantModels;

    const mark = await Mark.findByPk(id);

    if (!mark) {
      return res.status(404).json({
        status: false,
        message: "Mark not found",
      });
    }

    await mark.destroy();

    return res.status(200).json({
      status: true,
      message: "Mark deleted successfully",
    });
  } catch (err) {
    console.error("Delete Mark Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addBulkMarks = async (req, res) => {
  try {
    const { marks, school_code } = req.body;

    if (!marks || !Array.isArray(marks) || marks.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Marks array is required",
      });
    }

    if (!school_code) {
      return res.status(400).json({
        status: false,
        message: "school_code is required",
      });
    }

    const { Mark } = req.tenantModels;

    const created = [];
    const errors = [];

    for (const markData of marks) {
      try {
        const { student_id, exam_id, rollNumber, academicYearId, subject_id, class_id, section_id, marks_obtained, max_marks, grade, remarks, is_absent } = markData;

        if (!student_id || !exam_id || !subject_id || marks_obtained === undefined || max_marks === undefined) {
          errors.push({ data: markData, error: "Missing required fields" });
          continue;
        }

        const existing = await Mark.findOne({
          where: { student_id, exam_id, subject_id },
        });

        if (existing) {
          errors.push({ data: markData, error: "Mark already exists" });
          continue;
        }

        const newMark = await Mark.create({
          student_id,
          exam_id: exam_id.trim(),
          subject_id: subject_id.trim(),
          rollNumber,
          academicYearId: academicYearId ? academicYearId.trim() : null,
          class_id: class_id ? class_id.trim() : null,
          section_id: section_id ? section_id.trim() : null,
          marks_obtained,
          max_marks,
          grade,
          remarks,
          is_absent: is_absent || false,
          school_code,
        });

        created.push(newMark);
      } catch (err) {
        errors.push({ data: markData, error: err.message });
      }
    }

    const allFailed = created.length === 0;

    return res.status(allFailed ? 400 : 201).json({
      status: !allFailed,
      message: allFailed ? "Failed to add marks" : `Successfully added ${created.length} marks`,
      data: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Add Bulk Marks Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudentsBySubject = async (req, res) => {
  try {
    let { class_id, section_id, subject_id, exam_id, academicYearId } = req.query;

    if (!class_id || !section_id || !subject_id || !academicYearId) {
      return res.status(400).json({
        status: false,
        message: "class_id, section_id, subject_id and academicYearId are required",
      });
    }

    class_id = class_id.trim();
    section_id = section_id.trim();
    subject_id = subject_id.trim();
    academicYearId = academicYearId.trim();

    if (!uuidRegex.test(academicYearId)) {
      return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
    }

    const { Student, Subject } = req.tenantModels;

    const subject = await Subject.findByPk(subject_id, {
      attributes: ["id", "subject_name"],
    });

    const students = await Student.findAll({
      where: {
        class_id,
        sectionId: section_id,
        academicYearId,
      },
      attributes: [
        "id",
        "admission_number",
        ["roll_number", "rollNumber"],
        "first_name",
        "last_name",
        "class_id",
        ["sectionId", "section_id"],
      ],
      include: [
        {
          model: req.tenantModels.Class,
          as: "classDetail",
          attributes: ["id", "class_name"],
        },
        {
          model: req.tenantModels.Section,
          as: "sectionDetail",
          attributes: ["id", "sectionName"],
        },
      ],
      order: [["roll_number", "ASC"]],
    });

    const data = students.map((s) => {
      const plain = s.get({ plain: true });
      return {
        student_id: plain.id,
        admission_number: plain.admission_number,
        rollNumber: plain.rollNumber,
        student_name: `${plain.first_name} ${plain.last_name || ""}`.trim(),
        class: plain.classDetail
          ? { id: plain.classDetail.id, name: plain.classDetail.class_name }
          : null,
        section: plain.sectionDetail
          ? { id: plain.sectionDetail.id, name: plain.sectionDetail.sectionName }
          : null,
        subject: subject
          ? { id: subject.id, name: subject.subject_name }
          : { id: subject_id, name: null },
        exam_id: exam_id || null,
      };
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Students By Subject Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};


exports.getMarksByStudentId = async (req, res) => {
  try {
    let { student_id, exam_id } = req.query;

    if (!student_id) {
      return res.status(400).json({
        status: false,
        message: "student_id is required",
      });
    }

    student_id = student_id.trim();
    if (exam_id) {
      exam_id = exam_id.trim();
    }

    const {
      Mark,
      Student,
      Exam,
      Subject,
      Class,
      Section,
      AcademicYear,
    } = req.tenantModels;

    // Only fetch published results
    const whereClause = {
      student_id,
      is_published: true,
    };

    if (exam_id) {
      whereClause.exam_id = exam_id;
    }

    const marks = await Mark.findAll({
      where: whereClause,
      include: [
        {
          model: Student,
          as: "student",
          attributes: [
            "id",
            "first_name",
            "last_name",
            "roll_number",
          ],
          required: false,
        },
        {
          model: Exam,
          as: "exam",
          attributes: ["id", "exam_name"],
          required: false,
        },
        {
          model: Subject,
          as: "subject",
          attributes: ["id", "subject_name"],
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
          model: AcademicYear,
          as: "academicYear",
          attributes: ["id", "yearName"],
          required: false,
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    if (marks.length === 0) {
      return res.status(404).json({
        status: false,
        message: "Results have not been published yet.",
      });
    }

    const data = marks.map((mark) => {
      const m = mark.get({ plain: true });

      return {
        id: m.id,

        student_id: m.student_id,
        student_name: m.student
          ? `${m.student.first_name} ${m.student.last_name || ""}`.trim()
          : null,
        roll_number: m.student?.roll_number || null,

        exam_id: m.exam_id,
        exam_name: m.exam?.exam_name || null,

        subject_id: m.subject_id,
        subject_name: m.subject?.subject_name || null,

        class_id: m.class_id,
        class_name: m.class?.class_name || null,

        section_id: m.section_id,
        section_name: m.section?.sectionName || null,

        academicYearId: m.academicYearId,
        academic_year: m.academicYear?.yearName || null,

        marks_obtained: m.marks_obtained,
        max_marks: m.max_marks,
        grade: m.grade,
        remarks: m.remarks,
        is_absent: m.is_absent,
        is_published: m.is_published,
        published_at: m.published_at,
      };
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Marks By Student ID Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
/**
 * Publish exam results across four modes:
 *   STUDENT          – single student
 *   CLASS_SECTION    – all students in a class + section
 *   CLASS            – all sections of a class
 *   ENTIRE_EXAM      – every student with marks in the exam
 */
exports.publishResults = async (req, res) => {
  try {
    const { student_id, exam_id, academicYearId, class_id, section_id } = req.body;

    // ── Validate required fields ──────────────────────────────────
    if (!exam_id) {
      return res.status(400).json({ status: false, message: "exam_id is required" });
    }
    if (!academicYearId) {
      return res.status(400).json({ status: false, message: "academicYearId is required" });
    }

    // ── Validate UUID formats ─────────────────────────────────────
    if (!uuidRegex.test(exam_id)) {
      return res.status(400).json({ status: false, message: "Invalid exam_id format" });
    }
    if (!uuidRegex.test(academicYearId)) {
      return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
    }
    if (student_id && !uuidRegex.test(student_id)) {
      return res.status(400).json({ status: false, message: "Invalid student_id format" });
    }
    if (class_id && !uuidRegex.test(class_id)) {
      return res.status(400).json({ status: false, message: "Invalid class_id format" });
    }
    if (section_id && !uuidRegex.test(section_id)) {
      return res.status(400).json({ status: false, message: "Invalid section_id format" });
    }

    const { Student, Mark, Exam, AcademicYear } = req.tenantModels;

    // ── Detect publish type ───────────────────────────────────────
    let publish_type;
    if (student_id) {
      publish_type = "STUDENT";
    } else if (class_id && section_id) {
      publish_type = "CLASS_SECTION";
    } else if (class_id) {
      publish_type = "CLASS";
    } else {
      publish_type = "ENTIRE_EXAM";
    }

    // ── Fetch exam & academic year ────────────────────────────────
    const [exam, academicYear] = await Promise.all([
      Exam.findByPk(exam_id, { attributes: ["id", "exam_name"] }),
      AcademicYear.findByPk(academicYearId, { attributes: ["id", "yearName"] }),
    ]);

    if (!exam) {
      return res.status(404).json({ status: false, message: "Exam not found" });
    }

    // ── Fetch students & marks ────────────────────────────────────
    let students;
    let allMarks;

    if (publish_type === "ENTIRE_EXAM") {
      // Find every mark for this exam first, then resolve students
      allMarks = await Mark.findAll({
        where: { exam_id, academicYearId },
        attributes: ["id", "student_id", "is_published"],
        raw: true,
      });

      const studentIdsWithMarks = [...new Set(allMarks.map((m) => m.student_id))];

      if (studentIdsWithMarks.length === 0) {
        return res.status(404).json({ status: false, message: "No marks found for this exam." });
      }

      students = await Student.findAll({
        where: { id: { [Op.in]: studentIdsWithMarks } },
        attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
        raw: true,
      });
    } else {
      const studentWhere = {};
      if (student_id) {
        studentWhere.id = student_id;
      } else {
        studentWhere.academicYearId = academicYearId;
        if (class_id) studentWhere.class_id = class_id;
        if (section_id) studentWhere.sectionId = section_id;
      }

      students = await Student.findAll({
        where: studentWhere,
        attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
        raw: true,
      });

      if (students.length === 0) {
        return res.status(404).json({
          status: false,
          message: student_id ? "Student not found" : "No students found matching the given filters.",
        });
      }

      const studentIds = students.map((s) => s.id);

      allMarks = await Mark.findAll({
        where: {
          student_id: { [Op.in]: studentIds },
          exam_id,
          academicYearId,
        },
        attributes: ["id", "student_id", "is_published"],
        raw: true,
      });
    }

    // ── Group marks by student_id ─────────────────────────────────
    const marksByStudent = {};
    for (const mark of allMarks) {
      if (!marksByStudent[mark.student_id]) {
        marksByStudent[mark.student_id] = [];
      }
      marksByStudent[mark.student_id].push(mark);
    }

    // ── Process each student ──────────────────────────────────────
    const publishedAt = new Date();
    const markIdsToUpdate = [];
    const publishedStudentsList = [];
    const studentIdsToNotify = [];

    let publishedStudents = 0;
    let skippedStudents = 0;

    for (const student of students) {
      const studentMarks = marksByStudent[student.id];

      if (!studentMarks || studentMarks.length === 0) {
        skippedStudents++;
        continue;
      }

      if (studentMarks.every((m) => m.is_published)) {
        skippedStudents++;
        continue;
      }

      const unpublishedIds = studentMarks
        .filter((m) => !m.is_published)
        .map((m) => m.id);

      markIdsToUpdate.push(...unpublishedIds);
      publishedStudents++;
      studentIdsToNotify.push(student.id);

      publishedStudentsList.push({
        student_id: student.id,
        student_name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
        class_id: student.class_id,
        section_id: student.sectionId,
        total_subjects: studentMarks.length,
        published: true,
        published_at: publishedAt,
        student_notification_sent: false,
        parent_notification_sent: false,
      });
    }

    // ── Bulk update marks ─────────────────────────────────────────
    let totalMarksPublished = 0;
    if (markIdsToUpdate.length > 0) {
      const [updatedCount] = await Mark.update(
        { is_published: true, published_at: publishedAt },
        { where: { id: { [Op.in]: markIdsToUpdate } } }
      );
      totalMarksPublished = updatedCount;
    }

    // ── Send notifications (non-blocking per student) ─────────────
    let studentNotificationsSent = 0;
    let parentNotificationsSent = 0;

    for (const studentId of studentIdsToNotify) {
      try {
        const entry = publishedStudentsList.find((s) => s.student_id === studentId);

        await sendResultNotifications(req.tenantModels, {
          studentId,
          studentName: entry?.student_name,
          examName: exam.exam_name,
          examId: exam_id,
          academicYearId,
          marks: marksByStudent[studentId].map((m) => ({
            ...m,
            is_published: true,
            published_at: publishedAt,
          })),
        });

        studentNotificationsSent++;
        parentNotificationsSent++;

        if (entry) {
          entry.student_notification_sent = true;
          entry.parent_notification_sent = true;
        }
      } catch (e) {
        console.error("publishResults notification failed for student", studentId, ":", e.message);
      }
    }

    // ── Build filters for response ────────────────────────────────
    const filters = {};
    if (student_id) filters.student_id = student_id;
    if (class_id) filters.class_id = class_id;
    if (section_id) filters.section_id = section_id;

    // ── Response ──────────────────────────────────────────────────
    return res.status(200).json({
      status: true,
      message: "Results published successfully.",
      data: {
        publish_type,
        exam: { id: exam.id, exam_name: exam.exam_name },
        academic_year: academicYear
          ? { id: academicYear.id, yearName: academicYear.yearName }
          : null,
        ...(Object.keys(filters).length > 0 && { filters }),
        summary: {
          total_students: students.length,
          students_published: publishedStudents,
          students_skipped: skippedStudents,
          total_marks_published: totalMarksPublished,
        },
        notifications: {
          student_notifications_sent: studentNotificationsSent,
          parent_notifications_sent: parentNotificationsSent,
        },
        published_at: publishedAt,
        students: publishedStudentsList,
      },
    });
  } catch (err) {
    console.error("Publish Results Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
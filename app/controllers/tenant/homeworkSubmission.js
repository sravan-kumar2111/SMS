const { Op } = require("sequelize");
const path = require("path");
const { notifyTeacherOfSubmission } = require("../../../utils/homeworkSubmissionNotifier");

exports.createHomeworkSubmission = async (req, res) => {
  try {
    const { homework_id, student_id, submission_date, remarks } = req.body;

    if (!homework_id || !student_id || !submission_date) {
      return res.status(400).json({
        status: false,
        message: "homework_id, student_id and submission_date are required",
      });
    }

    const { HomeworkSubmission } = req.tenantModels;

    const existing = await HomeworkSubmission.findOne({
      where: { homework_id, student_id },
    });

    if (existing) {
      return res.status(409).json({
        status: false,
        message: "Submission already exists for this homework and student",
      });
    }

    let attachments = [];
    if (req.files && req.files.length > 0) {
      attachments = req.files.map((file) => ({
        originalName: file.originalname,
        fileName: file.filename,
        filePath: file.path,
        mimeType: file.mimetype,
        size: file.size,
      }));
    }

    const submission = await HomeworkSubmission.create({
      homework_id,
      student_id,
      submission_date,
      attachments,
      remarks,
      status: "submitted",
    });

    // Fire-and-forget: notify the assigned teacher + submitting student via FCM.
    // Notification failures must not affect the submission response.
    notifyTeacherOfSubmission(req.tenantModels, submission, req.user).catch((err) =>
      console.error("HomeworkSubmission notification fallback error:", err.message)
    );

    return res.status(201).json({
      status: true,
      message: "Homework submitted successfully",
      data: submission,
    });
  } catch (err) {
    console.error("Create Homework Submission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllHomeworkSubmissions = async (req, res) => {
  try {
    const { homework_id, student_id } = req.query;

    const { HomeworkSubmission } = req.tenantModels;

    const where = {};
    if (homework_id) where.homework_id = homework_id;
    if (student_id) where.student_id = student_id;

    const submissions = await HomeworkSubmission.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: submissions.length,
      data: submissions,
    });
  } catch (err) {
    console.error("Get All Homework Submissions Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getHomeworkSubmissionById = async (req, res) => {
  try {
    const { id } = req.params;

    const { HomeworkSubmission } = req.tenantModels;

    const submission = await HomeworkSubmission.findByPk(id);

    if (!submission) {
      return res.status(404).json({
        status: false,
        message: "Homework submission not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: submission,
    });
  } catch (err) {
    console.error("Get Homework Submission By Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSubmissionsByHomeworkId = async (req, res) => {
  try {
    const homeworkId = req.params.homeworkId?.trim();

    if (!homeworkId) {
      return res.status(400).json({
        status: false,
        message: "homeworkId is required",
      });
    }

    const { HomeworkSubmission, Homework, Student } = req.tenantModels;

    const homework = await Homework.findByPk(homeworkId, {
      attributes: ["id", "title", "class_id", "section_id"],
    });

    if (!homework) {
      return res.status(404).json({
        status: false,
        message: "Homework not found",
      });
    }

    const [students, submissions] = await Promise.all([
      Student.findAll({
        where: { class_id: homework.class_id, sectionId: homework.section_id },
        attributes: ["id", "first_name", "last_name", "roll_number"],
        order: [["roll_number", "ASC"]],
      }),
      HomeworkSubmission.findAll({
        where: { homework_id: homeworkId },
        attributes: ["id", "student_id", "submission_date", "remarks", "attachments", "createdAt"],
      }),
    ]);

    const submittedStudentIds = new Set(submissions.map((s) => s.student_id));
    const submissionMap = {};
    for (const sub of submissions) {
      submissionMap[sub.student_id] = sub;
    }

    const data = students.map((student) => {
      const sub = submissionMap[student.id];
      const firstAttachment = sub && Array.isArray(sub.attachments) && sub.attachments.length > 0 ? sub.attachments[0] : null;

      return {
        student_id: student.id,
        student_name: [student.first_name, student.last_name].filter(Boolean).join(" ") || null,
        roll_number: student.roll_number,
        status: submittedStudentIds.has(student.id) ? "submitted" : "not submitted",
        submission_id: sub?.id || null,
        submission_date: sub?.submission_date || null,
        remarks: sub?.remarks || null,
        file_url: firstAttachment ? firstAttachment.filePath || firstAttachment.fileName : null,
        submittedAt: sub?.createdAt || null,
      };
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      homework: {
        id: homework.id,
        title: homework.title,
      },
      data,
    });
  } catch (err) {
    console.error("Get Submissions By Homework Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSubmissionsByStudentId = async (req, res) => {
  try {
    const { studentId } = req.params;

    const { HomeworkSubmission } = req.tenantModels;

    const submissions = await HomeworkSubmission.findAll({
      where: { student_id: studentId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: submissions.length,
      data: submissions,
    });
  } catch (err) {
    console.error("Get Submissions By Student Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateHomeworkSubmission = async (req, res) => {
  try {
    const { id } = req.params;

    const { HomeworkSubmission } = req.tenantModels;

    const submission = await HomeworkSubmission.findByPk(id);

    if (!submission) {
      return res.status(404).json({
        status: false,
        message: "Homework submission not found",
      });
    }

    const updateData = {};

    if (req.body.submission_date) updateData.submission_date = req.body.submission_date;
    if (req.body.remarks !== undefined) updateData.remarks = req.body.remarks;
    if (req.body.status) updateData.status = req.body.status;

    if (req.files && req.files.length > 0) {
      const newAttachments = req.files.map((file) => ({
        originalName: file.originalname,
        fileName: file.filename,
        filePath: file.path,
        mimeType: file.mimetype,
        size: file.size,
      }));

      const existingAttachments = submission.attachments || [];
      updateData.attachments = [...existingAttachments, ...newAttachments];
    }

    await submission.update(updateData);

    return res.status(200).json({
      status: true,
      message: "Homework submission updated successfully",
      data: submission,
    });
  } catch (err) {
    console.error("Update Homework Submission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteHomeworkSubmission = async (req, res) => {
  try {
    const { id } = req.params;

    const { HomeworkSubmission } = req.tenantModels;

    const submission = await HomeworkSubmission.findByPk(id);

    if (!submission) {
      return res.status(404).json({
        status: false,
        message: "Homework submission not found",
      });
    }

    await submission.destroy();

    return res.status(200).json({
      status: true,
      message: "Homework submission deleted successfully",
    });
  } catch (err) {
    console.error("Delete Homework Submission Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

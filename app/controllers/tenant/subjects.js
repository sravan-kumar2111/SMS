const { Op } = require("sequelize");
const XLSX = require("xlsx");
const fs = require("fs");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addSubject = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const { subject_name, class_id, teacher_id, academicYearId: bodyAcademicYearId, sectionid } = req.body;

    const academicYearId = bodyAcademicYearId || req.context.academicYearId;

    if (!subject_name) {
      return res.status(400).json({ status: false, message: "subject_name is required" });
    }
    if (!class_id) {
      return res.status(400).json({ status: false, message: "class_id is required" });
    }
    if (!teacher_id) {
      return res.status(400).json({ status: false, message: "teacher_id is required" });
    }
    if (!academicYearId) {
      return res.status(400).json({ status: false, message: "academicYearId is required" });
    }
    if (!sectionid) {
      return res.status(400).json({ status: false, message: "sectionid is required" });
    }

    const { Subject } = req.tenantModels;

    const existing = await Subject.findOne({
      where: { subject_name, class_id, academicYearId, sectionid },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Subject with this name already exists in this class and section",
      });
    }

    const subject = await Subject.create({
      subject_name, class_id, teacher_id, academicYearId, sectionid,
    });

    return res.status(201).json({
      status: true,
      message: "Subject added successfully",
      data: subject,
    });
  } catch (err) {
    console.error("Add Subject Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addSubjectsBulk = async (req, res) => {
  try {
    let { subjects } = req.body || {};

    const { Subject } = req.tenantModels;

    let subjectList = [];

    if (req.file) {
      const filePath = req.file.path;
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      fs.unlinkSync(filePath);

      const excelSubjects = data
        .filter(row => row.subject_name && row.class_id && row.teacher_id && row.academicYearId && row.sectionid)
        .map(row => ({
          subject_name: String(row.subject_name).trim(),
          class_id: String(row.class_id).trim(),
          teacher_id: String(row.teacher_id).trim(),
          academicYearId: String(row.academicYearId).trim(),
          sectionid: String(row.sectionid).trim(),
        }));

      subjectList.push(...excelSubjects);
    }

    if (Array.isArray(subjects)) {
      const manualSubjects = subjects
        .filter(s => s.subject_name && s.class_id && s.teacher_id && s.academicYearId && s.sectionid)
        .map(s => ({
          subject_name: s.subject_name.trim(),
          class_id: s.class_id.trim(),
          teacher_id: s.teacher_id.trim(),
          academicYearId: s.academicYearId.trim(),
          sectionid: s.sectionid.trim(),
        }));

      subjectList.push(...manualSubjects);
    }

    if (!subjectList.length) {
      return res.status(400).json({
        status: false,
        message: "No valid subject data provided. Each row needs subject_name, class_id, teacher_id, academicYearId, and sectionid.",
      });
    }

    const totalBeforeDedup = subjectList.length;

    const seen = new Set();
    subjectList = subjectList.filter(s => {
      const key = `${s.subject_name}|${s.class_id}|${s.sectionid}|${s.academicYearId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const skippedInBatch = totalBeforeDedup - subjectList.length;

    const orConditions = subjectList.map(s => ({
      subject_name: s.subject_name,
      class_id: s.class_id,
      academicYearId: s.academicYearId,
      sectionid: s.sectionid,
    }));

    const existingRecords = await Subject.findAll({
      attributes: ["subject_name", "class_id", "academicYearId", "sectionid"],
      where: { [Op.or]: orConditions },
      raw: true,
    });

    const existingKeys = new Set(
      existingRecords.map(r => `${r.subject_name}|${r.class_id}|${r.sectionid}|${r.academicYearId}`)
    );

    const newSubjects = subjectList.filter(
      s => !existingKeys.has(`${s.subject_name}|${s.class_id}|${s.sectionid}|${s.academicYearId}`)
    );

    const skippedInDb = subjectList.length - newSubjects.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    if (!newSubjects.length) {
      return res.status(200).json({
        status: true,
        message: `All ${totalSkipped} subject record(s) already exist.`,
        inserted: 0,
        skipped: totalSkipped,
      });
    }

    const createdSubjects = await Subject.bulkCreate(newSubjects);

    return res.status(201).json({
      status: true,
      message: `${createdSubjects.length} subject(s) added successfully.`,
      inserted: createdSubjects.length,
      skipped: totalSkipped,
      data: createdSubjects,
    });
  } catch (err) {
    console.error("Bulk Add Subjects Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getSubjects = async (req, res) => {
  try {
    const { class_id, teacher_id, academicYearId: qAcademicYearId, sectionid, search } = req.query;
    const { Subject, Class, Section, Staff } = req.tenantModels;

    const where = {};
    if (class_id) where.class_id = class_id;
    if (teacher_id) where.teacher_id = teacher_id;
    const ayId = qAcademicYearId || req.context.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }
    if (sectionid) where.sectionid = sectionid;
    if (search) {
      where.subject_name = { [Op.iLike]: `%${search}%` };
    }

    const subjects = await Subject.findAll({
      where,
      order: [["subject_name", "ASC"]],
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
          model: Staff,
          as: "teacher",
          attributes: ["id", "name"],
        },
      ],
    });

    const formattedData = subjects.map((subject) => ({
      id: subject.id,
      subject_name: subject.subject_name,
      class_id: subject.class_id,
      class_name: subject.class?.class_name || null,
      teacher_id: subject.teacher_id,
      teacher_name: subject.teacher?.name || null,
      sectionid: subject.sectionid,
      section_name: subject.section?.sectionName || null,
      academicYearId: subject.academicYearId,
      createdAt: subject.createdAt,
      updatedAt: subject.updatedAt,
    }));

    return res.status(200).json({
      status: true,
      count: formattedData.length,
      data: formattedData,
    });
  } catch (err) {
    console.error("Get Subjects Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};



exports.getSubjectById = async (req, res) => {
  try {
    const { id } = req.params;
    const { Subject, Class, Section, Staff } = req.tenantModels;

    const subject = await Subject.findByPk(id, {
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
          model: Staff,
          as: "teacher",
          attributes: ["id", "name"],
        },
      ],
    });

    if (!subject) {
      return res.status(404).json({
        status: false,
        message: "Subject not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: {
        id: subject.id,
        subject_name: subject.subject_name,
        class_id: subject.class_id,
        class_name: subject.class?.class_name || null,
        teacher_id: subject.teacher_id,
        teacher_name: subject.teacher?.name || null,
        sectionid: subject.sectionid,
        section_name: subject.section?.sectionName || null,
        academicYearId: subject.academicYearId,
        createdAt: subject.createdAt,
        updatedAt: subject.updatedAt,
      },
    });
  } catch (err) {
    console.error("Get Subject Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateSubject = async (req, res) => {
  try {
    const { id } = req.params;

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const { Subject } = req.tenantModels;

    const subject = await Subject.findByPk(id);

    if (!subject) {
      return res.status(404).json({
        status: false,
        message: "Subject not found",
      });
    }

    const allowedFields = ["subject_name", "class_id", "teacher_id", "academicYearId", "sectionid"];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.subject_name || updates.class_id || updates.academicYearId || updates.sectionid) {
      const duplicate = await Subject.findOne({
        where: {
          subject_name: updates.subject_name || subject.subject_name,
          class_id: updates.class_id || subject.class_id,
          academicYearId: updates.academicYearId || subject.academicYearId,
          sectionid: updates.sectionid || subject.sectionid,
          id: { [Op.ne]: id },
        },
      });

      if (duplicate) {
        return res.status(400).json({
          status: false,
          message: "Duplicate subject exists for this class and section",
        });
      }
    }

    await subject.update(updates);

    return res.status(200).json({
      status: true,
      message: "Subject updated successfully",
      data: subject,
    });
  } catch (err) {
    console.error("Update Subject Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteSubject = async (req, res) => {
  try {
    const { id } = req.params;
    const { Subject } = req.tenantModels;

    const subject = await Subject.findByPk(id);

    if (!subject) {
      return res.status(404).json({
        status: false,
        message: "Subject not found",
      });
    }

    await subject.destroy();

    return res.status(200).json({
      status: true,
      message: "Subject deleted successfully",
    });
  } catch (err) {
    console.error("Delete Subject Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSubjectsBySectionId = async (req, res) => {
  try {
    const { sectionid } = req.params;

    if (!sectionid) {
      return res.status(400).json({
        status: false,
        message: "sectionid is required",
      });
    }

    if (!uuidRegex.test(sectionid)) {
      return res.status(400).json({
        status: false,
        message: "Invalid section ID format",
      });
    }

    const { Subject, Class, Section, Staff } = req.tenantModels;

    const academicYearId = req.query.academicYearId || req.context.academicYearId;
    const where = { sectionid };
    if (academicYearId) where.academicYearId = academicYearId;

    const subjects = await Subject.findAll({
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
          model: Staff,
          as: "teacher",
          attributes: ["id", "name"],
        },
      ],
      order: [["subject_name", "ASC"]],
    });

    const formattedData = subjects.map((subject) => ({
      id: subject.id,
      subject_name: subject.subject_name,
      class_id: subject.class_id,
      class_name: subject.class?.class_name || null,
      teacher_id: subject.teacher_id,
      teacher_name: subject.teacher
        ? subject.teacher.name
        : null,
      sectionid: subject.sectionid,
      section_name: subject.section?.sectionName || null,
      academicYearId: subject.academicYearId,
    }));

    return res.status(200).json({
      status: true,
      count: formattedData.length,
      data: formattedData,
    });
  } catch (err) {
    console.error("Get Subjects By Section Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
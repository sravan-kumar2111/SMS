const { Sequelize, Op } = require("sequelize");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addClass = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const { class_name, academicYearId: bodyAcademicYearId } = req.body;

    if (!class_name) {
      return res.status(400).json({ status: false, message: "Class name is required" });
    }

    const academicYearId = bodyAcademicYearId || req.academicYearId;
    if (!academicYearId) {
      return res.status(400).json({ status: false, message: "academicYearId is required" });
    }

    const { Class } = req.tenantModels;

    const existing = await Class.findOne({
      where: { class_name, academicYearId },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Class already exists for this academic year",
      });
    }

    const newClass = await Class.create({
      class_name,
      academicYearId,
      status: "active",
    });

    // ✅ 5. Response
    return res.status(201).json({
      status: true,
      message: "Class added successfully",
      data: newClass,
    });

  } catch (err) {
    console.error("Add Class Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getClasses = async (req, res) => {
  try {
    const { academicYearId: qAcademicYearId, status } = req.query;

    const { Class, Section, Student } = req.tenantModels;

    const where = {};

    const ayId = qAcademicYearId || req.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }
    if (status) where.status = status;

    const classes = await Class.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const classIds = classes.map(c => c.id);

    let sectionMap = {};
    let studentMap = {};

    if (classIds.length) {
      const [sectionCounts, studentCounts] = await Promise.all([
        Section.findAll({
          attributes: ["classId", [Sequelize.fn("COUNT", Sequelize.col("id")), "count"]],
          where: { classId: classIds },
          group: ["classId"],
          raw: true,
        }),
        Student.findAll({
          attributes: ["class_id", [Sequelize.fn("COUNT", Sequelize.col("id")), "count"]],
          where: { class_id: classIds, status: "active" },
          group: ["class_id"],
          raw: true,
        }),
      ]);

      sectionCounts.forEach(s => { sectionMap[s.classId] = parseInt(s.count, 10); });
      studentCounts.forEach(s => { studentMap[s.class_id] = parseInt(s.count, 10); });
    }

    const data = classes.map(c => ({
      ...c.toJSON(),
      sections_count: sectionMap[c.id] || 0,
      class_strength: studentMap[c.id] || 0,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });

  } catch (err) {
    console.error("Get Classes Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getClassById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Class ID is required",
      });
    }

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid Class ID format" });
    }

    const { Class } = req.tenantModels;

    const classData = await Class.findByPk(id);

    if (!classData) {
      return res.status(404).json({
        status: false,
        message: "Class not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: classData,
    });

  } catch (err) {
    console.error("Get Class Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateClass = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Class ID is required",
      });
    }

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid Class ID format" });
    }

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const { Class } = req.tenantModels;

    const classData = await Class.findByPk(id);

    if (!classData) {
      return res.status(404).json({
        status: false,
        message: "Class not found",
      });
    }

    const allowedFields = ["class_name", "academicYearId", "status"];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.class_name || updates.academicYearId) {
      const exists = await Class.findOne({
        where: {
          class_name: updates.class_name || classData.class_name,
          academicYearId: updates.academicYearId || classData.academicYearId,
        },
      });

      if (exists && exists.id !== id) {
        return res.status(400).json({
          status: false,
          message: "Duplicate class exists",
        });
      }
    }

    await classData.update(updates);

    return res.status(200).json({
      status: true,
      message: "Class updated successfully",
      data: classData,
    });

  } catch (err) {
    console.error("Update Class Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getClassStrength = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Class ID is required",
      });
    }

    const { Class, Section, Student } = req.tenantModels;

    const classData = await Class.findByPk(id, {
      attributes: ["id", "class_name", "academicYearId", "status"],
    });

    if (!classData) {
      return res.status(404).json({
        status: false,
        message: "Class not found",
      });
    }

    const sections = await Section.findAll({
      where: { classId: id },
      attributes: ["id", "sectionName", "totalStrength", "academicYearId"],
    });

    let currentStrength = 0;
    const sectionDetails = await Promise.all(
      sections.map(async (section) => {
        const count = await Student.count({
          where: { sectionId: section.id, academicYearId: section.academicYearId, status: "active" },
        });
        currentStrength += count;
        return {
          sectionId: section.id,
          sectionName: section.sectionName,
          totalStrength: section.totalStrength,
          currentStrength: count,
          availableSeats: section.totalStrength - count,
        };
      })
    );

    return res.status(200).json({
      status: true,
      data: {
        ...classData.toJSON(),
        sections: sectionDetails,
        currentStrength,
      },
    });
  } catch (err) {
    console.error("Get Class Strength Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteClass = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Class ID is required",
      });
    }

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid Class ID format" });
    }

    const { Class } = req.tenantModels;

    const classData = await Class.findByPk(id);

    if (!classData) {
      return res.status(404).json({
        status: false,
        message: "Class not found",
      });
    }

    // ✅ Soft delete
    await classData.update({ status: "inactive" });

    return res.status(200).json({
      status: true,
      message: "Class deactivated successfully",
    });

  } catch (err) {
    console.error("Delete Class Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};



// exports.getSectionsByClassId = async (req, res) => {
//   try {
//     const { classId } = req.params;

//     if (!classId) {
//       return res.status(400).json({
//         status: false,
//         message: "Class ID is required",
//       });
//     }

//     if (!uuidRegex.test(classId)) {
//       return res.status(400).json({
//         status: false,
//         message: "Invalid Class ID format",
//       });
//     }

//     const { Class, Section } = req.tenantModels;

//     // Check class exists
//     const classData = await Class.findByPk(classId, {
//       attributes: ["id", "class_name", "academicYearId", "status"],
//     });

//     if (!classData) {
//       return res.status(404).json({
//         status: false,
//         message: "Class not found",
//       });
//     }

//     // Get sections
//     const sections = await Section.findAll({
//       where: {
//         classId: classId,
//       },
//       order: [["createdAt", "ASC"]],
//     });

//     return res.status(200).json({
//       status: true,
//       message: "Sections fetched successfully",
//       data: {
//         class: classData,
//         totalSections: sections.length,
//         sections,
//       },
//     });
//   } catch (error) {
//     console.error("Get Sections By Class Error:", error);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };

exports.addClassBulk = async (req, res) => {
  try {
    let { classes } = req.body || {};

    const { Class } = req.tenantModels;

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
        .filter(row => row.class_name && row.academicYearId)
        .map(row => ({
          class_name: String(row.class_name).trim(),
          academicYearId: String(row.academicYearId).trim(),
          status: row.status ? String(row.status).trim().toLowerCase() : "active",
        }));

      entries.push(...excelEntries);
    }

    if (Array.isArray(classes)) {
      const manualEntries = classes
        .filter(t => t.class_name && t.academicYearId)
        .map(t => ({
          class_name: t.class_name.trim(),
          academicYearId: t.academicYearId.trim(),
          status: t.status?.trim().toLowerCase() || "active",
        }));

      entries.push(...manualEntries);
    }

    if (!entries.length) {
      return res.status(400).json({ status: false, message: "No valid class data provided. Each row needs class_name and academicYearId." });
    }

    const totalBeforeDedup = entries.length;

    const seen = new Set();
    entries = entries.filter(e => {
      const key = `${e.class_name}|${e.academicYearId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const skippedInBatch = totalBeforeDedup - entries.length;

    const orConditions = entries.map(e => ({
      class_name: e.class_name,
      academicYearId: e.academicYearId,
    }));

    const existingRecords = await Class.findAll({
      attributes: ["class_name", "academicYearId"],
      where: { [Op.or]: orConditions },
      raw: true,
    });

    const existingKeys = new Set(
      existingRecords.map(r => `${r.class_name}|${r.academicYearId}`)
    );

    const newEntries = entries.filter(e => !existingKeys.has(`${e.class_name}|${e.academicYearId}`));

    const skippedInDb = entries.length - newEntries.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    if (!newEntries.length) {
      return res.status(200).json({ status: true, message: `All ${totalSkipped} class(es) already exist.`, inserted: 0, skipped: totalSkipped });
    }

    const created = await Class.bulkCreate(newEntries);

    return res.status(201).json({
      status: true,
      message: `${created.length} class(es) added successfully.`,
      inserted: created.length,
      skipped: totalSkipped,
      data: created,
    });
  } catch (err) {
    console.error("Bulk Add Class Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error", error: err.message });
  }
};

exports.getSectionsByClassId = async (req, res) => {
  try {
    const { classId } = req.params;
    const academicYearId = req.query.academicYearId || req.academicYearId;

    const { Section, Subject } = req.tenantModels;

    const where = { classId };
    if (academicYearId) where.academicYearId = academicYearId;

    const sections = await Section.findAll({
      where,
      attributes: [
        "id",
        "sectionName",
        "classTeacherId",
        "totalStrength",
        "academicYearId",
      ],
      include: [
        {
          association: "classTeacher",
          attributes: ["name"],
          required: false,
        },
      ],
      order: [["sectionName", "ASC"]],
    });

    const sectionIds = sections.map(s => s.id);

    let subjectCountMap = {};
    if (sectionIds.length) {
      const counts = await Subject.findAll({
        attributes: ["sectionid", [Sequelize.fn("COUNT", Sequelize.col("id")), "count"]],
        where: { sectionid: sectionIds },
        group: ["sectionid"],
        raw: true,
      });
      counts.forEach(c => { subjectCountMap[c.sectionid] = parseInt(c.count, 10); });
    }

    const data = sections.map(s => ({
      id: s.id,
      sectionName: s.sectionName,
      classTeacherId: s.classTeacherId,
      classTeacherName: s.classTeacher ? s.classTeacher.name : null,
      totalStrength: s.totalStrength,
      academicYearId: s.academicYearId,
      subjectCount: subjectCountMap[s.id] || 0,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
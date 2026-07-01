const { Op } = require("sequelize");

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.createSection = async (req, res) => {
  try {
    const { sectionName, classTeacherId, classId, academicYearId: bodyAcademicYearId, totalStrength } = req.body;

    const academicYearId = bodyAcademicYearId || req.context.academicYearId;

    if (!sectionName || !classId || !academicYearId) {
      return res.status(400).json({
        status: false,
        message: "sectionName, classId, and academicYearId are required",
      });
    }

    if (!totalStrength || totalStrength < 1) {
      return res.status(400).json({
        status: false,
        message: "totalStrength must be a positive integer",
      });
    }

    const { Section, Staff, Class } = req.tenantModels;

    let trimmedTeacherId = classTeacherId ? classTeacherId.trim() : null;
    if (trimmedTeacherId) {
      const staff = await Staff.findByPk(trimmedTeacherId);
      if (!staff) {
        return res.status(400).json({
          status: false,
          message: "Class teacher not found with the provided ID",
        });
      }

      const alreadyAssigned = await Section.findOne({
        where: { classTeacherId: trimmedTeacherId },
        include: [{ model: Class, as: "class", attributes: ["class_name"] }],
      });
      if (alreadyAssigned) {
        return res.status(400).json({
          status: false,
          message: `This teacher is already assigned to section ${alreadyAssigned.sectionName} in class ${alreadyAssigned.class?.class_name || "N/A"}`,
        });
      }
    }

    const existing = await Section.findOne({
      where: { sectionName, classId, academicYearId },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Section already exists for this class and academic year",
      });
    }

    const section = await Section.create({
      sectionName,
      classTeacherId: trimmedTeacherId,
      classId,
      academicYearId,
      totalStrength,
    });

    return res.status(201).json({
      status: true,
      message: "Section created successfully",
      data: section,
    });
  } catch (err) {
    console.error("Create Section Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSections = async (req, res) => {
  try {
    const { academicYearId: qAcademicYearId, classId, classTeacherId, sectionName, page: queryPage, limit: queryLimit } = req.query;

    const { Section, Class, Staff, Student } = req.tenantModels;

    const where = {};
    const ayId = qAcademicYearId || req.context.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }
    if (classId) where.classId = classId;
    if (classTeacherId) where.classTeacherId = classTeacherId;
    if (sectionName) where.sectionName = { [Op.iLike]: `%${sectionName}%` };

    const page = parseInt(queryPage) || 1;
    const limit = parseInt(queryLimit) || 50;
    const offset = (page - 1) * limit;

    const { count, rows } = await Section.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
      include: [
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: Staff, as: "classTeacher", attributes: ["id", "name"] },
      ],
    });

    const data = await Promise.all(
      rows.map(async (section) => {
        const currentStrength = await Student.count({
          where: { sectionId: section.id, academicYearId: section.academicYearId, status: "active" },
        });
        return {
          id: section.id,
          sectionName: section.sectionName,
          classId: section.classId,
          className: section.class?.class_name || null,
          classTeacherId: section.classTeacherId,
          classTeacherName: section.classTeacher?.name || null,
          academicYearId: section.academicYearId,
          totalStrength: section.totalStrength,
          currentStrength,
          availableSeats: section.totalStrength - currentStrength,
          createdAt: section.createdAt,
          updatedAt: section.updatedAt,
        };
      })
    );

    return res.status(200).json({
      status: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      data,
    });
  } catch (err) {
    console.error("Get Sections Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSectionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid section id is required",
      });
    }

    const { Section, Class, AcademicYear, Staff, Student } = req.tenantModels;

    const section = await Section.findByPk(id, {
      include: [
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] },
        { model: Staff, as: "classTeacher", attributes: ["id", "name", "email", "phone"] },
      ],
    });

    if (!section) {
      return res.status(404).json({
        status: false,
        message: "Section not found",
      });
    }

    const currentStrength = await Student.count({
      where: { sectionId: section.id, academicYearId: section.academicYearId, status: "active" },
    });

    const data = {
      ...section.toJSON(),
      currentStrength,
      availableSeats: section.totalStrength - currentStrength,
    };

    return res.status(200).json({
      status: true,
      data,
    });
  } catch (err) {
    console.error("Get Section By Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getSectionStrength = async (req, res) => {
  try {
    const { sectionId } = req.params;

    if (!sectionId || !uuidRegex.test(sectionId)) {
      return res.status(400).json({
        status: false,
        message: "Valid section id is required",
      });
    }

    const { Section, Student } = req.tenantModels;

    const section = await Section.findByPk(sectionId, {
      attributes: ["id", "sectionName", "totalStrength", "academicYearId"],
    });

    if (!section) {
      return res.status(404).json({
        status: false,
        message: "Section not found",
      });
    }

    const currentStrength = await Student.count({
      where: { sectionId: section.id, academicYearId: section.academicYearId, status: "active" },
    });

    return res.status(200).json({
      status: true,
      data: {
        sectionId: section.id,
        sectionName: section.sectionName,
        totalStrength: section.totalStrength,
        currentStrength,
        availableSeats: section.totalStrength - currentStrength,
      },
    });
  } catch (err) {
    console.error("Get Section Strength Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateSection = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid section id is required",
      });
    }

    const { Section, Class } = req.tenantModels;

    const section = await Section.findByPk(id);

    if (!section) {
      return res.status(404).json({
        status: false,
        message: "Section not found",
      });
    }

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({
        status: false,
        message: "Request body is required",
      });
    }

    const allowedFields = ["sectionName", "classTeacherId", "classId", "academicYearId", "totalStrength"];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.classTeacherId && updates.classTeacherId !== section.classTeacherId) {
      const alreadyAssigned = await Section.findOne({
        where: { classTeacherId: updates.classTeacherId, id: { [Op.ne]: id } },
        include: [{ model: Class, as: "class", attributes: ["class_name"] }],
      });
      if (alreadyAssigned) {
        return res.status(400).json({
          status: false,
          message: `This teacher is already assigned to section ${alreadyAssigned.sectionName} in class ${alreadyAssigned.class?.class_name || "N/A"}`,
        });
      }
    }

    if (updates.sectionName || updates.classId || updates.academicYearId) {
      const duplicate = await Section.findOne({
        where: {
          sectionName: updates.sectionName || section.sectionName,
          classId: updates.classId || section.classId,
          academicYearId: updates.academicYearId || section.academicYearId,
          id: { [Op.ne]: id },
        },
      });

      if (duplicate) {
        return res.status(400).json({
          status: false,
          message: "Duplicate section exists for this class and academic year",
        });
      }
    }

    if (updates.totalStrength && updates.totalStrength < 1) {
      return res.status(400).json({
        status: false,
        message: "totalStrength must be a positive integer",
      });
    }

    await section.update(updates);

    return res.status(200).json({
      status: true,
      message: "Section updated successfully",
      data: section,
    });
  } catch (err) {
    console.error("Update Section Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.createSectionBulk = async (req, res) => {
  try {
    let { sections } = req.body || {};

    const { Section } = req.tenantModels;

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
        .filter(row => row.sectionName && row.classId && row.academicYearId && row.totalStrength)
        .map(row => ({
          sectionName: String(row.sectionName).trim(),
          classId: String(row.classId).trim(),
          academicYearId: String(row.academicYearId).trim(),
          totalStrength: Number(row.totalStrength),
          classTeacherId: row.classTeacherId ? String(row.classTeacherId).trim() : null,
        }));

      entries.push(...excelEntries);
    }

    if (Array.isArray(sections)) {
      const manualEntries = sections
        .filter(t => t.sectionName && t.classId && t.academicYearId && t.totalStrength)
        .map(t => ({
          sectionName: t.sectionName.trim(),
          classId: t.classId.trim(),
          academicYearId: t.academicYearId.trim(),
          totalStrength: Number(t.totalStrength),
          classTeacherId: t.classTeacherId?.trim() || null,
        }));

      entries.push(...manualEntries);
    }

    if (!entries.length) {
      return res.status(400).json({ status: false, message: "No valid section data provided. Each row needs sectionName, classId, academicYearId, and totalStrength." });
    }

    const skippedRecords = [];

    const seenKey = new Set();
    const seenTeacher = new Set();
    const afterBatchDedup = [];
    for (const e of entries) {
      const key = `${e.sectionName}|${e.classId}|${e.academicYearId}`;
      if (seenKey.has(key)) {
        skippedRecords.push({ ...e, reason: "Duplicate section entry in the same request." });
        continue;
      }
      seenKey.add(key);
      if (e.classTeacherId) {
        if (seenTeacher.has(e.classTeacherId)) {
          skippedRecords.push({ ...e, reason: "Class teacher is already assigned." });
          continue;
        }
        seenTeacher.add(e.classTeacherId);
      }
      afterBatchDedup.push(e);
    }

    const orConditions = afterBatchDedup.map(e => ({
      sectionName: e.sectionName,
      classId: e.classId,
      academicYearId: e.academicYearId,
    }));

    const allTeacherIds = afterBatchDedup.map(e => e.classTeacherId).filter(Boolean);

    const existingRecords = await Section.findAll({
      attributes: ["sectionName", "classId", "academicYearId", "classTeacherId"],
      where: {
        [Op.or]: [
          ...orConditions,
          ...(allTeacherIds.length ? [{ classTeacherId: { [Op.in]: allTeacherIds } }] : []),
        ],
      },
      raw: true,
    });

    const existingKeys = new Set(
      existingRecords.map(r => `${r.sectionName}|${r.classId}|${r.academicYearId}`)
    );

    const assignedTeachers = new Set(
      existingRecords.map(r => r.classTeacherId).filter(Boolean)
    );

    const newEntries = [];
    for (const e of afterBatchDedup) {
      if (existingKeys.has(`${e.sectionName}|${e.classId}|${e.academicYearId}`)) {
        skippedRecords.push({ ...e, reason: "Section already exists for this class and academic year." });
        continue;
      }
      if (e.classTeacherId && assignedTeachers.has(e.classTeacherId)) {
        skippedRecords.push({ ...e, reason: "Class teacher is already assigned." });
        continue;
      }
      newEntries.push(e);
    }

    if (!newEntries.length) {
      return res.status(200).json({
        status: true,
        message: "Bulk section creation completed.",
        inserted: 0,
        skipped: skippedRecords.length,
        data: [],
        skippedRecords,
      });
    }

    const created = await Section.bulkCreate(newEntries);

    return res.status(201).json({
      status: true,
      message: "Bulk section creation completed.",
      inserted: created.length,
      skipped: skippedRecords.length,
      data: created,
      skippedRecords,
    });
  } catch (err) {
    console.error("Bulk Add Section Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error", error: err.message });
  }
};

exports.getUnassignedTeachers = async (req, res) => {
  try {
    const { Section, Staff } = req.tenantModels;

    const assigned = await Section.findAll({
      attributes: ["classTeacherId"],
      where: { classTeacherId: { [Op.ne]: null } },
      raw: true,
    });

    const assignedIds = [...new Set(assigned.map(r => r.classTeacherId).filter(Boolean))];

    const teachers = assignedIds.length
      ? await Staff.findAll({
          where: { id: { [Op.notIn]: assignedIds } },
          attributes: ["id", "name", "email", "phone"],
          order: [["name", "ASC"]],
        })
      : await Staff.findAll({
          attributes: ["id", "name", "email", "phone"],
          order: [["name", "ASC"]],
        });

    return res.status(200).json({
      status: true,
      count: teachers.length,
      data: teachers,
    });
  } catch (err) {
    console.error("Get Unassigned Teachers Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteSection = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid section id is required",
      });
    }

    const { Section, Student } = req.tenantModels;

    const section = await Section.findByPk(id);

    if (!section) {
      return res.status(404).json({
        status: false,
        message: "Section not found",
      });
    }

    const studentCount = await Student.count({ where: { sectionId: id } });

    if (studentCount > 0) {
      return res.status(400).json({
        status: false,
        message: "Cannot delete section with existing students. Remove students first.",
      });
    }

    await section.destroy();

    return res.status(200).json({
      status: true,
      message: "Section deleted successfully",
    });
  } catch (err) {
    console.error("Delete Section Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

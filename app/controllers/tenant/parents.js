const { Op } = require("sequelize");
const XLSX = require("xlsx");
const fs = require("fs");

const linkStudents = async (ParentStudent, parentId, studentIds, school_id) => {
  if (!studentIds || !studentIds.length) return;
  const StudentModel = ParentStudent.sequelize.model("Student");
  const students = await StudentModel.findAll({
    where: { id: { [Op.in]: studentIds }, school_id },
    attributes: ["id"],
  });
  const entries = students.map(s => ({ parentId, studentId: s.id }));
  await ParentStudent.bulkCreate(entries, { ignoreDuplicates: true });
  await StudentModel.update({ parentId }, { where: { id: { [Op.in]: studentIds }, school_id } });
};

const unlinkStudents = async (ParentStudent, parentId) => {
  const linked = await ParentStudent.findAll({ where: { parentId }, attributes: ["studentId"] });
  const studentIds = linked.map(l => l.studentId);
  await ParentStudent.destroy({ where: { parentId } });
  if (studentIds.length) {
    const StudentModel = ParentStudent.sequelize.model("Student");
    await StudentModel.update({ parentId: null }, { where: { id: { [Op.in]: studentIds }, parentId } });
  }
};

exports.addParents = async (req, res) => {
  try {
    let { school_id, parents } = req.body || {};
    school_id = school_id || req.user.school_id;

    if (!school_id) {
      return res.status(401).json({
        status: false,
        message: "school_id missing in token or request",
      });
    }

    const { Parent, ParentStudent } = req.tenantModels;

    let parentList = [];

    if (req.file) {
      const workbook = XLSX.readFile(req.file.path);
      const sheetName = workbook.SheetNames[0];
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      fs.unlinkSync(req.file.path);

      const excelParents = data
        .filter(row => row.father_name || row.mother_name)
        .map(row => ({
          school_id,
          father_name: row.father_name ? String(row.father_name).trim() : null,
          mother_name: row.mother_name ? String(row.mother_name).trim() : null,
          father_occupation: row.father_occupation || null,
          mother_occupation: row.mother_occupation || null,
          father_email: row.father_email ? String(row.father_email).trim() : null,
          mother_email: row.mother_email ? String(row.mother_email).trim() : null,
          father_phone: row.father_phone ? String(row.father_phone).trim() : null,
          mother_phone: row.mother_phone ? String(row.mother_phone).trim() : null,
          address: row.address || null,
          father_image: row.father_image ? String(row.father_image).trim() : null,
          mother_image: row.mother_image ? String(row.mother_image).trim() : null,
          status: "active",
          studentIds: row.students
            ? (Array.isArray(row.students) ? row.students : [])
            : [],
        }));

      parentList.push(...excelParents);
    }

    if (Array.isArray(parents)) {
      const manualParents = parents
        .filter(p => p.father_name || p.mother_name)
        .map(p => ({
          school_id,
          father_name: p.father_name?.trim() || null,
          mother_name: p.mother_name?.trim() || null,
          father_occupation: p.father_occupation || null,
          mother_occupation: p.mother_occupation || null,
          father_email: p.father_email?.trim() || null,
          mother_email: p.mother_email?.trim() || null,
          father_phone: p.father_phone?.trim() || null,
          mother_phone: p.mother_phone?.trim() || null,
          address: p.address || null,
          father_image: p.father_image?.trim() || null,
          mother_image: p.mother_image?.trim() || null,
          status: "active",
          studentIds: p.students || [],
        }));

      parentList.push(...manualParents);
    }

    if (!parentList.length) {
      return res.status(400).json({
        status: false,
        message: "No valid parent data provided.",
      });
    }

    parentList = parentList.filter(
      (p, i, self) =>
        i === self.findIndex(x => (x.father_email || x.mother_email) && (x.father_email || x.mother_email) === (p.father_email || p.mother_email))
    );

    const existingParents = await Parent.findAll({
      attributes: ["father_email", "mother_email"],
      where: { school_id, [Op.or]: [{ father_email: { [Op.ne]: null } }, { mother_email: { [Op.ne]: null } }] },
      raw: true,
    });

    const existingEmails = existingParents.reduce((acc, p) => {
      if (p.father_email) acc.push(p.father_email);
      if (p.mother_email) acc.push(p.mother_email);
      return acc;
    }, []);

    const newParents = parentList.filter(
      p => (!p.father_email || !existingEmails.includes(p.father_email)) &&
           (!p.mother_email || !existingEmails.includes(p.mother_email))
    );

    if (!newParents.length) {
      return res.status(200).json({
        status: true,
        message: "All parents already exist.",
      });
    }

    const parentsToCreate = newParents.map(({ studentIds, ...rest }) => rest);
    const createdParents = await Parent.bulkCreate(parentsToCreate);

    for (let i = 0; i < createdParents.length; i++) {
      await linkStudents(ParentStudent, createdParents[i].id, newParents[i].studentIds, school_id);
    }

    return res.status(201).json({
      status: true,
      message: `${createdParents.length} parent(s) added successfully.`,
      data: createdParents,
    });
  } catch (err) {
    console.error("Bulk Add Parents Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addParent = async (req, res) => {
  try {
    const { Parent, ParentStudent } = req.tenantModels;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const parentArray = Array.isArray(req.body)
      ? req.body
      : Array.isArray(req.body?.parents)
        ? req.body.parents
        : null;

    if (parentArray) {
      const school_id = req.body?.school_id || req.user?.school_id;
      if (!school_id) {
        return res.status(400).json({ status: false, message: "school_id is required" });
      }

      const entries = parentArray
        .filter(p => p.father_name || p.mother_name)
        .map(p => ({
          school_id,
          father_name: p.father_name?.trim() || null,
          mother_name: p.mother_name?.trim() || null,
          father_occupation: p.father_occupation || null,
          mother_occupation: p.mother_occupation || null,
          father_email: p.father_email?.trim() || null,
          mother_email: p.mother_email?.trim() || null,
          father_phone: p.father_phone?.trim() || null,
          mother_phone: p.mother_phone?.trim() || null,
          address: p.address || null,
          father_image: p.father_image?.trim() || null,
          mother_image: p.mother_image?.trim() || null,
          status: "active",
          studentIds: Array.isArray(p.students) ? p.students : [],
        }));

      if (!entries.length) {
        return res.status(400).json({ status: false, message: "No valid parent data provided." });
      }

      for (const entry of entries) {
        if (entry.studentIds.length) {
          const invalidIds = entry.studentIds.filter(id => !uuidRegex.test(id));
          if (invalidIds.length) {
            return res.status(400).json({
              status: false,
              message: `Invalid student ID format: ${invalidIds[0]}`,
            });
          }
        }
      }

      const toCreate = entries.map(({ studentIds, ...rest }) => rest);
      const created = await Parent.bulkCreate(toCreate);

      const { Student } = req.tenantModels;
      const result = [];
      for (let i = 0; i < created.length; i++) {
        await linkStudents(ParentStudent, created[i].id, entries[i].studentIds, school_id);
        const linkedStudents = entries[i].studentIds.length
          ? await Student.findAll({
              where: { id: { [Op.in]: entries[i].studentIds }, school_id },
              attributes: ["id", "first_name", "last_name", "roll_number"],
            })
          : [];
        result.push({
          ...created[i].get({ plain: true }),
          students: linkedStudents.map(s => s.get({ plain: true })),
        });
      }

      return res.status(201).json({
        status: true,
        message: `${created.length} parent(s) added successfully.`,
        data: result,
      });
    }

    let { father_name, mother_name, father_occupation, mother_occupation, father_email, mother_email, father_phone, mother_phone, students, studentIds, address, school_id } = req.body;
    school_id = school_id || req.user?.school_id;
    if (father_email) father_email = father_email.trim();
    if (mother_email) mother_email = mother_email.trim();
    if (father_phone) father_phone = father_phone.trim();
    if (mother_phone) mother_phone = mother_phone.trim();

    if (!father_name && !mother_name) {
      return res.status(400).json({ status: false, message: "father_name or mother_name is required" });
    }
    if (!school_id) {
      return res.status(400).json({ status: false, message: "school_id is required" });
    }

    const rawIds = students || studentIds || [];
    const studentIdsArr = Array.isArray(rawIds) ? rawIds : String(rawIds).split(",").map(s => s.trim()).filter(Boolean);
    if (studentIdsArr.length > 0) {
      const invalidIds = studentIdsArr.filter(id => !uuidRegex.test(id));
      if (invalidIds.length > 0) {
        return res.status(400).json({
          status: false,
          message: `Invalid student ID format: ${invalidIds[0]}`,
        });
      }
    }

    const fatherFile = req.files?.find(f => f.fieldname.trim().startsWith("father_image"));
    const motherFile = req.files?.find(f => f.fieldname.trim().startsWith("mother_image"));
    const fatherImageUrl = fatherFile ? fatherFile.location : (req.body.father_image || null);
    const motherImageUrl = motherFile ? motherFile.location : (req.body.mother_image || null);

    const newParent = await Parent.create({
      father_name,
      mother_name,
      father_occupation,
      mother_occupation,
      father_email,
      mother_email,
      father_phone,
      mother_phone,
      address,
      father_image: fatherImageUrl,
      mother_image: motherImageUrl,
      school_id,
      status: "active",
    });

    await linkStudents(ParentStudent, newParent.id, studentIdsArr, school_id);

    const { Student } = req.tenantModels;
    const linkedStudents = studentIdsArr.length
      ? await Student.findAll({
          where: { id: { [Op.in]: studentIdsArr }, school_id },
          attributes: ["id", "first_name", "last_name", "roll_number"],
        })
      : [];

    return res.status(201).json({
      status: true,
      message: "Parent added successfully",
      data: {
        ...newParent.get({ plain: true }),
        students: linkedStudents.map(s => s.get({ plain: true })),
      },
    });
  } catch (err) {
    console.error("Add Parent Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getParents = async (req, res) => {
  try {
    let { status, school_id } = req.query;
    school_id = school_id || req.user.school_id;

    const { Parent, Student } = req.tenantModels;

    const where = {};
    if (status) where.status = status;
    if (school_id) where.school_id = school_id;

    const parents = await Parent.findAll({
      where,
      include: [
        {
          model: Student,
          as: "students",
          attributes: ["id", "first_name", "last_name", "roll_number", "class_id", "sectionId"],
          through: { attributes: [] },
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: parents.length,
      data: parents,
    });
  } catch (err) {
    console.error("Get Parents Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getParentById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Parent, Student } = req.tenantModels;

    const parent = await Parent.findOne({
      where: { id, school_id },
      include: [
        {
          model: Student,
          as: "students",
          attributes: ["id", "first_name", "last_name", "roll_number", "class_id", "sectionId"],
          through: { attributes: [] },
        },
      ],
    });

    if (!parent) {
      return res.status(404).json({
        status: false,
        message: "Parent not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: parent,
    });
  } catch (err) {
    console.error("Get Parent Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateParent = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const { Parent, ParentStudent } = req.tenantModels;

    const parent = await Parent.findOne({ where: { id, school_id } });

    if (!parent) {
      return res.status(404).json({
        status: false,
        message: "Parent not found",
      });
    }

    const { students: newStudentIds, father_image, mother_image, ...updateFields } = req.body;

    const fatherFile = req.files?.find(f => f.fieldname.trim().startsWith("father_image"));
    const motherFile = req.files?.find(f => f.fieldname.trim().startsWith("mother_image"));
    if (fatherFile) updateFields.father_image = fatherFile.location;
    if (motherFile) updateFields.mother_image = motherFile.location;

    await parent.update(updateFields);

    if (newStudentIds !== undefined) {
      const studentIdsArr = Array.isArray(newStudentIds) ? newStudentIds : [];
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const invalidIds = studentIdsArr.filter(id => !uuidRegex.test(id));
      if (invalidIds.length > 0) {
        return res.status(400).json({
          status: false,
          message: `Invalid student ID format: ${invalidIds[0]}`,
        });
      }

      await unlinkStudents(ParentStudent, id);
      await linkStudents(ParentStudent, id, studentIdsArr, school_id);
    }

    const { Student } = req.tenantModels;
    const updatedParent = await Parent.findOne({
      where: { id, school_id },
      include: [
        {
          model: Student,
          as: "students",
          attributes: ["id", "first_name", "last_name", "roll_number", "class_id", "sectionId"],
          through: { attributes: [] },
        },
      ],
    });

    return res.status(200).json({
      status: true,
      message: "Parent updated successfully",
      data: updatedParent,
    });
  } catch (err) {
    console.error("Update Parent Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteParent = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Parent, ParentStudent } = req.tenantModels;

    const parent = await Parent.findOne({ where: { id, school_id } });

    if (!parent) {
      return res.status(404).json({
        status: false,
        message: "Parent not found",
      });
    }

    await unlinkStudents(ParentStudent, id);
    await parent.destroy({ force: true });

    return res.status(200).json({
      status: true,
      message: "Parent deleted successfully",
    });
  } catch (err) {
    console.error("Delete Parent Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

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
};

const unlinkStudents = async (ParentStudent, parentId) => {
  await ParentStudent.destroy({ where: { parentId } });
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
        .filter(row => row.parent_name)
        .map(row => ({
          school_id,
          parent_name: String(row.parent_name).trim(),
          relation: row.relation || "Father",
          occupation: row.occupation || null,
          email: row.email ? String(row.email).trim() : null,
          phone: row.phone ? String(row.phone).trim() : null,
          address: row.address || null,
          image: row.image ? String(row.image).trim() : null,
          status: "active",
          studentIds: row.students
            ? (Array.isArray(row.students) ? row.students : [])
            : [],
        }));

      parentList.push(...excelParents);
    }

    if (Array.isArray(parents)) {
      const manualParents = parents
        .filter(p => p.parent_name)
        .map(p => ({
          school_id,
          parent_name: p.parent_name.trim(),
          relation: p.relation || "Father",
          occupation: p.occupation || null,
          email: p.email?.trim() || null,
          phone: p.phone?.trim() || null,
          address: p.address || null,
          image: p.image?.trim() || null,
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
        i === self.findIndex(x => x.email && x.email === p.email)
    );

    const existingParents = await Parent.findAll({
      attributes: ["email"],
      where: { school_id, email: { [Op.ne]: null } },
      raw: true,
    });

    const existingEmails = existingParents.map(p => p.email);

    const newParents = parentList.filter(
      p => !p.email || !existingEmails.includes(p.email)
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
        .filter(p => p.parent_name)
        .map(p => ({
          school_id,
          parent_name: p.parent_name.trim(),
          relation: p.relation || "Father",
          occupation: p.occupation || null,
          email: p.email?.trim() || null,
          phone: p.phone?.trim() || null,
          address: p.address || null,
          image: p.image?.trim() || null,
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

      for (let i = 0; i < created.length; i++) {
        await linkStudents(ParentStudent, created[i].id, entries[i].studentIds, school_id);
      }

      return res.status(201).json({
        status: true,
        message: `${created.length} parent(s) added successfully.`,
        data: created,
      });
    }

    let { parent_name, relation, occupation, email, phone, students, address, school_id } = req.body;
    school_id = school_id || req.user?.school_id;
    if (email) email = email.trim();
    if (phone) phone = phone.trim();

    if (!parent_name) {
      return res.status(400).json({ status: false, message: "parent_name is required" });
    }
    if (!school_id) {
      return res.status(400).json({ status: false, message: "school_id is required" });
    }

    if (Array.isArray(parent_name)) {
      const relations = Array.isArray(req.body.relation) ? req.body.relation : [];
      const occupations = Array.isArray(req.body.occupation) ? req.body.occupation : [];
      const emails = Array.isArray(req.body.email) ? req.body.email : [];
      const phones = Array.isArray(req.body.phone) ? req.body.phone : [];
      const studentIdsArr = Array.isArray(students) ? students : [];

      const entries = parent_name.map((name, i) => ({
        school_id,
        parent_name: name.trim(),
        relation: relations[i] || "Father",
        occupation: occupations[i] || null,
        email: emails[i]?.trim() || null,
        phone: phones[i]?.trim() || null,
        address: address || null,
        image: Array.isArray(req.body.image) ? (req.body.image[i]?.trim() || null) : (req.body.image?.trim() || null),
        status: "active",
        studentIds: studentIdsArr,
      }));

      const toCreate = entries.map(({ studentIds, ...rest }) => rest);
      const created = await Parent.bulkCreate(toCreate);

      for (let i = 0; i < created.length; i++) {
        await linkStudents(ParentStudent, created[i].id, entries[i].studentIds, school_id);
      }

      return res.status(201).json({
        status: true,
        message: `${created.length} parent(s) added successfully.`,
        data: created,
      });
    }

    if (email) {
      const existingEmail = await Parent.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(400).json({
          status: false,
          message: "Parent with this email already exists",
        });
      }
    }

    const studentIdsArr = Array.isArray(students) ? students : [];
    if (studentIdsArr.length > 0) {
      const invalidIds = studentIdsArr.filter(id => !uuidRegex.test(id));
      if (invalidIds.length > 0) {
        return res.status(400).json({
          status: false,
          message: `Invalid student ID format: ${invalidIds[0]}`,
        });
      }
    }

    const uploadedFile = req.files?.find(f => ["image", "photo"].some(p => f.fieldname.trim().startsWith(p)));
    const imageUrl = uploadedFile ? uploadedFile.location : (req.body.image || null);

    const newParent = await Parent.create({
      parent_name,
      relation,
      occupation,
      email,
      phone,
      address,
      image: imageUrl,
      school_id,
      status: "active",
    });

    await linkStudents(ParentStudent, newParent.id, studentIdsArr, school_id);

    return res.status(201).json({
      status: true,
      message: "Parent added successfully",
      data: newParent,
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
    let { status, school_id, relation } = req.query;
    school_id = school_id || req.user.school_id;

    const { Parent, Student } = req.tenantModels;

    const where = {};
    if (status) where.status = status;
    if (school_id) where.school_id = school_id;
    if (relation) where.relation = relation;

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

    const { Parent, ParentStudent } = req.tenantModels;

    const parent = await Parent.findOne({ where: { id, school_id } });

    if (!parent) {
      return res.status(404).json({
        status: false,
        message: "Parent not found",
      });
    }

    if (req.body.email && req.body.email !== parent.email) {
      const existing = await Parent.findOne({ where: { email: req.body.email } });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Parent with this email already exists",
        });
      }
    }

    const { students: newStudentIds, ...updateFields } = req.body;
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
    await parent.update({ status: "inactive" });

    return res.status(200).json({
      status: true,
      message: "Parent deactivated successfully",
    });
  } catch (err) {
    console.error("Delete Parent Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

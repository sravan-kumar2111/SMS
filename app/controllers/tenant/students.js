const { Op } = require("sequelize");
const XLSX = require("xlsx");
const fs = require("fs");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const path = require("path");
const jwt = require("jsonwebtoken");
const { school } = require("../../model");
const { connectTenant } = require("../../../config/tenantManager");
const defineTenantModels = require("../../model/tenants/tenantModelsLoader");

const trimVal = (v) => (typeof v === "string" ? v.trim() : v);


exports.addStudents = async (req, res) => {
  try {
    let { school_id, students } = req.body || {};

    if (!school_id) {
      if (!req.user || !req.user.school_id) {
        return res.status(401).json({
          status: false,
          message: "school_id missing in token or request",
        });
      }
      school_id = req.user.school_id;
    }

    const { Student } = req.tenantModels;

    let studentList = [];

    if (req.file) {
      const filePath = req.file.path;
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      fs.unlinkSync(filePath);

      const excelStudents = data
        .filter(row => row.first_name && row.roll_number)
        .map(row => ({
          school_id,
          first_name: String(row.first_name || "").trim(),
          last_name: row.last_name ? String(row.last_name).trim() : null,
          gender: row.gender || "male",
          date_of_birth: row.date_of_birth || null,
          blood_group: row.blood_group || null,
          address: row.address || null,
          photo: row.photo || null,
          class_id: row.class_id || null,
          sectionId: row.sectionId || null,
          academicYearId: row.academicYearId || null,
          roll_number: String(row.roll_number).trim(),
          admission_number: row.admission_number ? String(row.admission_number).trim() : null,
          school_code: row.school_code ? String(row.school_code).trim() : "",
          status: "active",
          father_name: row.father_name ? String(row.father_name).trim() : null,
          mother_name: row.mother_name ? String(row.mother_name).trim() : null,
          father_email: row.father_email ? String(row.father_email).trim() : null,
          mother_email: row.mother_email ? String(row.mother_email).trim() : null,
          father_phone: row.father_phone ? String(row.father_phone).trim() : null,
          mother_phone: row.mother_phone ? String(row.mother_phone).trim() : null,
          father_occupation: row.father_occupation ? String(row.father_occupation).trim() : null,
          mother_occupation: row.mother_occupation ? String(row.mother_occupation).trim() : null,
        }));

      studentList.push(...excelStudents);
    }

    if (Array.isArray(students)) {
      const manualStudents = students
        .filter(s => s.first_name && s.roll_number)
        .map(s => ({
          school_id,
          first_name: s.first_name.trim(),
          last_name: s.last_name?.trim() || null,
          gender: s.gender || "male",
          date_of_birth: s.date_of_birth || null,
          blood_group: s.blood_group || null,
          address: s.address || null,
          photo: s.photo || null,
          class_id: s.class_id || null,
          sectionId: s.sectionId || null,
          academicYearId: s.academicYearId || null,
          roll_number: s.roll_number.trim(),
          admission_number: s.admission_number?.trim() || null,
          school_code: s.school_code?.trim() || "",
          status: "active",
          father_name: s.father_name?.trim() || null,
          mother_name: s.mother_name?.trim() || null,
          father_email: s.father_email?.trim() || null,
          mother_email: s.mother_email?.trim() || null,
          father_phone: s.father_phone?.trim() || null,
          mother_phone: s.mother_phone?.trim() || null,
          father_occupation: s.father_occupation?.trim() || null,
          mother_occupation: s.mother_occupation?.trim() || null,
        }));

      studentList.push(...manualStudents);
    }

    if (!studentList.length) {
      return res.status(400).json({
        status: false,
        message: "No valid student data provided.",
      });
    }

    const totalBeforeDedup = studentList.length;

    const seen = new Set();
    studentList = studentList.filter(s => {
      const key = `${s.school_id}|${s.academicYearId || ""}|${s.class_id || ""}|${s.sectionId || ""}|${s.roll_number}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const skippedInBatch = totalBeforeDedup - studentList.length;

    /* ===============================
        FIND EXISTING STUDENTS BY COMPOSITE KEY
    =============================== */
    const orConditions = studentList.map(s => ({
      school_id: s.school_id,
      academicYearId: s.academicYearId || null,
      class_id: s.class_id || null,
      sectionId: s.sectionId || null,
      roll_number: s.roll_number,
    }));

    const existingRecords = await Student.findAll({
      attributes: ["school_id", "academicYearId", "class_id", "sectionId", "roll_number"],
      where: { [Op.or]: orConditions },
      raw: true,
    });

    const existingKeys = new Set(
      existingRecords.map(r =>
        `${r.school_id}|${r.academicYearId || ""}|${r.class_id || ""}|${r.sectionId || ""}|${r.roll_number}`
      )
    );

    const newStudents = studentList.filter(
      s => !existingKeys.has(`${s.school_id}|${s.academicYearId || ""}|${s.class_id || ""}|${s.sectionId || ""}|${s.roll_number}`)
    );

    const skippedInDb = studentList.length - newStudents.length;
    const totalSkipped = skippedInBatch + skippedInDb;

    if (!newStudents.length) {
      return res.status(200).json({
        status: true,
        message: `All ${totalSkipped} student(s) already exist.`,
        inserted: 0,
        skipped: totalSkipped,
      });
    }

    const createdStudents = await Student.bulkCreate(newStudents);

    const classCounts = {};
    createdStudents.forEach((s) => {
      if (s.class_id) {
        classCounts[s.class_id] = (classCounts[s.class_id] || 0) + 1;
      }
    });
    const classIds = Object.keys(classCounts);
    if (classIds.length) {
      const { Class } = req.tenantModels;
      for (const classId of classIds) {
        await Class.increment("total_strength", { by: classCounts[classId], where: { id: classId } });
      }
    }

    const { Parent, ParentStudent } = req.tenantModels;
    for (let i = 0; i < createdStudents.length; i++) {
      const s = createdStudents[i];
      const src = newStudents[i];
      const parent = await findOrCreateParent(Parent, school_id, {
        father_name: src.father_name,
        mother_name: src.mother_name,
        father_email: src.father_email,
        mother_email: src.mother_email,
        father_phone: src.father_phone,
        mother_phone: src.mother_phone,
        father_occupation: src.father_occupation,
        mother_occupation: src.mother_occupation,
        parent_address: src.address,
      });
      if (parent) {
        await s.update({ parentId: parent.id });
        await ParentStudent.findOrCreate({
          where: { parentId: parent.id, studentId: s.id },
          defaults: { parentId: parent.id, studentId: s.id },
        });
      }
    }

    return res.status(201).json({
      status: true,
      message: `${createdStudents.length} student(s) added successfully.`,
      inserted: createdStudents.length,
      skipped: totalSkipped,
      data: createdStudents,
    });
  } catch (err) {
    console.error("Bulk Add Students Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// exports.addStudent = async (req, res) => {
//   try {
//     const {
//       first_name,
//       last_name,
//       gender,
//       date_of_birth,
//       blood_group,
//       address,
//       photo,
//       section,
//       roll_number,
//       admission_number,
//       admission_date,
//       school_code,
//     } = req.body;

//     if (!first_name || !gender || !roll_number || !school_code) {
//       return res.status(400).json({
//         status: false,
//         message: "First name, gender, roll number, and school code are required",
//       });
//     }

//     const { Student } = req.tenantModels;

//     const existingRoll = await Student.findOne({ where: { roll_number } });
//     if (existingRoll) {
//       return res.status(400).json({
//         status: false,
//         message: "Student with this roll number already exists",
//       });
//     }

//     if (admission_number) {
//       const existingAdmission = await Student.findOne({ where: { admission_number } });
//       if (existingAdmission) {
//         return res.status(400).json({
//           status: false,
//           message: "Student with this admission number already exists",
//         });
//       }
//     }

//     const newStudent = await Student.create({
//       first_name,
//       last_name,
//       gender,
//       date_of_birth,
//       blood_group,
//       address,
//       photo,
//       section,
//       roll_number,
//       admission_number,
//       admission_date,
//       school_code,
//       status: "active",
//     });

//     return res.status(201).json({
//       status: true,
//       message: "Student added successfully",
//       data: newStudent,
//     });
//   } catch (err) {
//     console.error("Add Student Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };
const findOrCreateParent = async (Parent, school_id, parentData) => {
  const {
    father_name, mother_name, father_email, mother_email,
    father_phone, mother_phone, father_occupation, mother_occupation,
    parent_address,
  } = parentData;

  if (!father_name && !mother_name && !father_email && !mother_email && !father_phone && !mother_phone) {
    return null;
  }

  let parent = null;
  if (father_email || mother_email) {
    parent = await Parent.findOne({
      where: {
        school_id,
        [Op.or]: [
          ...(father_email ? [{ father_email }] : []),
          ...(mother_email ? [{ mother_email }] : []),
        ],
      },
    });
  }
  if (!parent && (father_phone || mother_phone)) {
    parent = await Parent.findOne({
      where: {
        school_id,
        [Op.or]: [
          ...(father_phone ? [{ father_phone }] : []),
          ...(mother_phone ? [{ mother_phone }] : []),
        ],
      },
    });
  }

  if (parent) {
    const upd = {};
    if (father_name && !parent.father_name) upd.father_name = father_name;
    if (mother_name && !parent.mother_name) upd.mother_name = mother_name;
    if (father_occupation && !parent.father_occupation) upd.father_occupation = father_occupation;
    if (mother_occupation && !parent.mother_occupation) upd.mother_occupation = mother_occupation;
    if (parent_address && !parent.address) upd.address = parent_address;
    if (Object.keys(upd).length) await parent.update(upd);
    return parent;
  }

  return Parent.create({
    school_id,
    father_name: father_name || null,
    mother_name: mother_name || null,
    father_email: father_email || null,
    mother_email: mother_email || null,
    father_phone: father_phone || null,
    mother_phone: mother_phone || null,
    father_occupation: father_occupation || null,
    mother_occupation: mother_occupation || null,
    address: parent_address || null,
    status: "active",
  });
};

exports.addStudent = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const {
      first_name,
      last_name,
      gender,
      date_of_birth,
      blood_group,
      address,
      photo,
      class_id,
      sectionId,
      roll_number,
      admission_number,
      admission_date,
      school_code,
      academicYearId,
      father_name, mother_name, father_email, mother_email,
      father_phone, mother_phone, father_occupation, mother_occupation,
    } = req.body;

    // Extract uploaded image from S3
    const uploadedFile = req.files?.find(f => ["photo", "image"].some(p => f.fieldname.trim().startsWith(p)));
    const imageUrl = uploadedFile ? uploadedFile.location : (photo || null);

    const school_id = req.user.school_id;

    if (!first_name) {
      return res.status(400).json({ status: false, message: "first_name is required" });
    }
    if (!gender) {
      return res.status(400).json({ status: false, message: "gender is required" });
    }
    if (!roll_number) {
      return res.status(400).json({ status: false, message: "roll_number is required" });
    }
    if (!school_code) {
      return res.status(400).json({ status: false, message: "school_code is required" });
    }

    const { Student, Section } = req.tenantModels;

    const existingRoll = await Student.findOne({
      where: {
        roll_number: trimVal(roll_number),
        class_id: trimVal(class_id) || null,
        sectionId: trimVal(sectionId) || null,
        academicYearId: trimVal(academicYearId) || req.context.academicYearId || null,
      },
    });
    if (existingRoll) {
      return res.status(400).json({
        status: false,
        message: "Student with this roll number already exists in this class/section",
      });
    }

    if (admission_number) {
      const existingAdmission = await Student.findOne({ where: { admission_number: trimVal(admission_number) } });
      if (existingAdmission) {
        return res.status(400).json({
          status: false,
          message: "Student with this admission number already exists",
        });
      }
    }

    const trimmedSectionId = trimVal(sectionId);
    if (trimmedSectionId) {
      const sectionData = await Section.findByPk(trimmedSectionId);

      if (!sectionData) {
        return res.status(404).json({
          status: false,
          message: "Section not found",
        });
      }

      const currentStrength = await Student.count({
        where: { sectionId: trimmedSectionId, academicYearId: sectionData.academicYearId, status: "active" },
      });

      if (currentStrength >= sectionData.totalStrength) {
        return res.status(400).json({
          status: false,
          message: "Section strength limit reached",
        });
      }
    }

    const newStudent = await Student.create({
      school_id,
      first_name: trimVal(first_name),
      last_name: trimVal(last_name),
      gender: trimVal(gender),
      date_of_birth: trimVal(date_of_birth),
      blood_group: trimVal(blood_group),
      address: trimVal(address),
      photo: imageUrl,
      class_id: trimVal(class_id),
      sectionId: trimVal(sectionId),
      roll_number: trimVal(roll_number),
      admission_number: trimVal(admission_number),
      admission_date: trimVal(admission_date),
      school_code: trimVal(school_code),
      academicYearId: trimVal(academicYearId) || req.context.academicYearId || null,
      status: "active",
    });

    const { Parent, ParentStudent } = req.tenantModels;
    const parent = await findOrCreateParent(Parent, school_id, {
      father_name, mother_name, father_email, mother_email,
      father_phone, mother_phone, father_occupation, mother_occupation,
      parent_address: address,
    });
    if (parent) {
      await newStudent.update({ parentId: parent.id });
      await ParentStudent.findOrCreate({
        where: { parentId: parent.id, studentId: newStudent.id },
        defaults: { parentId: parent.id, studentId: newStudent.id },
      });
    }

    if (trimVal(class_id)) {
      const { Class } = req.tenantModels;
      await Class.increment("total_strength", { by: 1, where: { id: trimVal(class_id) } });
    }

    if (trimmedSectionId) {
      const sectionData = await Section.findByPk(trimmedSectionId);
      const currentStrength = await Student.count({
        where: { sectionId: trimmedSectionId, academicYearId: sectionData.academicYearId, status: "active" },
      });

      return res.status(201).json({
        status: true,
        message: "Student added successfully",
        currentStrength,
        availableSeats: sectionData.totalStrength - currentStrength,
        data: newStudent,
      });
    }

    return res.status(201).json({
      status: true,
      message: "Student added successfully",
      data: newStudent,
    });
  } catch (err) {
    console.error("Add Student Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudents = async (req, res) => {
  try {
    const { class_id, sectionId, status, gender, academicYearId } = req.query;
    const school_id = req.user.school_id;

    const { Student, Parent } = req.tenantModels;

    const where = { school_id };
    if (class_id) where.class_id = trimVal(class_id);
    if (sectionId) where.sectionId = trimVal(sectionId);
    const ayId = academicYearId || req.context.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }
    if (status) where.status = status;
    if (gender) where.gender = gender;

    const students = await Student.findAll({
      where,
      include: [
        {
          association: "classDetail",
          attributes: ["id", "class_name"],
        },
        {
          association: "sectionDetail",
          attributes: ["id", "sectionName"],
        },
        {
          association: "academicYear",
          attributes: ["id", "yearName"],
        },
        {
          model: Parent,
          as: "parents",
          attributes: ["id", "father_name", "mother_name", "father_email", "mother_email", "father_phone", "mother_phone"],
          through: { attributes: [] },
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: students.length,
      data: students,
    });
  } catch (err) {
    console.error("Get Students Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// exports.getStudentById = async (req, res) => {
//   try {
//     const { id } = req.params;

//     const { Student } = req.tenantModels;

//     const student = await Student.findByPk(id);

//     if (!student) {
//       return res.status(404).json({
//         status: false,
//         message: "Student not found",
//       });
//     }

//     return res.status(200).json({
//       status: true,
//       data: student,
//     });
//   } catch (err) {
//     console.error("Get Student Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };
exports.getStudentById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Student, Parent, Section, Staff } = req.tenantModels;

    const student = await Student.findByPk(id, {
      include: [
        {
          association: "classDetail",
          attributes: ["id", "class_name"],
        },
        {
          association: "sectionDetail",
          attributes: ["id", "sectionName"],
        },
        {
          association: "academicYear",
          attributes: ["id", "yearName"],
        },
      ],
    });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    const parents = await Parent.findAll({
      include: [
        {
          model: Student,
          as: "students",
          where: { id },
          attributes: [],
          through: { attributes: [] },
        },
      ],
      attributes: [
        "id",
        "father_name",
        "mother_name",
        "father_phone",
        "mother_phone",
        "father_email",
        "mother_email",
        "father_occupation",
        "mother_occupation",
        "father_image",
        "mother_image",
        "address",
      ],
    });

    let parentList = parents.map(p => p.get({ plain: true }));

    if (!parentList.length && student.parentId) {
      const parentById = await Parent.findByPk(student.parentId, {
        attributes: [
          "id",
          "father_name",
          "mother_name",
          "father_phone",
          "mother_phone",
          "father_email",
          "mother_email",
          "father_occupation",
          "mother_occupation",
          "father_image",
          "mother_image",
          "address",
        ],
      });
      if (parentById) {
        parentList = [parentById.get({ plain: true })];
      }
    }

    const parentData = parentList[0] || {};
    const phone = parentData.father_phone || parentData.mother_phone || null;
    const email = parentData.father_email || parentData.mother_email || null;

    let classTeacher = null;
    if (student.sectionId) {
      const section = await Section.findByPk(student.sectionId, {
        include: [{ model: Staff, as: "classTeacher" }],
      });
      if (section && section.classTeacher) {
        const ct = section.classTeacher;
        classTeacher = {
          id: ct.id,
          employee_id: ct.emp_number,
          first_name: ct.name ? ct.name.split(" ")[0] || ct.name : null,
          last_name: ct.name ? ct.name.split(" ").slice(1).join(" ") || null : null,
          phone: ct.phone,
          email: ct.email,
          photo: ct.photo || null,
        };
      }
    }

    return res.status(200).json({
      status: true,
      data: {
        id: student.id,
        first_name: student.first_name,
        last_name: student.last_name,
        roll_number: student.roll_number,
        admission_number: student.admission_number,
        gender: student.gender,
        date_of_birth: student.date_of_birth,
        blood_group: student.blood_group,
        phone,
        email,
        address: student.address,
        photo: student.photo,
        classId: student.class_id,
        sectionId: student.sectionId,
        academicYearId: student.academicYearId,
        studentName: [student.first_name, student.last_name].filter(Boolean).join(" "),
        classDetail: student.classDetail,
        sectionDetail: student.sectionDetail,
        academicYear: student.academicYear,
        parentDetail: parentList,
        classTeacher,
      },
    });
  } catch (err) {
    console.error("Get Student Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};
exports.updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ status: false, message: "Request body is required" });
    }

    const { Student } = req.tenantModels;

    const student = await Student.findOne({ where: { id, school_id } });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    const allowedFields = [
      "first_name", "last_name", "gender", "date_of_birth", "blood_group",
      "address", "photo", "class_id", "sectionId", "roll_number",
      "admission_number", "admission_date", "academicYearId", "school_code",
    ];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.roll_number) updates.roll_number = trimVal(updates.roll_number);
    if (updates.admission_number) updates.admission_number = trimVal(updates.admission_number);
    if (updates.class_id) updates.class_id = trimVal(updates.class_id);
    if (updates.sectionId) updates.sectionId = trimVal(updates.sectionId);
    if (updates.academicYearId) updates.academicYearId = trimVal(updates.academicYearId);

    if (updates.roll_number && updates.roll_number !== student.roll_number) {
      const existing = await Student.findOne({ where: { roll_number: updates.roll_number } });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Student with this roll number already exists",
        });
      }
    }

    if (updates.admission_number && updates.admission_number !== student.admission_number) {
      const existing = await Student.findOne({ where: { admission_number: updates.admission_number } });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Student with this admission number already exists",
        });
      }
    }

    const oldClassId = student.class_id;
    const newClassId = updates.class_id;

    await student.update(updates);

    if (newClassId && newClassId !== oldClassId) {
      const { Class } = req.tenantModels;
      if (oldClassId) {
        await Class.decrement("total_strength", { by: 1, where: { id: oldClassId } });
      }
      await Class.increment("total_strength", { by: 1, where: { id: newClassId } });
    }

    const { father_name, mother_name, father_email, mother_email, father_phone, mother_phone, father_occupation, mother_occupation } = req.body;
    if (father_name || mother_name || father_email || mother_email || father_phone || mother_phone) {
      const { Parent, ParentStudent } = req.tenantModels;
      const parent = await findOrCreateParent(Parent, school_id, {
        father_name, mother_name, father_email, mother_email,
        father_phone, mother_phone, father_occupation, mother_occupation,
        parent_address: req.body.address || student.address,
      });
      if (parent) {
        await student.update({ parentId: parent.id });
        await ParentStudent.findOrCreate({
          where: { parentId: parent.id, studentId: student.id },
          defaults: { parentId: parent.id, studentId: student.id },
        });
      }
    }

    return res.status(200).json({
      status: true,
      message: "Student updated successfully",
      data: student,
    });
  } catch (err) {
    console.error("Update Student Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.studentLogin = async (req, res) => {
  try {
    const { school_code, admission_number } = req.body;

    if (!school_code || !admission_number) {
      return res.status(400).json({
        status: false,
        message: "school_code and admission_number are required",
      });
    }

    const org = await school.findOne({ where: { school_code: school_code.trim() } });
    if (!org) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    if (!org.is_active) {
      return res.status(403).json({
        status: false,
        message: org.locked_reason || "Your subscription has expired. Please renew your subscription.",
      });
    }

    if (org.subscription_status === "CANCELLED") {
      return res.status(403).json({
        status: false,
        message: "Your subscription has been cancelled. Please contact support.",
      });
    }

    const tenantSequelize = connectTenant(org.db_name);
    const { Student } = await defineTenantModels(tenantSequelize);

    const student = await Student.findOne({
      where: { admission_number: admission_number.trim(), school_code: school_code.trim() },
    });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    if (student.status !== "active") {
      return res.status(403).json({
        status: false,
        message: "Student account is inactive",
      });
    }

    const token = jwt.sign(
      {
        id: student.id,
        organization_id: org.id,
        school_id: student.school_id,
        type: "student",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const redisClient = require("../../../config/redis");
    const cacheKey = `tenant_ctx:${org.id}:${student.id}`;
    await redisClient.set(
      cacheKey,
      JSON.stringify({
        organization_id: org.id,
        db_name: org.db_name,
        role: null,
        permissions: [],
      }),
      { EX: 60 * 60 * 24 }
    );

    return res.status(200).json({
      status: true,
      message: "Student login successful",
      token,
      data: {
        id: student.id,
        first_name: student.first_name,
        last_name: student.last_name,
        roll_number: student.roll_number,
        admission_number: student.admission_number,
        class_id: student.class_id,
        sectionId: student.sectionId,
        school_code: student.school_code,
      },
    });
  } catch (err) {
    console.error("Student Login Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const { Student } = req.tenantModels;

    const student = await Student.findOne({ where: { id, school_id } });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    await student.update({ status: "inactive" });

    if (student.class_id) {
      const { Class } = req.tenantModels;
      await Class.decrement("total_strength", { by: 1, where: { id: student.class_id } });
    }

    return res.status(200).json({
      status: true,
      message: "Student deactivated successfully",
    });
  } catch (err) {
    console.error("Delete Student Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudentsByTeacherId = async (req, res) => {
  try {
    const { teacher_id } = req.query;

    if (!teacher_id) {
      return res.status(400).json({ status: false, message: "teacher_id is required" });
    }

    const { Subject, Section, Student, Class, Attendance, FeeTransaction, AcademicYear } = req.tenantModels;

    const subjects = await Subject.findAll({
      where: { teacher_id },
      attributes: ["class_id", "sectionid"],
    });

    const classTeacherSections = await Section.findAll({
      where: { classTeacherId: teacher_id },
      attributes: ["classId", "id"],
    });

    const pairSet = new Set();
    const pairs = [];

    subjects.forEach((s) => {
      const key = `${s.class_id}_${s.sectionid}`;
      if (!pairSet.has(key)) {
        pairSet.add(key);
        pairs.push({ class_id: s.class_id, section_id: s.sectionid });
      }
    });

    classTeacherSections.forEach((s) => {
      const key = `${s.classId}_${s.id}`;
      if (!pairSet.has(key)) {
        pairSet.add(key);
        pairs.push({ class_id: s.classId, section_id: s.id });
      }
    });

    if (!pairs.length) {
      return res.status(404).json({
        status: false,
        message: "No classes are assigned to this teacher",
      });
    }

    const studentWhere = {
      status: "active",
      ...(req.context.academicYearId ? { academicYearId: req.context.academicYearId } : {}),
      [Op.or]: pairs.map((p) => ({
        class_id: p.class_id,
        sectionId: p.section_id,
      })),
    };

    const students = await Student.findAll({
      where: studentWhere,
      include: [
        { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
        { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
        { model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] },
      ],
      order: [["roll_number", "ASC"]],
    });

    if (!students.length) {
      return res.status(200).json({ status: true, count: 0, data: [] });
    }

    const studentIds = students.map((s) => s.id);

    const allAttendance = await Attendance.findAll({
      where: { studentId: studentIds },
      attributes: ["studentId", "status"],
      raw: true,
    });

    const attendanceCounts = {};
    allAttendance.forEach((a) => {
      if (!attendanceCounts[a.studentId]) {
        attendanceCounts[a.studentId] = { total: 0, present: 0 };
      }
      attendanceCounts[a.studentId].total += 1;
      if (a.status === "present") attendanceCounts[a.studentId].present += 1;
    });

    const feeTransactions = await FeeTransaction.findAll({
      where: { studentId: studentIds },
      attributes: ["studentId", "status"],
      raw: true,
    });

    const feeMap = {};
    feeTransactions.forEach((ft) => {
      const current = feeMap[ft.studentId];
      if (!current || current === "paid") {
        feeMap[ft.studentId] = ft.status;
      }
    });

    const data = students.map((student) => {
      const rawFeeStatus = feeMap[student.id];
      let fee_status = "Pending";
      if (rawFeeStatus === "paid") fee_status = "Paid";
      else if (rawFeeStatus === "partial") fee_status = "Partial";

      const counts = attendanceCounts[student.id];
      const percentage = counts && counts.total > 0
        ? Number(((counts.present / counts.total) * 100).toFixed(2))
        : 0;

      return {
        student_id: student.id,
        roll_number: student.roll_number,
        student_name: `${student.first_name} ${student.last_name}`.trim(),
        class: student.classDetail?.class_name || null,
        section: student.sectionDetail?.sectionName || null,
        academic_year: student.academicYear?.yearName || null,
        attendance_percentage: percentage,
        attendance_total: counts?.total || 0,
        attendance_present: counts?.present || 0,
        fee_status,
        action: { view: true },
      };
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Students By Teacher Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

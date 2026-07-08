const { Op } = require("sequelize");

const VALID_ACTIONS = ["PROMOTE", "REPEAT", "DROPOUT", "TRANSFERRED", "GRADUATED"];

async function validatePromotions(sourceAyId, targetAyId, students, models) {
  const { Student, Class, Section } = models;

  const studentIds = students.map((s) => s.studentId);
  const existingStudents = await Student.findAll({
    where: { id: { [Op.in]: studentIds } },
    attributes: ["id", "status"],
    raw: true,
  });
  const existingIds = new Set(existingStudents.map((s) => s.id));
  const missingIds = studentIds.filter((id) => !existingIds.has(id));
  if (missingIds.length) {
    throw new Error(`Students not found: ${missingIds.join(", ")}`);
  }

  for (const s of students) {
    if (!VALID_ACTIONS.includes(s.action)) {
      throw new Error(`Invalid action "${s.action}" for student ${s.studentId}. Valid: ${VALID_ACTIONS.join(", ")}`);
    }
    if (s.action === "PROMOTE") {
      if (!s.classId) throw new Error(`classId required for PROMOTE action on student ${s.studentId}`);
      const cls = await Class.findByPk(s.classId, { attributes: ["id"] });
      if (!cls) throw new Error(`Class ${s.classId} not found for student ${s.studentId}`);
      if (s.sectionId) {
        const sec = await Section.findByPk(s.sectionId, { attributes: ["id"] });
        if (!sec) throw new Error(`Section ${s.sectionId} not found for student ${s.studentId}`);
      }
    }
    if (s.action === "REPEAT") {
      if (!s.classId) throw new Error(`classId required for REPEAT action on student ${s.studentId}`);
      const cls = await Class.findByPk(s.classId, { attributes: ["id"] });
      if (!cls) throw new Error(`Class ${s.classId} not found for student ${s.studentId}`);
    }
  }
}

async function createPromotedRecord(sourceAyId, targetAyId, studentId, overrides, models, transaction) {
  const { Student } = models;
  const sourceStudent = await Student.findOne({
    where: { id: studentId, academicYearId: sourceAyId },
    raw: true,
    transaction,
  });
  const base = sourceStudent || await Student.findByPk(studentId, { raw: true, transaction });
  if (!base) throw new Error(`Student ${studentId} not found`);

  const newRecord = {
    school_id: base.school_id,
    first_name: base.first_name,
    last_name: base.last_name,
    gender: base.gender,
    date_of_birth: base.date_of_birth,
    blood_group: base.blood_group,
    address: base.address,
    photo: base.photo,
    roll_number: "0",
    admission_number: base.admission_number,
    admission_date: base.admission_date,
    school_code: base.school_code,
    parentId: base.parentId,
    academicYearId: targetAyId,
    ...overrides,
    status: "active",
  };

  await Student.create(newRecord, { transaction });
}

async function resequenceRollNumbers(targetAcademicYearId, models, transaction) {
  const { Student } = models;

  const students = await Student.findAll({
    where: { academicYearId: targetAcademicYearId, status: "active" },
    attributes: ["id", "class_id", "sectionId"],
    order: [["class_id", "ASC"], ["sectionId", "ASC"], ["first_name", "ASC"], ["last_name", "ASC"]],
    transaction,
  });

  const groups = {};
  for (const student of students) {
    const key = `${student.class_id}|${student.sectionId || "null"}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(student);
  }

  for (const group of Object.values(groups)) {
    for (let i = 0; i < group.length; i++) {
      await Student.update(
        { roll_number: String(i + 1) },
        { where: { id: group[i].id }, transaction }
      );
    }
  }
}

async function executePromotions(sourceAyId, targetAyId, students, models, transaction, idMap) {
  const { Student } = models;

  for (const s of students) {
    switch (s.action) {
      case "PROMOTE":
        await createPromotedRecord(sourceAyId, targetAyId, s.studentId, {
          class_id: s.classId,
          sectionId: s.sectionId || null,
        }, models, transaction);
        break;

      case "REPEAT": {
        const src = await Student.findOne({
          where: { id: s.studentId, academicYearId: sourceAyId },
          attributes: ["sectionId"],
          raw: true,
          transaction,
        });
        await createPromotedRecord(sourceAyId, targetAyId, s.studentId, {
          class_id: s.classId,
          sectionId: src?.sectionId || null,
        }, models, transaction);
        break;
      }

      case "DROPOUT":
        await Student.update(
          { status: "inactive" },
          { where: { id: s.studentId, academicYearId: sourceAyId }, transaction }
        );
        break;

      case "TRANSFERRED":
        await Student.update(
          { status: "transferred" },
          { where: { id: s.studentId, academicYearId: sourceAyId }, transaction }
        );
        break;

      case "GRADUATED":
        await Student.update(
          { status: "graduated" },
          { where: { id: s.studentId, academicYearId: sourceAyId }, transaction }
        );
        break;
    }
  }

  await resequenceRollNumbers(targetAyId, models, transaction);
}

module.exports = { validatePromotions, createPromotedRecord, resequenceRollNumbers, executePromotions, VALID_ACTIONS };

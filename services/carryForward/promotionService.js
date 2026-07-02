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

async function executePromotions(sourceAyId, targetAyId, students, models, transaction, idMap) {
  const { Student } = models;

  for (const s of students) {
    switch (s.action) {
      case "PROMOTE": {
        const sourceStudent = await Student.findOne({
          where: { id: s.studentId, academicYearId: sourceAyId },
          raw: true,
          transaction,
        });
        if (!sourceStudent) {
          const fallback = await Student.findByPk(s.studentId, { raw: true, transaction });
          if (!fallback) throw new Error(`Student ${s.studentId} not found`);
          const newRecord = {
            school_id: fallback.school_id,
            first_name: fallback.first_name,
            last_name: fallback.last_name,
            gender: fallback.gender,
            date_of_birth: fallback.date_of_birth,
            blood_group: fallback.blood_group,
            address: fallback.address,
            photo: fallback.photo,
            class_id: s.classId,
            sectionId: s.sectionId || null,
            roll_number: fallback.roll_number,
            admission_number: fallback.admission_number,
            admission_date: fallback.admission_date,
            academicYearId: targetAyId,
            school_code: fallback.school_code,
            parentId: fallback.parentId,
            status: "active",
          };
          await Student.create(newRecord, { transaction });
        } else {
          const newRecord = {
            school_id: sourceStudent.school_id,
            first_name: sourceStudent.first_name,
            last_name: sourceStudent.last_name,
            gender: sourceStudent.gender,
            date_of_birth: sourceStudent.date_of_birth,
            blood_group: sourceStudent.blood_group,
            address: sourceStudent.address,
            photo: sourceStudent.photo,
            class_id: s.classId,
            sectionId: s.sectionId || null,
            roll_number: sourceStudent.roll_number,
            admission_number: sourceStudent.admission_number,
            admission_date: sourceStudent.admission_date,
            academicYearId: targetAyId,
            school_code: sourceStudent.school_code,
            parentId: sourceStudent.parentId,
            status: "active",
          };
          await Student.create(newRecord, { transaction });
        }
        break;
      }

      case "REPEAT": {
        const sourceStudent = await Student.findOne({
          where: { id: s.studentId, academicYearId: sourceAyId },
          raw: true,
          transaction,
        });
        if (!sourceStudent) {
          const fallback = await Student.findByPk(s.studentId, { raw: true, transaction });
          if (!fallback) throw new Error(`Student ${s.studentId} not found`);
          const newRecord = {
            school_id: fallback.school_id,
            first_name: fallback.first_name,
            last_name: fallback.last_name,
            gender: fallback.gender,
            date_of_birth: fallback.date_of_birth,
            blood_group: fallback.blood_group,
            address: fallback.address,
            photo: fallback.photo,
            class_id: s.classId,
            sectionId: fallback.sectionId,
            roll_number: fallback.roll_number,
            admission_number: fallback.admission_number,
            admission_date: fallback.admission_date,
            academicYearId: targetAyId,
            school_code: fallback.school_code,
            parentId: fallback.parentId,
            status: "active",
          };
          await Student.create(newRecord, { transaction });
        } else {
          const newRecord = {
            school_id: sourceStudent.school_id,
            first_name: sourceStudent.first_name,
            last_name: sourceStudent.last_name,
            gender: sourceStudent.gender,
            date_of_birth: sourceStudent.date_of_birth,
            blood_group: sourceStudent.blood_group,
            address: sourceStudent.address,
            photo: sourceStudent.photo,
            class_id: s.classId,
            sectionId: sourceStudent.sectionId,
            roll_number: sourceStudent.roll_number,
            admission_number: sourceStudent.admission_number,
            admission_date: sourceStudent.admission_date,
            academicYearId: targetAyId,
            school_code: sourceStudent.school_code,
            parentId: sourceStudent.parentId,
            status: "active",
          };
          await Student.create(newRecord, { transaction });
        }
        break;
      }

      case "DROPOUT":
        await Student.update(
          { status: "inactive" },
          { where: { id: s.studentId }, transaction }
        );
        break;

      case "TRANSFERRED":
        await Student.update(
          { status: "transferred" },
          { where: { id: s.studentId }, transaction }
        );
        break;

      case "GRADUATED":
        await Student.update(
          { status: "graduated" },
          { where: { id: s.studentId }, transaction }
        );
        break;
    }
  }
}

module.exports = { validatePromotions, executePromotions, VALID_ACTIONS };

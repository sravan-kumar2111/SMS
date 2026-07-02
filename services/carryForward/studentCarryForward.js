async function preview(sourceAyId, models) {
  const { Student } = models;
  return Student.count({ where: { academicYearId: sourceAyId, status: "active" } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Student, Class, Section } = models;
  const students = await Student.findAll({
    where: { academicYearId: sourceAyId, status: "active" },
    raw: true,
    transaction,
  });

  const existing = await Student.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "admission_number"],
    raw: true,
    transaction,
  });
  const existingByAdmissionNumber = new Map(existing.map((s) => [s.admission_number, s.id]));

  for (const student of students) {
    const oldId = student.id;
    const oldClassId = student.class_id;
    const oldSectionId = student.sectionId;
    const newClassId = idMap[`class:${oldClassId}`] || oldClassId;
    const newSectionId = idMap[`section:${oldSectionId}`] || oldSectionId;

    const alreadyCarried = existingByAdmissionNumber.get(student.admission_number);
    if (alreadyCarried) {
      idMap[`student:${oldId}`] = alreadyCarried;
      continue;
    }

    const newRecord = {
      school_id: student.school_id,
      first_name: student.first_name,
      last_name: student.last_name,
      gender: student.gender,
      date_of_birth: student.date_of_birth,
      blood_group: student.blood_group,
      address: student.address,
      photo: student.photo,
      class_id: newClassId,
      sectionId: newSectionId,
      roll_number: student.roll_number,
      admission_number: student.admission_number,
      admission_date: student.admission_date,
      academicYearId: targetAyId,
      school_code: student.school_code,
      parentId: student.parentId,
      status: "active",
    };
    const created = await Student.create(newRecord, { transaction });
    idMap[`student:${oldId}`] = created.id;
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Student } = models;
  const count = await Student.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

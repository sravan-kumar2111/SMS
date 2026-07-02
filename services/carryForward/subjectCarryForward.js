async function preview(sourceAyId, models) {
  const { Subject } = models;
  return Subject.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Subject } = models;
  const subjects = await Subject.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await Subject.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "subject_name", "class_id", "sectionid"],
    raw: true,
    transaction,
  });
  const existingByKey = new Map(
    existing.map((s) => [`${s.subject_name}|${s.class_id}|${s.sectionid}`, s.id])
  );

  for (const sub of subjects) {
    const oldId = sub.id;
    const oldClassId = sub.class_id;
    const oldSectionId = sub.sectionid;
    const newClassId = idMap[`class:${oldClassId}`] || oldClassId;
    const newSectionId = idMap[`section:${oldSectionId}`] || oldSectionId;

    const key = `${sub.subject_name}|${newClassId}|${newSectionId}`;
    const alreadyCarried = existingByKey.get(key);
    if (alreadyCarried) {
      idMap[`subject:${oldId}`] = alreadyCarried;
      continue;
    }

    const newRecord = {
      subject_name: sub.subject_name,
      class_id: newClassId,
      teacher_id: sub.teacher_id,
      academicYearId: targetAyId,
      sectionid: newSectionId,
    };
    const created = await Subject.create(newRecord, { transaction });
    idMap[`subject:${oldId}`] = created.id;
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Subject } = models;
  const count = await Subject.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

async function preview(sourceAyId, models) {
  const { Section } = models;
  return Section.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Section } = models;
  const sections = await Section.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await Section.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "sectionName", "classId"],
    raw: true,
    transaction,
  });
  const existingByKey = new Map(existing.map((s) => [`${s.sectionName}|${s.classId}`, s.id]));

  for (const sec of sections) {
    const oldId = sec.id;
    const oldClassId = sec.classId;
    const newClassId = idMap[`class:${oldClassId}`] || oldClassId;

    const alreadyCarried = existingByKey.get(`${sec.sectionName}|${newClassId}`);
    if (alreadyCarried) {
      idMap[`section:${oldId}`] = alreadyCarried;
      continue;
    }

    const newRecord = {
      sectionName: sec.sectionName,
      classTeacherId: sec.classTeacherId,
      classId: newClassId,
      academicYearId: targetAyId,
      totalStrength: sec.totalStrength || 0,
    };
    const created = await Section.create(newRecord, { transaction });
    idMap[`section:${oldId}`] = created.id;
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Section } = models;
  const count = await Section.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

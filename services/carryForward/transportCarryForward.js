async function preview(sourceAyId, models) {
  const { TransportFee } = models;
  return TransportFee.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { TransportFee } = models;
  const routes = await TransportFee.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await TransportFee.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "slab_name", "class_id", "section_id", "student_id"],
    raw: true,
    transaction,
  });
  const existingByKey = new Map(
    existing.map((r) => [`${r.slab_name}|${r.class_id}|${r.section_id}|${r.student_id}`, r.id])
  );

  for (const r of routes) {
    const oldClassId = r.class_id;
    const oldSectionId = r.section_id;
    const newClassId = idMap[`class:${oldClassId}`] || oldClassId;
    const newSectionId = idMap[`section:${oldSectionId}`] || oldSectionId;

    const key = `${r.slab_name}|${newClassId}|${newSectionId}|${r.student_id}`;
    if (existingByKey.has(key)) {
      continue;
    }

    const newRecord = {
      feehead_id: r.feehead_id,
      slab_name: r.slab_name,
      from_km: r.from_km,
      to_km: r.to_km,
      student_id: r.student_id,
      section_id: newSectionId,
      class_id: newClassId,
      monthly_fee: r.monthly_fee,
      annual_fee: r.annual_fee,
      academicYearId: targetAyId,
    };
    await TransportFee.create(newRecord, { transaction });
  }
}

async function alreadyCarried(targetAyId, models) {
  const { TransportFee } = models;
  const count = await TransportFee.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

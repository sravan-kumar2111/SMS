async function preview(sourceAyId, models) {
  const { Class } = models;
  return Class.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Class } = models;
  const classes = await Class.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await Class.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "class_name"],
    raw: true,
    transaction,
  });
  const existingByName = new Map(existing.map((c) => [c.class_name, c.id]));

  for (const cls of classes) {
    const oldId = cls.id;

    const alreadyCarried = existingByName.get(cls.class_name);
    if (alreadyCarried) {
      idMap[`class:${oldId}`] = alreadyCarried;
      continue;
    }

    const newRecord = {
      class_name: cls.class_name,
      academicYearId: targetAyId,
      status: cls.status || "active",
      total_strength: 0,
    };
    const created = await Class.create(newRecord, { transaction });
    idMap[`class:${oldId}`] = created.id;
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Class } = models;
  const count = await Class.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

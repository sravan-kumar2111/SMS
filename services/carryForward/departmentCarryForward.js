async function preview(sourceAyId, models) {
  const { Department } = models;
  return Department.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Department } = models;
  const departments = await Department.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await Department.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "departmentName"],
    raw: true,
    transaction,
  });
  const existingByName = new Map(existing.map((d) => [d.departmentName, d.id]));

  for (const dept of departments) {
    const oldId = dept.id;

    const alreadyCarried = existingByName.get(dept.departmentName);
    if (alreadyCarried) {
      idMap[`department:${oldId}`] = alreadyCarried;
      continue;
    }

    const created = await Department.create(
      {
        departmentName: dept.departmentName,
        academicYearId: targetAyId,
      },
      { transaction }
    );
    idMap[`department:${oldId}`] = created.id;
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Department } = models;
  const count = await Department.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

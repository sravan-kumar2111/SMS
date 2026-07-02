async function preview(sourceAyId, models) {
  const { Payroll } = models;
  return Payroll.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Payroll } = models;
  const payrolls = await Payroll.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await Payroll.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "staff_id"],
    raw: true,
    transaction,
  });
  const existingByStaffId = new Map(existing.map((p) => [p.staff_id, p.id]));

  for (const p of payrolls) {
    const newStaffId = idMap[`staff:${p.staff_id}`] || p.staff_id;

    if (existingByStaffId.has(newStaffId)) {
      continue;
    }

    const newRecord = {
      staff_id: newStaffId,
      pf_percentage: p.pf_percentage,
      hra: p.hra,
      professional_tax: p.professional_tax,
      transport_allowance: p.transport_allowance,
      tds_monthly: p.tds_monthly,
      other_allowance: p.other_allowance,
      salary: p.salary,
      effective_from: p.effective_from,
      academicYearId: targetAyId,
    };
    await Payroll.create(newRecord, { transaction });
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Payroll } = models;
  const count = await Payroll.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

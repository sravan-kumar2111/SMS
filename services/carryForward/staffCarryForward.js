async function preview(sourceAyId, models) {
  const { Staff } = models;
  return Staff.count({ where: { academicYearId: sourceAyId } });
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { Staff } = models;
  const staffList = await Staff.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existing = await Staff.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "emp_number"],
    raw: true,
    transaction,
  });
  const existingByEmpNumber = new Map(existing.map((s) => [s.emp_number, s.id]));

  for (const staff of staffList) {
    const oldId = staff.id;

    const alreadyCarried = existingByEmpNumber.get(staff.emp_number);
    if (alreadyCarried) {
      idMap[`staff:${oldId}`] = alreadyCarried;
      continue;
    }

    const newRecord = {
      school_id: staff.school_id,
      name: staff.name,
      email: staff.email,
      phone: staff.phone,
      emp_number: staff.emp_number,
      qualification: staff.qualification,
      salary: staff.salary,
      bank_account_name: staff.bank_account_name,
      bank_account_number: staff.bank_account_number,
      ifsc_code: staff.ifsc_code,
      date_of_birth: staff.date_of_birth,
      date_of_join: staff.date_of_join,
      status: staff.status,
      is_verified: staff.is_verified,
      role: staff.role,
      academicYearId: targetAyId,
      school_code: staff.school_code,
      department_id: staff.department_id,
    };
    const created = await Staff.create(newRecord, { transaction });
    idMap[`staff:${oldId}`] = created.id;
  }
}

async function alreadyCarried(targetAyId, models) {
  const { Staff } = models;
  const count = await Staff.count({ where: { academicYearId: targetAyId } });
  return count > 0;
}

module.exports = { preview, execute, alreadyCarried };

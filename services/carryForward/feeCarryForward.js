async function preview(sourceAyId, models) {
  const { FeeHeadMaster, FeeStructure, FeeConcession, StudentFeeAssignment } = models;
  const counts = {};
  counts.fee_heads = await FeeHeadMaster.count();
  counts.fee_structures = await FeeStructure.count({ where: { academicYearId: sourceAyId } });
  counts.concessions = await FeeConcession.count({ where: { academicYearId: sourceAyId } });
  counts.student_fee_assignments = 0; // counted via fee_structures
  return counts;
}

async function execute(sourceAyId, targetAyId, models, transaction, idMap) {
  const { FeeHeadMaster, FeeStructure, FeeConcession, StudentFeeAssignment } = models;

  // Fee Heads are global masters (not scoped by academicYearId) — reuse by name instead
  // of re-copying them (and duplicating) on every single carry-forward run.
  const feeHeads = await FeeHeadMaster.findAll({ raw: true, transaction });
  const existingFeeHeadsByName = new Map(feeHeads.map((fh) => [fh.feeName, fh.id]));
  const feeHeadIdMap = {};
  for (const fh of feeHeads) {
    const oldId = fh.id;

    const alreadyExists = existingFeeHeadsByName.get(fh.feeName);
    if (alreadyExists) {
      feeHeadIdMap[oldId] = alreadyExists;
      continue;
    }

    const newRecord = {
      feeName: fh.feeName,
      displayOrder: fh.displayOrder,
      description: fh.description,
      status: fh.status || "ACTIVE",
    };
    const created = await FeeHeadMaster.create(newRecord, { transaction });
    feeHeadIdMap[oldId] = created.id;
  }

  // Fee Structures - copy from source AY
  const feeStructures = await FeeStructure.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existingFeeStructures = await FeeStructure.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "feeHeadId", "classId", "sectionId"],
    raw: true,
    transaction,
  });
  const existingFsByKey = new Map(
    existingFeeStructures.map((fs) => [`${fs.feeHeadId}|${fs.classId}|${fs.sectionId}`, fs.id])
  );

  const fsIdMap = {};
  for (const fs of feeStructures) {
    const oldId = fs.id;
    const oldClassId = fs.classId;
    const oldSectionId = fs.sectionId;
    const oldFeeHeadId = fs.feeHeadId;
    const newClassId = idMap[`class:${oldClassId}`] || oldClassId;
    const newSectionId = idMap[`section:${oldSectionId}`] || oldSectionId;
    const newFeeHeadId = feeHeadIdMap[oldFeeHeadId] || oldFeeHeadId;

    const alreadyCarried = existingFsByKey.get(`${newFeeHeadId}|${newClassId}|${newSectionId}`);
    if (alreadyCarried) {
      fsIdMap[oldId] = alreadyCarried;
      continue;
    }

    const newRecord = {
      feeHeadId: newFeeHeadId,
      academicYearId: targetAyId,
      classId: newClassId,
      sectionId: newSectionId,
      amount: fs.amount,
      dueDate: fs.dueDate,
      isMandatory: fs.isMandatory,
      applicableTo: fs.applicableTo || "ALL_STUDENTS",
      allowConcession: fs.allowConcession,
      concessionTypes: fs.concessionTypes || [],
      billingCycle: fs.billingCycle,
      status: fs.status || "ACTIVE",
    };
    const created = await FeeStructure.create(newRecord, { transaction });
    fsIdMap[oldId] = created.id;
  }

  // Concessions - copy from source AY
  const concessions = await FeeConcession.findAll({
    where: { academicYearId: sourceAyId },
    raw: true,
    transaction,
  });

  const existingConcessions = await FeeConcession.findAll({
    where: { academicYearId: targetAyId },
    attributes: ["id", "studentId", "feeStructureId"],
    raw: true,
    transaction,
  });
  const existingConcessionsByKey = new Map(
    existingConcessions.map((c) => [`${c.studentId}|${c.feeStructureId}`, c.id])
  );

  for (const c of concessions) {
    const oldFsId = c.feeStructureId;
    const newFsId = fsIdMap[oldFsId] || oldFsId;

    if (existingConcessionsByKey.has(`${c.studentId}|${newFsId}`)) {
      continue;
    }

    const newRecord = {
      student_id: c.student_id,
      feehead_id: c.feehead_id,
      feeheadmapping_id: c.feeheadmapping_id,
      transportfee_id: c.transportfee_id,
      class_id: c.class_id,
      section_id: c.section_id,
      academicYearId: targetAyId,
      concession_type: c.concession_type,
      amount_type: c.amount_type || "fixed",
      amount: c.amount || 0,
      reason: c.reason,
      effective_from: c.effective_from,
      effective_until: c.effective_until,
      studentId: c.studentId,
      feeStructureId: newFsId,
      concessionType: c.concessionType,
      discountType: c.discountType,
      discountValue: c.discountValue || 0,
      effectiveFrom: c.effectiveFrom,
      effectiveUntil: c.effectiveUntil,
    };
    await FeeConcession.create(newRecord, { transaction });
  }

  // Student Fee Assignments - copy from source AY via fee structures
  const oldFsIds = feeStructures.map((fs) => fs.id);
  if (oldFsIds.length) {
    const assignments = await StudentFeeAssignment.findAll({
      where: { feeStructureId: oldFsIds },
      raw: true,
      transaction,
    });

    const newFsIds = [...new Set(Object.values(fsIdMap))];
    const existingAssignments = newFsIds.length
      ? await StudentFeeAssignment.findAll({
          where: { feeStructureId: newFsIds },
          attributes: ["id", "studentId", "feeStructureId"],
          raw: true,
          transaction,
        })
      : [];
    const existingAssignmentsByKey = new Map(
      existingAssignments.map((a) => [`${a.studentId}|${a.feeStructureId}`, a.id])
    );

    for (const a of assignments) {
      const oldFsId = a.feeStructureId;
      const newFsId = fsIdMap[oldFsId];
      if (!newFsId) continue;

      if (existingAssignmentsByKey.has(`${a.studentId}|${newFsId}`)) {
        continue;
      }

      const newRecord = {
        studentId: a.studentId,
        feeStructureId: newFsId,
        originalAmount: a.originalAmount,
        discountAmount: a.discountAmount || 0,
        finalAmount: a.finalAmount,
        paidAmount: 0,
        dueAmount: a.finalAmount,
        status: "PENDING",
      };
      await StudentFeeAssignment.create(newRecord, { transaction });
    }
  }
}

module.exports = { preview, execute };

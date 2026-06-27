exports.createConcession = async (req, res) => {
  try {
    const {
      studentId, feeStructureId, concessionType, discountType,
      discountValue, reason, effectiveFrom, effectiveUntil,
    } = req.body;

    if (!studentId || !feeStructureId || !concessionType || !discountType || discountValue === undefined) {
      return res.status(400).json({
        status: false,
        message: "studentId, feeStructureId, concessionType, discountType, and discountValue are required",
      });
    }

    const { FeeConcession, StudentFeeAssignment, FeeStructure, Student } = req.tenantModels;

    const student = await Student.findByPk(studentId, { attributes: ["id"] });
    if (!student) {
      return res.status(404).json({ status: false, message: "Student not found" });
    }

    const structure = await FeeStructure.findByPk(feeStructureId, { attributes: ["id", "amount", "allowConcession"] });
    if (!structure) {
      return res.status(404).json({ status: false, message: "Fee structure not found" });
    }

    if (!structure.allowConcession) {
      return res.status(400).json({ status: false, message: "Concessions are not allowed for this fee structure" });
    }

    const assignment = await StudentFeeAssignment.findOne({
      where: { studentId, feeStructureId },
      attributes: ["id", "originalAmount", "discountAmount", "finalAmount", "paidAmount", "dueAmount"],
    });

    if (!assignment) {
      return res.status(404).json({ status: false, message: "No fee assignment found for this student and fee structure" });
    }

    const originalAmount = assignment.originalAmount;

    let discountAmount = 0;
    if (discountType === "PERCENTAGE") {
      discountAmount = (originalAmount * discountValue) / 100;
    } else {
      discountAmount = discountValue;
    }

    discountAmount = Math.min(discountAmount, originalAmount);
    const finalAmount = originalAmount - discountAmount;
    const paidAmount = assignment.paidAmount;
    const dueAmount = Math.max(finalAmount - paidAmount, 0);

    const status = dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING";

    await StudentFeeAssignment.update(
      { discountAmount, finalAmount, dueAmount, status },
      { where: { id: assignment.id } }
    );

    const existingConcession = await FeeConcession.findOne({ where: { studentId, feeStructureId } });
    if (existingConcession) {
      await existingConcession.update({
        concessionType, discountType, discountValue, reason, effectiveFrom, effectiveUntil,
      });

      return res.status(200).json({
        status: true,
        message: "Concession updated successfully",
        data: {
          id: existingConcession.id,
          studentId: existingConcession.studentId,
          feeStructureId: existingConcession.feeStructureId,
          concessionType: existingConcession.concessionType,
          discountType: existingConcession.discountType,
          discountValue: existingConcession.discountValue,
          totalAmount: originalAmount,
          discountAmount,
          finalAmount,
        },
      });
    }

    const concession = await FeeConcession.create({
      studentId, feeStructureId, concessionType, discountType,
      discountValue, reason, effectiveFrom, effectiveUntil,
    });

    return res.status(201).json({
      status: true,
      message: "Concession created successfully",
      data: {
        id: concession.id,
        studentId: concession.studentId,
        feeStructureId: concession.feeStructureId,
        concessionType: concession.concessionType,
        discountType: concession.discountType,
        discountValue: concession.discountValue,
        totalAmount: originalAmount,
        discountAmount,
        finalAmount,
      },
    });
  } catch (err) {
    console.error("Create Concession Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllConcessions = async (req, res) => {
  try {
    const { FeeConcession, StudentFeeAssignment, Student, FeeStructure, FeeHeadMaster } = req.tenantModels;

    const concessions = await FeeConcession.findAll({ order: [["createdAt", "DESC"]] });

    const data = await Promise.all(
      concessions.map(async (c) => {
        const [student, structure, assignment] = await Promise.all([
          Student.findByPk(c.studentId, { attributes: ["first_name", "last_name"] }),
          FeeStructure.findByPk(c.feeStructureId, { attributes: ["feeHeadId"] }),
          c.studentId && c.feeStructureId
            ?           StudentFeeAssignment.findOne({
                where: { studentId: c.studentId, feeStructureId: c.feeStructureId },
                attributes: ["originalAmount", "discountAmount", "finalAmount"],
              })
            : Promise.resolve(null),
        ]);

        let feeHeadName = null;
        if (structure) {
          const fh = await FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] });
          feeHeadName = fh?.feeName || null;
        }

        return {
          id: c.id,
          studentId: c.studentId,
          feeStructureId: c.feeStructureId,
          concessionType: c.concessionType,
          discountType: c.discountType,
          discountValue: c.discountValue,
          totalAmount: assignment?.originalAmount ?? (assignment ? (assignment.discountAmount + assignment.finalAmount) : null),
          discountAmount: assignment?.discountAmount ?? null,
          finalAmount: assignment?.finalAmount ?? null,
          reason: c.reason,
          effectiveFrom: c.effectiveFrom,
          effectiveUntil: c.effectiveUntil,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
          feeHeadName,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get All Concessions Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getConcessionById = async (req, res) => {
  try {
    const { id } = req.params;
    const { FeeConcession, StudentFeeAssignment, Student, FeeStructure, FeeHeadMaster } = req.tenantModels;

    const concession = await FeeConcession.findByPk(id);

    if (!concession) {
      return res.status(404).json({ status: false, message: "Concession not found" });
    }

    const [student, structure, assignment] = await Promise.all([
      Student.findByPk(concession.studentId, { attributes: ["first_name", "last_name"] }),
      FeeStructure.findByPk(concession.feeStructureId, { attributes: ["feeHeadId"] }),
      concession.studentId && concession.feeStructureId
        ? StudentFeeAssignment.findOne({
            where: { studentId: concession.studentId, feeStructureId: concession.feeStructureId },
            attributes: ["discountAmount", "finalAmount"],
          })
        : Promise.resolve(null),
    ]);

    let feeHeadName = null;
    if (structure) {
      const fh = await FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] });
      feeHeadName = fh?.feeName || null;
    }

    const data = {
      id: concession.id,
      studentId: concession.studentId,
      feeStructureId: concession.feeStructureId,
      concessionType: concession.concessionType,
      discountType: concession.discountType,
      discountValue: concession.discountValue,
      totalAmount: assignment?.originalAmount ?? (assignment ? (assignment.discountAmount + assignment.finalAmount) : null),
      discountAmount: assignment?.discountAmount ?? null,
      finalAmount: assignment?.finalAmount ?? null,
      reason: concession.reason,
      effectiveFrom: concession.effectiveFrom,
      effectiveUntil: concession.effectiveUntil,
      createdAt: concession.createdAt,
      updatedAt: concession.updatedAt,
      studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
      feeHeadName,
    };

    return res.status(200).json({ status: true, data });
  } catch (err) {
    console.error("Get Concession By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getConcessionsByStudent = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { FeeConcession, FeeStructure, FeeHeadMaster } = req.tenantModels;

    const concessions = await FeeConcession.findAll({
      where: { studentId },
      order: [["createdAt", "DESC"]],
    });

    const data = await Promise.all(
      concessions.map(async (c) => {
        let feeHeadName = null;
        if (c.feeStructureId) {
          const structure = await FeeStructure.findByPk(c.feeStructureId, { attributes: ["feeHeadId"] });
          if (structure) {
            const fh = await FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] });
            feeHeadName = fh?.feeName || null;
          }
        }
        return {
          id: c.id,
          studentId: c.studentId,
          feeStructureId: c.feeStructureId,
          concessionType: c.concessionType,
          discountType: c.discountType,
          discountValue: c.discountValue,
          reason: c.reason,
          effectiveFrom: c.effectiveFrom,
          effectiveUntil: c.effectiveUntil,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
          feeHeadName,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get Concessions By Student Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteConcession = async (req, res) => {
  try {
    const { id } = req.params;
    const { FeeConcession, StudentFeeAssignment } = req.tenantModels;

    const concession = await FeeConcession.findByPk(id);

    if (!concession) {
      return res.status(404).json({ status: false, message: "Concession not found" });
    }

    const assignment = await StudentFeeAssignment.findOne({
      where: { studentId: concession.studentId, feeStructureId: concession.feeStructureId },
      attributes: ["id", "originalAmount", "paidAmount"],
    });

    if (assignment) {
      const dueAmount = Math.max(assignment.originalAmount - assignment.paidAmount, 0);
      const status = dueAmount <= 0 ? "PAID" : assignment.paidAmount > 0 ? "PARTIAL" : "PENDING";

      await assignment.update({
        discountAmount: 0,
        finalAmount: assignment.originalAmount,
        dueAmount,
        status,
      });
    }

    await concession.destroy();

    return res.status(200).json({ status: true, message: "Concession deleted successfully" });
  } catch (err) {
    console.error("Delete Concession Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateConcession = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      concessionType, discountType, discountValue, reason, effectiveFrom, effectiveUntil,
    } = req.body;

    const { FeeConcession, StudentFeeAssignment } = req.tenantModels;

    const concession = await FeeConcession.findByPk(id);
    if (!concession) {
      return res.status(404).json({ status: false, message: "Concession not found" });
    }

    await concession.update({
      concessionType, discountType, discountValue, reason, effectiveFrom, effectiveUntil,
    });

    let originalAmount = null;

    if (concession.studentId && concession.feeStructureId) {
      const assignment = await StudentFeeAssignment.findOne({
        where: { studentId: concession.studentId, feeStructureId: concession.feeStructureId },
        attributes: ["id", "originalAmount", "paidAmount"],
      });

      if (assignment) {
        originalAmount = assignment.originalAmount;
        let discountAmount = 0;
        if (discountType === "PERCENTAGE") {
          discountAmount = (originalAmount * discountValue) / 100;
        } else {
          discountAmount = discountValue;
        }

        discountAmount = Math.min(discountAmount, originalAmount);
        const finalAmount = originalAmount - discountAmount;
        const paidAmount = assignment.paidAmount;
        const dueAmount = Math.max(finalAmount - paidAmount, 0);
        const status = dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING";

        await assignment.update({ discountAmount, finalAmount, dueAmount, status });
      }
    }

    return res.status(200).json({
      status: true,
      message: "Concession updated successfully",
      data: {
        id: concession.id,
        studentId: concession.studentId,
        feeStructureId: concession.feeStructureId,
        concessionType: concession.concessionType,
        discountType: concession.discountType,
        discountValue: concession.discountValue,
        totalAmount: originalAmount,
      },
    });
  } catch (err) {
    console.error("Update Concession Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

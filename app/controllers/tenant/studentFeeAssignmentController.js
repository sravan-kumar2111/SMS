const { Op } = require("sequelize");

exports.createAssignment = async (req, res) => {
  try {
    const { studentId, feeStructureId, originalAmount, discountAmount } = req.body;

    if (!studentId || !feeStructureId || originalAmount === undefined) {
      return res.status(400).json({
        status: false,
        message: "studentId, feeStructureId, and originalAmount are required",
      });
    }

    const { StudentFeeAssignment, FeeStructure, Student } = req.tenantModels;

    const structure = await FeeStructure.findByPk(feeStructureId, { attributes: ["id", "amount"] });
    if (!structure) {
      return res.status(404).json({ status: false, message: "Fee structure not found" });
    }

    const student = await Student.findByPk(studentId, { attributes: ["id"] });
    if (!student) {
      return res.status(404).json({ status: false, message: "Student not found" });
    }

    const existing = await StudentFeeAssignment.findOne({ where: { studentId, feeStructureId }, attributes: ["id"] });
    if (existing) {
      return res.status(409).json({ status: false, message: "This fee is already assigned to this student" });
    }

    const discAmount = discountAmount || 0;
    const finalAmount = originalAmount - discAmount;

    const assignment = await StudentFeeAssignment.create({
      studentId,
      feeStructureId,
      originalAmount,
      discountAmount: discAmount,
      finalAmount,
      paidAmount: 0,
      dueAmount: finalAmount,
      status: "PENDING",
    });

    return res.status(201).json({ status: true, message: "Fee assigned successfully", data: assignment });
  } catch (err) {
    console.error("Create StudentFeeAssignment Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.bulkCreateAssignments = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: false,
        message: "Request body is missing. Ensure Content-Type: application/json is set.",
      });
    }

    const { feeStructureId, studentIds } = req.body;

    if (!feeStructureId || !Array.isArray(studentIds) || !studentIds.length) {
      return res.status(400).json({
        status: false,
        message: "feeStructureId and a non-empty studentIds array are required",
      });
    }

    const { StudentFeeAssignment, FeeStructure, Student } = req.tenantModels;

    const structure = await FeeStructure.findByPk(feeStructureId, { attributes: ["id", "amount"] });
    if (!structure) {
      return res.status(404).json({ status: false, message: "Fee structure not found" });
    }

    const existingStudents = await Student.findAll({
      where: { id: { [Op.in]: studentIds } },
      attributes: ["id"],
    });

    const existingIds = new Set(existingStudents.map((s) => s.id));
    const validIds = studentIds.filter((sid) => existingIds.has(sid));

    const existingAssignments = await StudentFeeAssignment.findAll({
      where: { studentId: { [Op.in]: validIds }, feeStructureId },
      attributes: ["studentId"],
    });

    const assignedIds = new Set(existingAssignments.map((a) => a.studentId));

    const newAssignments = validIds
      .filter((sid) => !assignedIds.has(sid))
      .map((sid) => ({
        studentId: sid,
        feeStructureId,
        originalAmount: structure.amount,
        discountAmount: 0,
        finalAmount: structure.amount,
        paidAmount: 0,
        dueAmount: structure.amount,
        status: "PENDING",
      }));

    if (!newAssignments.length) {
      return res.status(400).json({ status: false, message: "All students already have this fee assigned" });
    }

    await StudentFeeAssignment.bulkCreate(newAssignments);

    return res.status(201).json({
      status: true,
      message: `${newAssignments.length} assignment(s) created successfully`,
      created: newAssignments.length,
    });
  } catch (err) {
    console.error("Bulk Create StudentFeeAssignments Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAssignmentsByStudent = async (req, res) => {
  try {
    const { studentId } = req.params;

    const { StudentFeeAssignment, FeeStructure, FeeHeadMaster, AcademicYear, Class, Section } = req.tenantModels;

    const assignments = await StudentFeeAssignment.findAll({
      where: { studentId },
      order: [["createdAt", "DESC"]],
    });

    const data = await Promise.all(
      assignments.map(async (a) => {
        const fs = await FeeStructure.findByPk(a.feeStructureId, {
          attributes: ["feeHeadId", "academicYearId", "classId", "sectionId", "amount", "dueDate"],
        });

        let feeHeadName = null;
        let className = null;
        let sectionName = null;
        let academicYear = null;

        if (fs) {
          const [fh, cls, sec, ay] = await Promise.all([
            FeeHeadMaster.findByPk(fs.feeHeadId, { attributes: ["feeName"] }),
            Class.findByPk(fs.classId, { attributes: ["class_name"] }),
            Section.findByPk(fs.sectionId, { attributes: ["sectionName"] }),
            AcademicYear.findByPk(fs.academicYearId, { attributes: ["yearName"] }),
          ]);
          feeHeadName = fh?.feeName || null;
          className = cls?.class_name || null;
          sectionName = sec?.sectionName || null;
          academicYear = ay?.yearName || null;
        }

        return {
          ...a.toJSON(),
          feeHeadName,
          className,
          sectionName,
          academicYear,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get Assignments By Student Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAssignmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const { StudentFeeAssignment } = req.tenantModels;

    const assignment = await StudentFeeAssignment.findByPk(id);

    if (!assignment) {
      return res.status(404).json({ status: false, message: "Assignment not found" });
    }

    return res.status(200).json({ status: true, data: assignment });
  } catch (err) {
    console.error("Get Assignment By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAssignmentsByFeeStructure = async (req, res) => {
  try {
    const { feeStructureId } = req.params;
    const { StudentFeeAssignment, Student } = req.tenantModels;

    const assignments = await StudentFeeAssignment.findAll({
      where: { feeStructureId },
      order: [["createdAt", "DESC"]],
    });

    const data = await Promise.all(
      assignments.map(async (a) => {
        const student = await Student.findByPk(a.studentId, { attributes: ["first_name", "last_name"] });
        return {
          ...a.toJSON(),
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get Assignments By FeeStructure Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllAssignments = async (req, res) => {
  try {
    const { StudentFeeAssignment, Student, FeeStructure, FeeHeadMaster } = req.tenantModels;

    // StudentFeeAssignment has no academicYearId column of its own — scope it through
    // the fee structure it belongs to, which does.
    const academicYearId = req.query.academicYearId || req.context.academicYearId;
    let where = {};
    if (academicYearId) {
      const structuresInYear = await FeeStructure.findAll({
        where: { academicYearId },
        attributes: ["id"],
        raw: true,
      });
      where = { feeStructureId: structuresInYear.map((s) => s.id) };
    }

    const assignments = await StudentFeeAssignment.findAll({ where, order: [["createdAt", "DESC"]] });

    const data = await Promise.all(
      assignments.map(async (a) => {
        const [student, structure] = await Promise.all([
          Student.findByPk(a.studentId, { attributes: ["first_name", "last_name"] }),
          FeeStructure.findByPk(a.feeStructureId, { attributes: ["feeHeadId"] }),
        ]);

        let feeHeadName = null;
        if (structure) {
          const fh = await FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] });
          feeHeadName = fh?.feeName || null;
        }

        return {
          id: a.id,
          studentId: a.studentId,
          feeStructureId: a.feeStructureId,
          originalAmount: a.originalAmount,
          discountAmount: a.discountAmount,
          finalAmount: a.finalAmount,
          paidAmount: a.paidAmount,
          dueAmount: a.dueAmount,
          status: a.status,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
          feeHeadName,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get All Assignments Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { originalAmount, discountAmount, paidAmount } = req.body;

    const { StudentFeeAssignment } = req.tenantModels;

    const assignment = await StudentFeeAssignment.findByPk(id);
    if (!assignment) {
      return res.status(404).json({ status: false, message: "Assignment not found" });
    }

    const updateData = {};

    if (originalAmount !== undefined) {
      updateData.originalAmount = originalAmount;
    }

    if (discountAmount !== undefined) {
      updateData.discountAmount = discountAmount;
    }

    if (paidAmount !== undefined) {
      updateData.paidAmount = paidAmount;
    }

    const newOriginal = updateData.originalAmount ?? assignment.originalAmount;
    const newDiscount = updateData.discountAmount ?? assignment.discountAmount;
    const newPaid = updateData.paidAmount ?? assignment.paidAmount;

    updateData.finalAmount = newOriginal - newDiscount;
    updateData.dueAmount = Math.max(updateData.finalAmount - newPaid, 0);
    updateData.status = updateData.dueAmount <= 0 ? "PAID" : newPaid > 0 ? "PARTIAL" : "PENDING";

    await assignment.update(updateData);

    return res.status(200).json({
      status: true,
      message: "Assignment updated successfully",
      data: {
        id: assignment.id,
        studentId: assignment.studentId,
        feeStructureId: assignment.feeStructureId,
        originalAmount: assignment.originalAmount,
        discountAmount: assignment.discountAmount,
        finalAmount: assignment.finalAmount,
        paidAmount: assignment.paidAmount,
        dueAmount: assignment.dueAmount,
        status: assignment.status,
      },
    });
  } catch (err) {
    console.error("Update Assignment Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { StudentFeeAssignment } = req.tenantModels;

    const assignment = await StudentFeeAssignment.findByPk(id);

    if (!assignment) {
      return res.status(404).json({ status: false, message: "Assignment not found" });
    }

    await assignment.destroy();

    return res.status(200).json({ status: true, message: "Assignment deleted successfully" });
  } catch (err) {
    console.error("Delete Assignment Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

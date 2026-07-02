const { Op } = require("sequelize");

exports.createFeeStructure = async (req, res) => {
  try {
    const {
      feeHeadId, academicYearId, classId, sectionId, amount, dueDate,
      isMandatory, applicableTo, allowConcession, concessionTypes, status, billingCycle, selectedStudentIds,
    } = req.body;

    if (!feeHeadId || !academicYearId || !classId || !sectionId || amount === undefined) {
      return res.status(400).json({
        status: false,
        message: "feeHeadId, academicYearId, classId, sectionId, and amount are required",
      });
    }

    const { FeeStructure, StudentFeeAssignment, Student, FeeHeadMaster } = req.tenantModels;

    const feeHead = await FeeHeadMaster.findByPk(feeHeadId, { attributes: ["id"] });
    if (!feeHead) {
      return res.status(404).json({ status: false, message: "Fee head not found" });
    }

    const existing = await FeeStructure.findOne({
      where: { feeHeadId, academicYearId, classId, sectionId },
      attributes: ["id"],
    });
    if (existing) {
      return res.status(409).json({
        status: false,
        message: "Fee structure already exists for this fee head, academic year, class, and section",
      });
    }

    const structure = await FeeStructure.create({
      feeHeadId, academicYearId, classId, sectionId, amount, dueDate,
      isMandatory: isMandatory !== undefined ? isMandatory : true,
      applicableTo: applicableTo || "ALL_STUDENTS",
      allowConcession: allowConcession !== undefined ? allowConcession : true,
      concessionTypes: concessionTypes || [],
      billingCycle: billingCycle || null,
      status: status || "ACTIVE",
    });

    let assignedStudents = [];

    if (applicableTo === "ALL_STUDENTS") {
      const students = await Student.findAll({
        where: { class_id: classId, sectionId },
        attributes: ["id", "first_name", "last_name", "admission_number"],
      });

      const assignmentData = students.map((s) => ({
        studentId: s.id,
        feeStructureId: structure.id,
        originalAmount: amount,
        discountAmount: 0,
        finalAmount: amount,
        paidAmount: 0,
        dueAmount: amount,
        status: "PENDING",
      }));

      if (assignmentData.length) {
        await StudentFeeAssignment.bulkCreate(assignmentData);
      }

      assignedStudents = students.map((s) => ({
        id: s.id,
        first_name: s.first_name,
        last_name: s.last_name,
        admission_number: s.admission_number,
      }));
    } else if (applicableTo === "SELECTED_STUDENTS" && Array.isArray(selectedStudentIds) && selectedStudentIds.length) {
      const students = await Student.findAll({
        where: { id: { [Op.in]: selectedStudentIds } },
        attributes: ["id", "first_name", "last_name", "admission_number"],
      });

      const assignmentData = students.map((s) => ({
        studentId: s.id,
        feeStructureId: structure.id,
        originalAmount: amount,
        discountAmount: 0,
        finalAmount: amount,
        paidAmount: 0,
        dueAmount: amount,
        status: "PENDING",
      }));

      if (assignmentData.length) {
        await StudentFeeAssignment.bulkCreate(assignmentData);
      }

      assignedStudents = students.map((s) => ({
        id: s.id,
        first_name: s.first_name,
        last_name: s.last_name,
        admission_number: s.admission_number,
      }));
    }

    return res.status(201).json({
      status: true,
      message: "Fee structure created successfully",
      data: {
        id: structure.id,
        feeHeadId: structure.feeHeadId,
        academicYearId: structure.academicYearId,
        classId: structure.classId,
        sectionId: structure.sectionId,
        amount: structure.amount,
        dueDate: structure.dueDate,
        isMandatory: structure.isMandatory,
        applicableTo: structure.applicableTo,
        allowConcession: structure.allowConcession,
        concessionTypes: structure.concessionTypes,
        billingCycle: structure.billingCycle,
        status: structure.status,
        createdAt: structure.createdAt,
        updatedAt: structure.updatedAt,
        assignedStudents,
      },
    });
  } catch (err) {
    console.error("Create FeeStructure Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllFeeStructures = async (req, res) => {
  try {
    const { FeeStructure, FeeHeadMaster, Class, Section, AcademicYear, StudentFeeAssignment, Student } = req.tenantModels;

    const academicYearId = req.query.academicYearId || req.context.academicYearId;
    const where = {};
    if (academicYearId) where.academicYearId = academicYearId;

    const structures = await FeeStructure.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const data = await Promise.all(
      structures.map(async (s) => {
        const [feeHead, cls, section, academicYear] = await Promise.all([
          FeeHeadMaster.findByPk(s.feeHeadId, { attributes: ["feeName"] }),
          Class.findByPk(s.classId, { attributes: ["class_name"] }),
          Section.findByPk(s.sectionId, { attributes: ["sectionName"] }),
          AcademicYear.findByPk(s.academicYearId, { attributes: ["yearName"] }),
        ]);

        const assignments = await StudentFeeAssignment.findAll({
          where: { feeStructureId: s.id },
          attributes: ["studentId"],
        });

        const studentIds = assignments.map((a) => a.studentId);
        let assignedStudents = [];
        if (studentIds.length) {
          const students = await Student.findAll({
            where: { id: { [Op.in]: studentIds } },
            attributes: ["id", "first_name", "last_name", "admission_number"],
          });
          assignedStudents = students.map((stu) => ({
            id: stu.id,
            first_name: stu.first_name,
            last_name: stu.last_name,
            admission_number: stu.admission_number,
          }));
        }

        return {
          id: s.id,
          feeHeadId: s.feeHeadId,
          academicYearId: s.academicYearId,
          classId: s.classId,
          sectionId: s.sectionId,
          amount: s.amount,
          dueDate: s.dueDate,
          isMandatory: s.isMandatory,
          applicableTo: s.applicableTo,
          allowConcession: s.allowConcession,
          concessionTypes: s.concessionTypes,
          billingCycle: s.billingCycle,
          status: s.status,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          feeHeadName: feeHead?.feeName || null,
          className: cls?.class_name || null,
          sectionName: section?.sectionName || null,
          academicYear: academicYear?.yearName || null,
          assignedStudents,
        };
      })
    );

    return res.status(200).json({ status: true, count: data.length, data });
  } catch (err) {
    console.error("Get All FeeStructures Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getFeeStructureById = async (req, res) => {
  try {
    const { id } = req.params;
    const { FeeStructure, FeeHeadMaster, Class, Section, AcademicYear, StudentFeeAssignment, Student } = req.tenantModels;

    const structure = await FeeStructure.findByPk(id);

    if (!structure) {
      return res.status(404).json({ status: false, message: "Fee structure not found" });
    }

    const [feeHead, cls, section, academicYear] = await Promise.all([
      FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] }),
      Class.findByPk(structure.classId, { attributes: ["class_name"] }),
      Section.findByPk(structure.sectionId, { attributes: ["sectionName"] }),
      AcademicYear.findByPk(structure.academicYearId, { attributes: ["yearName"] }),
    ]);

    const assignments = await StudentFeeAssignment.findAll({
      where: { feeStructureId: id },
      attributes: ["studentId"],
    });

    const studentIds = assignments.map((a) => a.studentId);
    let assignedStudents = [];
    if (studentIds.length) {
      const students = await Student.findAll({
        where: { id: { [Op.in]: studentIds } },
        attributes: ["id", "first_name", "last_name", "admission_number"],
      });
      assignedStudents = students.map((stu) => ({
        id: stu.id,
        first_name: stu.first_name,
        last_name: stu.last_name,
        admission_number: stu.admission_number,
      }));
    }

    return res.status(200).json({
      status: true,
      data: {
        id: structure.id,
        feeHeadId: structure.feeHeadId,
        academicYearId: structure.academicYearId,
        classId: structure.classId,
        sectionId: structure.sectionId,
        amount: structure.amount,
        dueDate: structure.dueDate,
        isMandatory: structure.isMandatory,
        applicableTo: structure.applicableTo,
        allowConcession: structure.allowConcession,
        concessionTypes: structure.concessionTypes,
        billingCycle: structure.billingCycle,
        status: structure.status,
        createdAt: structure.createdAt,
        updatedAt: structure.updatedAt,
        feeHeadName: feeHead?.feeName || null,
        className: cls?.class_name || null,
        sectionName: section?.sectionName || null,
        academicYear: academicYear?.yearName || null,
        assignedStudents,
      },
    });
  } catch (err) {
    console.error("Get FeeStructure By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateFeeStructure = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, dueDate, isMandatory, applicableTo, allowConcession, concessionTypes, status, billingCycle } = req.body;

    const { FeeStructure, StudentFeeAssignment, Student } = req.tenantModels;

    const structure = await FeeStructure.findByPk(id);

    if (!structure) {
      return res.status(404).json({ status: false, message: "Fee structure not found" });
    }

    const prevAmount = structure.amount;

    await structure.update({
      amount: amount !== undefined ? amount : structure.amount,
      dueDate: dueDate !== undefined ? dueDate : structure.dueDate,
      isMandatory: isMandatory !== undefined ? isMandatory : structure.isMandatory,
      applicableTo: applicableTo || structure.applicableTo,
      allowConcession: allowConcession !== undefined ? allowConcession : structure.allowConcession,
      concessionTypes: concessionTypes || structure.concessionTypes,
      billingCycle: billingCycle !== undefined ? billingCycle : structure.billingCycle,
      status: status || structure.status,
    });

    if (amount !== undefined && amount !== prevAmount) {
      const assignments = await StudentFeeAssignment.findAll({
        where: { feeStructureId: id },
        attributes: ["id", "paidAmount"],
      });

      for (const a of assignments) {
        const finalAmount = amount;
        const discAmount = 0;
        const dueAmount = Math.max(finalAmount - a.paidAmount, 0);
        const status = dueAmount <= 0 ? "PAID" : a.paidAmount > 0 ? "PARTIAL" : "PENDING";

        await a.update({ originalAmount: amount, discountAmount: discAmount, finalAmount, dueAmount, status });
      }
    }

    const assignments = await StudentFeeAssignment.findAll({
      where: { feeStructureId: id },
      attributes: ["studentId"],
    });

    const studentIds = assignments.map((a) => a.studentId);
    let assignedStudents = [];
    if (studentIds.length) {
      const students = await Student.findAll({
        where: { id: { [Op.in]: studentIds } },
        attributes: ["id", "first_name", "last_name", "admission_number"],
      });
      assignedStudents = students.map((stu) => ({
        id: stu.id,
        first_name: stu.first_name,
        last_name: stu.last_name,
        admission_number: stu.admission_number,
      }));
    }

    return res.status(200).json({
      status: true,
      message: "Fee structure updated successfully",
      data: {
        id: structure.id,
        feeHeadId: structure.feeHeadId,
        academicYearId: structure.academicYearId,
        classId: structure.classId,
        sectionId: structure.sectionId,
        amount: structure.amount,
        dueDate: structure.dueDate,
        isMandatory: structure.isMandatory,
        applicableTo: structure.applicableTo,
        allowConcession: structure.allowConcession,
        concessionTypes: structure.concessionTypes,
        billingCycle: structure.billingCycle,
        status: structure.status,
        createdAt: structure.createdAt,
        updatedAt: structure.updatedAt,
        assignedStudents,
      },
    });
  } catch (err) {
    console.error("Update FeeStructure Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getFeesByStudentId = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { StudentFeeAssignment, FeeStructure, FeeHeadMaster, Class, Section, AcademicYear } = req.tenantModels;

    const assignments = await StudentFeeAssignment.findAll({
      where: { studentId },
      attributes: [
        "id", "feeStructureId", "originalAmount", "discountAmount",
        "finalAmount", "paidAmount", "dueAmount", "status", "createdAt", "updatedAt",
      ],
    });

    if (!assignments.length) {
      return res.status(200).json({
        status: true,
        message: "No fees assigned to this student",
        data: [],
      });
    }

    const structureIds = [...new Set(assignments.map((a) => a.feeStructureId))];

    const structures = await FeeStructure.findAll({
      where: { id: { [Op.in]: structureIds } },
    });

    const feeHeadIds = [...new Set(structures.map((s) => s.feeHeadId))];
    const classIds = [...new Set(structures.map((s) => s.classId))];
    const sectionIds = [...new Set(structures.map((s) => s.sectionId))];
    const academicYearIds = [...new Set(structures.map((s) => s.academicYearId))];

    const [feeHeads, classes, sections, academicYears] = await Promise.all([
      FeeHeadMaster.findAll({ where: { id: { [Op.in]: feeHeadIds } }, attributes: ["id", "feeName"] }),
      Class.findAll({ where: { id: { [Op.in]: classIds } }, attributes: ["id", "class_name"] }),
      Section.findAll({ where: { id: { [Op.in]: sectionIds } }, attributes: ["id", "sectionName"] }),
      AcademicYear.findAll({ where: { id: { [Op.in]: academicYearIds } }, attributes: ["id", "yearName"] }),
    ]);

    const feeHeadMap = Object.fromEntries(feeHeads.map((f) => [f.id, f.feeName]));
    const classMap = Object.fromEntries(classes.map((c) => [c.id, c.class_name]));
    const sectionMap = Object.fromEntries(sections.map((s) => [s.id, s.sectionName]));
    const academicYearMap = Object.fromEntries(academicYears.map((a) => [a.id, a.yearName]));

    const structureMap = {};
    for (const s of structures) {
      structureMap[s.id] = {
        id: s.id,
        feeHeadId: s.feeHeadId,
        academicYearId: s.academicYearId,
        classId: s.classId,
        sectionId: s.sectionId,
        amount: s.amount,
        dueDate: s.dueDate,
        isMandatory: s.isMandatory,
        applicableTo: s.applicableTo,
        allowConcession: s.allowConcession,
        billingCycle: s.billingCycle,
        status: s.status,
        feeHeadName: feeHeadMap[s.feeHeadId] || null,
        className: classMap[s.classId] || null,
        sectionName: sectionMap[s.sectionId] || null,
        academicYear: academicYearMap[s.academicYearId] || null,
      };
    }

    const data = assignments.map((a) => ({
      id: a.id,
      feeStructureId: a.feeStructureId,
      originalAmount: a.originalAmount,
      discountAmount: a.discountAmount,
      finalAmount: a.finalAmount,
      paidAmount: a.paidAmount,
      dueAmount: a.dueAmount,
      status: a.status,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      ...(structureMap[a.feeStructureId] || {}),
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Fees By Student Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteFeeStructure = async (req, res) => {
  try {
    const { id } = req.params;
    const { FeeStructure, StudentFeeAssignment, FeeConcession } = req.tenantModels;

    const structure = await FeeStructure.findByPk(id);

    if (!structure) {
      return res.status(404).json({ status: false, message: "Fee structure not found" });
    }

    await StudentFeeAssignment.destroy({ where: { feeStructureId: id } });
    await FeeConcession.destroy({ where: { feeStructureId: id } });
    await structure.destroy();

    return res.status(200).json({ status: true, message: "Fee structure deleted successfully" });
  } catch (err) {
    console.error("Delete FeeStructure Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

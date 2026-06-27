const { Op } = require("sequelize");
const sequelize = require("sequelize");

exports.getStudentFeeSummary = async (req, res) => {
  try {
    const { studentId } = req.params;

    const {
      StudentFeeAssignment, FeeStructure, FeeHeadMaster, Student, Class, Section,
      TransportFee, Payment,
    } = req.tenantModels;

    const student = await Student.findByPk(studentId, {
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
    });

    if (!student) {
      return res.status(404).json({ status: false, message: "Student not found" });
    }

    const [assignments, transportFees, payments] = await Promise.all([
      StudentFeeAssignment.findAll({
        where: { studentId },
        order: [["createdAt", "DESC"]],
      }),
      TransportFee.findAll({ where: { student_id: studentId } }),
      Payment.findAll({
        where: { student_id: studentId },
        attributes: ["fee_type", "fee_reference_id", "amount_received"],
      }),
    ]);

    let totalOriginal = 0;
    let totalDiscount = 0;
    let totalFinal = 0;
    let totalPaid = 0;
    let totalDue = 0;

    const details = await Promise.all(
      assignments.map(async (a) => {
        totalOriginal += a.originalAmount;
        totalDiscount += a.discountAmount;
        totalFinal += a.finalAmount;
        totalPaid += a.paidAmount;
        totalDue += a.dueAmount;

        const structure = await FeeStructure.findByPk(a.feeStructureId, {
          attributes: ["feeHeadId", "dueDate"],
        });

        let feeHeadName = null;
        let dueDate = null;

        if (structure) {
          dueDate = structure.dueDate;
          const fh = await FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] });
          feeHeadName = fh?.feeName || null;
        }

        return {
          id: a.id,
          feeHeadName,
          originalAmount: a.originalAmount,
          discountAmount: a.discountAmount,
          finalAmount: a.finalAmount,
          paidAmount: a.paidAmount,
          dueAmount: a.dueAmount,
          status: a.status,
          dueDate,
        };
      })
    );

    for (const tf of transportFees) {
      const total_fee = tf.annual_fee || tf.monthly_fee || 0;
      const transportPayments = payments.filter(
        (p) => p.fee_type === "transport" && p.fee_reference_id === tf.id
      );
      const paidAmount = transportPayments.reduce((sum, p) => sum + p.amount_received, 0);
      const dueAmount = Math.max(total_fee - paidAmount, 0);
      const status = dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING";

      const fh = await FeeHeadMaster.findByPk(tf.feehead_id, { attributes: ["feeName"] });

      totalOriginal += total_fee;
      totalFinal += total_fee;
      totalPaid += paidAmount;
      totalDue += dueAmount;

      details.push({
        id: tf.id,
        feeHeadName: fh?.feeName || "Transport Fee",
        originalAmount: total_fee,
        discountAmount: 0,
        finalAmount: total_fee,
        paidAmount,
        dueAmount,
        status,
        dueDate: null,
      });
    }

    return res.status(200).json({
      status: true,
      data: {
        student: {
          id: student.id,
          name: `${student.first_name} ${student.last_name || ""}`.trim(),
        },
        summary: {
          totalOriginal,
          totalDiscount,
          totalFinal,
          totalPaid,
          totalDue,
          overallStatus: totalDue <= 0 ? "PAID" : totalPaid > 0 ? "PARTIAL" : "PENDING",
        },
        details,
      },
    });
  } catch (err) {
    console.error("Get Student Fee Summary Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllPendingFeeSummary = async (req, res) => {
  try {
    const {
      Student, StudentFeeAssignment, FeeStructure, FeeHeadMaster,
      FeeTransaction, TransportFee, Payment,
    } = req.tenantModels;

    const { fromDate, toDate, class_id, section_id } = req.query;

    const studentWhere = {};
    if (class_id) studentWhere.class_id = class_id;
    if (section_id) studentWhere.sectionId = section_id;

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
      include: [
        { association: "classDetail", attributes: ["id", "class_name"] },
        { association: "sectionDetail", attributes: ["id", "sectionName"] },
      ],
    });

    if (!students.length) {
      return res.status(200).json({
        status: true,
        message: "Pending fee summary fetched successfully",
        totalStudentsWithPendingFees: 0,
        totalPendingAmount: 0,
        data: [],
      });
    }

    const studentIds = students.map((s) => s.id);

    const structureWhere = {};
    if (fromDate || toDate) {
      structureWhere.dueDate = {};
      if (fromDate) structureWhere.dueDate[Op.gte] = fromDate;
      if (toDate) structureWhere.dueDate[Op.lte] = toDate;
    }

    let [assignments, structures, feeHeads, txSums, transportFees, transportPayments] =
      await Promise.all([
        StudentFeeAssignment.findAll({ where: { studentId: { [Op.in]: studentIds } }, raw: true }),
        FeeStructure.findAll({ where: structureWhere, raw: true }),
        FeeHeadMaster.findAll({ attributes: ["id", "feeName"], raw: true }),
        FeeTransaction.findAll({
          attributes: [
            "studentId", "feeHeadId",
            [sequelize.fn("COALESCE", sequelize.fn("SUM", sequelize.col("paidAmount")), 0), "totalPaid"],
          ],
          where: { studentId: { [Op.in]: studentIds }, status: "paid" },
          group: ["studentId", "feeHeadId"],
          raw: true,
        }),
        TransportFee.findAll({ where: { student_id: { [Op.in]: studentIds } }, raw: true }),
        Payment.findAll({
          attributes: [
            "student_id",
            "fee_reference_id",
            [sequelize.fn("COALESCE", sequelize.fn("SUM", sequelize.col("amount_received")), 0), "totalPaid"],
          ],
          where: { student_id: { [Op.in]: studentIds }, fee_type: "transport" },
          group: ["student_id", "fee_reference_id"],
          raw: true,
        }),
      ]);

    const structureMap = {};
    for (const s of structures) {
      structureMap[s.id] = s;
    }

    const structureIds = new Set(structures.map((s) => s.id));

    if (fromDate || toDate) {
      assignments = assignments.filter((a) => structureIds.has(a.feeStructureId));
    }

    const feeHeadMap = {};
    for (const f of feeHeads) {
      feeHeadMap[f.id] = f.feeName;
    }

    const txMap = {};
    for (const t of txSums) {
      const key = `${t.studentId}_${t.feeHeadId}`;
      txMap[key] = parseFloat(t.totalPaid) || 0;
    }

    const transportFeeMap = {};
    for (const tf of transportFees) {
      if (!transportFeeMap[tf.student_id]) transportFeeMap[tf.student_id] = [];
      transportFeeMap[tf.student_id].push(tf);
    }

    const transportPayMap = {};
    for (const tp of transportPayments) {
      const key = `${tp.student_id}_${tp.fee_reference_id}`;
      transportPayMap[key] = parseFloat(tp.totalPaid) || 0;
    }

    let totalPendingAmount = 0;
    const data = [];

    for (const student of students) {
      let totalAssignedAmount = 0;
      let totalPaidAmount = 0;
      const feeBreakdown = [];

      const studentAssignments = assignments.filter((a) => a.studentId === student.id);
      for (const a of studentAssignments) {
        const structure = structureMap[a.feeStructureId];
        const feeHeadId = structure?.feeHeadId;
        const feeHeadName = feeHeadId ? (feeHeadMap[feeHeadId] || null) : null;
        const paidAmount = feeHeadId ? (txMap[`${student.id}_${feeHeadId}`] || 0) : 0;
        const dueAmount = Math.max(a.finalAmount - paidAmount, 0);

        totalAssignedAmount += a.finalAmount;
        totalPaidAmount += paidAmount;

        feeBreakdown.push({
          feeHeadName,
          originalAmount: a.originalAmount,
          discountAmount: a.discountAmount,
          finalAmount: a.finalAmount,
          paidAmount,
          dueAmount,
          status: dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING",
          dueDate: structure?.dueDate || null,
          type: "fee",
        });
      }

      const studentTransportFees = transportFeeMap[student.id] || [];
      for (const tf of studentTransportFees) {
        const totalFee = tf.annual_fee || tf.monthly_fee || 0;
        const paidAmount = transportPayMap[`${student.id}_${tf.id}`] || 0;
        const dueAmount = Math.max(totalFee - paidAmount, 0);
        const feeHeadName = feeHeadMap[tf.feehead_id] || "Transport Fee";

        totalAssignedAmount += totalFee;
        totalPaidAmount += paidAmount;

        feeBreakdown.push({
          feeHeadName,
          originalAmount: totalFee,
          discountAmount: 0,
          finalAmount: totalFee,
          paidAmount,
          dueAmount,
          status: dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING",
          dueDate: null,
          type: "transport",
        });
      }

      const pendingAmount = Math.max(totalAssignedAmount - totalPaidAmount, 0);
      if (pendingAmount <= 0) continue;

      totalPendingAmount += pendingAmount;

      data.push({
        studentId: student.id,
        studentName: `${student.first_name} ${student.last_name || ""}`.trim(),
        className: student.classDetail?.class_name || null,
        sectionName: student.sectionDetail?.sectionName || null,
        totalAssignedAmount,
        totalPaidAmount,
        pendingAmount,
        feeBreakdown,
      });
    }

    return res.status(200).json({
      status: true,
      message: "Pending fee summary fetched successfully",
      totalStudentsWithPendingFees: data.length,
      totalPendingAmount,
      data,
    });
  } catch (err) {
    console.error("Get All Pending Fee Summary Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

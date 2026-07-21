const { Op, Sequelize } = require("sequelize");
const PDFDocument = require("pdfkit");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");

async function resolveFeeName(models, fee_type, fee_reference_id, feehead_id) {
  const { StudentFeeAssignment, FeeStructure, FeeHeadMaster, TransportFee, FeeConcession } = models;
  try {
    let feeId = feehead_id || null;
    if (!feeId) {
      if (fee_type === "feehead") {
        const assignment = await StudentFeeAssignment.findByPk(fee_reference_id, { attributes: ["feeStructureId"] });
        if (assignment) {
          const structure = await FeeStructure.findByPk(assignment.feeStructureId, { attributes: ["feeHeadId"] });
          feeId = structure?.feeHeadId;
        }
      } else if (fee_type === "transport") {
        const tf = await TransportFee.findByPk(fee_reference_id, { attributes: ["feehead_id"] });
        feeId = tf?.feehead_id;
      } else if (fee_type === "concession") {
        const con = await FeeConcession.findByPk(fee_reference_id, { attributes: ["feehead_id"] });
        feeId = con?.feehead_id;
      }
    }
    if (!feeId) return null;
    const fh = await FeeHeadMaster.findByPk(feeId, { attributes: ["feeName"] });
    return fh?.feeName || null;
  } catch {
    return null;
  }
}


// exports.createPayment = async (req, res) => {
//   try {
//     let { student_id, academicYearId, amount_received, payment_mode, reference_no, payment_date, notes, feeHeadMappingId, transportfeeId, feeConcessionId } = req.body;

//     if (!student_id || amount_received === undefined || !payment_mode || !payment_date) {
//       return res.status(400).json({
//         status: false,
//         message: "student_id, amount_received, payment_mode, and payment_date are required",
//       });
//     }

//     payment_mode = payment_mode.toUpperCase();

//     const { Payment, Student, FeeHead, TransportFee, FeeConcession, Fee, AcademicYear } = req.tenantModels;

//     const student = await Student.findByPk(student_id, {
//       attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
//     });

//     if (!student) {
//       return res.status(404).json({
//         status: false,
//         message: "Student not found",
//       });
//     }

//     let resolvedFeeType;
//     let fee_reference_id;
//     let total_fee;
//     let resolvedFeeheadId = null;
//     let feeDetails;

//     if (feeHeadMappingId) {
//       const head = await FeeHead.findByPk(feeHeadMappingId);
//       if (!head) {
//         return res.status(400).json({ status: false, message: "FeeHead not found for the given feeHeadMappingId" });
//       }
//       resolvedFeeType = "feehead";
//       fee_reference_id = head.id;
//       total_fee = head.amount;
//       resolvedFeeheadId = head.feeid;
//       feeDetails = head;
//     } else if (transportfeeId) {
//       const tf = await TransportFee.findByPk(transportfeeId);
//       if (!tf) {
//         return res.status(400).json({ status: false, message: "TransportFee not found for the given transportfeeId" });
//       }
//       resolvedFeeType = "transport";
//       fee_reference_id = tf.id;
//       total_fee = tf.annual_fee || tf.monthly_fee || 0;
//       resolvedFeeheadId = tf.feehead_id;
//       feeDetails = tf;
//     } else if (feeConcessionId) {
//       const con = await FeeConcession.findByPk(feeConcessionId);
//       if (!con) {
//         return res.status(400).json({ status: false, message: "FeeConcession not found for the given feeConcessionId" });
//       }
//       resolvedFeeType = "concession";
//       fee_reference_id = con.id;
//       total_fee = con.amount || 0;
//       resolvedFeeheadId = con.feehead_id;
//       feeDetails = con;
//     } else {
//       const [feeHead, transportFee, concession] = await Promise.all([
//         FeeHead.findOne({ where: { student_id } }),
//         TransportFee.findOne({ where: { student_id } }),
//         FeeConcession.findOne({ where: { student_id } }),
//       ]);

//       if (feeHead) {
//         resolvedFeeType = "feehead";
//         fee_reference_id = feeHead.id;
//         total_fee = feeHead.amount;
//         resolvedFeeheadId = feeHead.feeid;
//         feeDetails = feeHead;
//       } else if (transportFee) {
//         resolvedFeeType = "transport";
//         fee_reference_id = transportFee.id;
//         total_fee = transportFee.annual_fee || transportFee.monthly_fee || 0;
//         resolvedFeeheadId = transportFee.feehead_id;
//         feeDetails = transportFee;
//       } else if (concession) {
//         resolvedFeeType = "concession";
//         fee_reference_id = concession.id;
//         total_fee = concession.amount || 0;
//         resolvedFeeheadId = concession.feehead_id;
//         feeDetails = concession;
//       } else {
//         return res.status(400).json({
//           status: false,
//           message: "No fee source assigned to this student. Please assign a FeeHead, Transport Fee, or Concession first.",
//         });
//       }
//     }

//     const prevPayments = await Payment.findAll({
//       where: { student_id, fee_type: resolvedFeeType, fee_reference_id },
//       attributes: ["amount_received"],
//     });

//     const total_paid_before = prevPayments.reduce((sum, p) => sum + p.amount_received, 0);

//     if (total_paid_before >= total_fee) {
//       return res.status(400).json({
//         status: false,
//         message: "This fee is already fully paid. No further payment is required.",
//       });
//     }

//     const total_paid = total_paid_before + amount_received;
//     const balance_amount = Math.max(total_fee - total_paid, 0);

//     const receipt_no = `RCP-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

//     const payment = await Payment.create({
//       student_id,
//       academicYearId,
//       fee_type: resolvedFeeType,
//       fee_reference_id,
//       feehead_id: resolvedFeeheadId,
//       total_fee,
//       amount_received,
//       total_paid,
//       balance_amount,
//       payment_mode,
//       reference_no,
//       receipt_no,
//       payment_date,
//       notes,
//     });

//     const [feeName, academicYear] = await Promise.all([
//       resolveFeeName(req.tenantModels, resolvedFeeType, fee_reference_id, resolvedFeeheadId),
//       academicYearId
//         ? AcademicYear.findByPk(academicYearId, { attributes: ["yearName"] })
//         : Promise.resolve(null),
//     ]);

//     const data = {
//       ...payment.toJSON(),
//       studentName: `${student.first_name} ${student.last_name || ""}`.trim(),
//       feeName,
//       academicYear: academicYear?.yearName || null,
//       payment_summary: {
//         total_fee,
//         total_paid_before,
//         amount_received,
//         total_paid,
//         balance_amount,
//       },
//     };

//     return res.status(201).json({
//       status: true,
//       message: "Payment created successfully",
//       data,
//     });
//   } catch (err) {
//     console.error("Create Payment Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };


exports.createPayment = async (req, res) => {
  try {
    let {
      student_id,
      academicYearId,
      amount_received,
      payment_mode,
      reference_no,
      payment_date,
      notes,
      feeHeadMappingId,
      transportfeeId,
      feeConcessionId,
    } = req.body;

    if (
      !student_id ||
      amount_received === undefined ||
      !payment_mode ||
      !payment_date
    ) {
      return res.status(400).json({
        status: false,
        message:
          "student_id, amount_received, payment_mode and payment_date are required",
      });
    }

    amount_received = Number(amount_received);

    if (amount_received <= 0) {
      return res.status(400).json({
        status: false,
        message: "amount_received must be greater than 0",
      });
    }

    payment_mode = payment_mode.toUpperCase();

    const {
      Payment,
      Student,
      StudentFeeAssignment,
      FeeStructure,
      FeeHeadMaster,
      TransportFee,
      FeeConcession,
      AcademicYear,
    } = req.tenantModels;

    const student = await Student.findByPk(student_id, {
      attributes: [
        "id",
        "first_name",
        "last_name",
        "class_id",
        "sectionId",
      ],
    });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    const feeTypeCount =
      (feeHeadMappingId ? 1 : 0) +
      (transportfeeId ? 1 : 0) +
      (feeConcessionId ? 1 : 0);

    if (feeTypeCount !== 1) {
      return res.status(400).json({
        status: false,
        message:
          "Please provide exactly one of feeHeadMappingId, transportfeeId, or feeConcessionId",
      });
    }

    let resolvedFeeType;
    let fee_reference_id;
    let total_fee;
    let resolvedFeeheadId;
    let feeName = null;

    if (feeHeadMappingId) {
      let assignment = await StudentFeeAssignment.findByPk(feeHeadMappingId);
      let structure;

      if (assignment) {
        structure = await FeeStructure.findByPk(assignment.feeStructureId, { attributes: ["id", "feeHeadId", "amount"] });
        if (structure) {
          resolvedFeeheadId = structure.feeHeadId;
          fee_reference_id = assignment.id;
          total_fee = Number(assignment.finalAmount) || 0;
        }
      }

      if (!structure) {
        structure = await FeeStructure.findByPk(feeHeadMappingId, { attributes: ["id", "feeHeadId", "amount"] });
        if (structure) {
          resolvedFeeheadId = structure.feeHeadId;
          fee_reference_id = structure.id;
          total_fee = Number(structure.amount) || 0;
        }
      }

      if (!structure) {
        return res.status(404).json({
          status: false,
          message: "Fee assignment or fee head mapping not found",
        });
      }

      const fh = await FeeHeadMaster.findByPk(resolvedFeeheadId, { attributes: ["feeName"] });
      resolvedFeeType = "feehead";
      feeName = fh?.feeName || "Fee Head";
    }

    if (transportfeeId) {
      const transport = await TransportFee.findByPk(transportfeeId);

      if (!transport) {
        return res.status(404).json({
          status: false,
          message: "Transport Fee not found",
        });
      }

      resolvedFeeType = "transport";
      fee_reference_id = transport.id;
      total_fee =
        Number(transport.annual_fee) ||
        Number(transport.monthly_fee) ||
        0;

      resolvedFeeheadId = transport.feehead_id;
      feeName = transport.slab_name || "Transport Fee";
    }

    if (feeConcessionId) {
      const concession = await FeeConcession.findByPk(feeConcessionId);

      if (!concession) {
        return res.status(404).json({
          status: false,
          message: "Fee Concession not found",
        });
      }

      const concessionStudentId = concession.studentId || concession.student_id;
      const concessionFeeStructureId = concession.feeStructureId || concession.feeheadmapping_id;

      if (concessionStudentId && concessionFeeStructureId) {
        const assignment = await StudentFeeAssignment.findOne({
          where: { studentId: concessionStudentId, feeStructureId: concessionFeeStructureId },
          attributes: ["finalAmount"],
        });
        if (assignment) {
          const structure = await FeeStructure.findByPk(concessionFeeStructureId, { attributes: ["feeHeadId"] });
          resolvedFeeheadId = structure?.feeHeadId || concession.feehead_id;
          total_fee = Number(assignment.finalAmount) || 0;
        }
      }

      if (!total_fee) {
        total_fee = Number(concession.amount) || 0;
        resolvedFeeheadId = concession.feehead_id;
      }

      resolvedFeeType = "concession";
      fee_reference_id = concession.id;
      feeName = `${concession.concession_type || concession.concessionType || "Concession"} Fee`;
    }

    const previousPayments = await Payment.findAll({
      where: {
        student_id,
        fee_type: resolvedFeeType,
        fee_reference_id,
      },
      attributes: ["amount_received"],
    });

    const total_paid_before = previousPayments.reduce(
      (sum, item) => sum + Number(item.amount_received),
      0
    );

    const remainingBalance = total_fee - total_paid_before;

    if (remainingBalance <= 0) {
      return res.status(400).json({
        status: false,
        message: "This fee is already fully paid",
      });
    }

    if (amount_received > remainingBalance) {
      return res.status(400).json({
        status: false,
        message: `Amount exceeds remaining balance of ${remainingBalance}`,
      });
    }

    const total_paid = total_paid_before + amount_received;
    const balance_amount = total_fee - total_paid;

    const receipt_no = `RCP-${Date.now()}`;

    const payment = await Payment.create({
      student_id,
      academicYearId,
      fee_type: resolvedFeeType,
      fee_reference_id,
      feehead_id: resolvedFeeheadId,
      total_fee,
      amount_received,
      total_paid,
      balance_amount,
      payment_mode,
      reference_no,
      receipt_no,
      payment_date,
      notes,
    });

    try {
      const { sendNotification } = require("../../../services/notification.service");
      const studentName = `${student.first_name} ${student.last_name || ""}`.trim();

      const balanceMsg = balance_amount > 0
        ? ` Balance remaining: ₹${balance_amount}.`
        : " Fee fully paid.";

      await sendNotification(req.tenantModels, {
        receiver_id: student_id,
        receiver_type: "STUDENT",
        title: "💰 Payment Received",
        message: `${studentName}, ₹${amount_received} received via ${payment_mode}. Receipt: ${receipt_no}.${balanceMsg}`,
        type: "FEE",
        reference_id: payment.id,
        created_by: null,
      });

      try {
        const parentIds = new Set();
        if (req.tenantModels.ParentStudent) {
          const junctionLinks = await req.tenantModels.ParentStudent.findAll({ where: { studentId: student_id }, attributes: ["parentId"] });
          junctionLinks.forEach(l => parentIds.add(l.parentId));
        }
        if (req.tenantModels.Student) {
          const studentRec = await req.tenantModels.Student.findByPk(student_id, { attributes: ["parentId"] });
          if (studentRec?.parentId) parentIds.add(studentRec.parentId);
        }
        for (const pid of parentIds) {
          await sendNotification(req.tenantModels, {
            receiver_id: pid,
            receiver_type: "PARENT",
            title: "💰 Fee Payment Received",
            message: `₹${amount_received} payment received for ${studentName}'s fee via ${payment_mode}. Receipt: ${receipt_no}.${balanceMsg}`,
            type: "FEE",
            reference_id: payment.id,
            created_by: null,
          });
        }
      } catch (parentNotifErr) {
        console.error("Parent fee notification failed (non-blocking):", parentNotifErr.message);
      }
    } catch (notifErr) {
      console.error("Payment notification failed (non-blocking):", notifErr.message);
    }

    const academicYear = academicYearId
      ? await AcademicYear.findByPk(academicYearId, {
          attributes: ["yearName"],
        })
      : null;

    return res.status(201).json({
      status: true,
      message: "Payment created successfully",
      data: {
        ...payment.toJSON(),
        studentName:
          `${student.first_name} ${student.last_name || ""}`.trim(),
        feeName,
        academicYear: academicYear?.yearName || null,
        payment_summary: {
          total_fee,
          total_paid_before,
          amount_received,
          total_paid,
          balance_amount,
        },
      },
    });
  } catch (error) {
    console.error("Create Payment Error:", error);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};


exports.getAllPayments = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, payment_mode, academicYearId } = req.query;

    const { Payment, Student, AcademicYear } = req.tenantModels;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (payment_mode) where.payment_mode = payment_mode;
    const ayId = academicYearId || req.context.academicYearId;
    if (ayId) where.academicYearId = ayId;

    let studentIds = [];
    if (search) {
      const students = await Student.findAll({
        where: {
          [Op.or]: [
            { first_name: { [Op.iLike]: `%${search}%` } },
            { last_name: { [Op.iLike]: `%${search}%` } },
          ],
        },
        attributes: ["id"],
      });
      studentIds = students.map((s) => s.id);
      if (!studentIds.length) {
        return res.status(200).json({
          status: true,
          count: 0,
          totalPages: 0,
          currentPage: parseInt(page),
          data: [],
        });
      }
      where.student_id = { [Op.in]: studentIds };
    }

    const { rows: payments, count: total } = await Payment.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      offset,
      limit: parseInt(limit),
    });

    const data = await Promise.all(
      payments.map(async (payment) => {
        const [student, feeName, academicYear] = await Promise.all([
          Student.findByPk(payment.student_id, { attributes: ["first_name", "last_name"] }),
          resolveFeeName(req.tenantModels, payment.fee_type, payment.fee_reference_id, payment.feehead_id),
          payment.academicYearId
            ? AcademicYear.findByPk(payment.academicYearId, { attributes: ["yearName"] })
            : Promise.resolve(null),
        ]);
        return {
          ...payment.toJSON(),
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
          feeName,
          academicYear: academicYear?.yearName || null,
        };
      })
    );

    return res.status(200).json({
      status: true,
      count: total,
      totalPages: Math.ceil(total / parseInt(limit)),
      currentPage: parseInt(page),
      data,
    });
  } catch (err) {
    console.error("Get All Payments Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payment, Student, AcademicYear } = req.tenantModels;

    const payment = await Payment.findByPk(id);

    if (!payment) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    const [student, feeName, academicYear] = await Promise.all([
      Student.findByPk(payment.student_id, { attributes: ["first_name", "last_name"] }),
      resolveFeeName(req.tenantModels, payment.fee_type, payment.fee_reference_id, payment.feehead_id),
      payment.academicYearId
        ? AcademicYear.findByPk(payment.academicYearId, { attributes: ["yearName"] })
        : Promise.resolve(null),
    ]);

    const data = {
      ...payment.toJSON(),
      studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
      feeName,
      academicYear: academicYear?.yearName || null,
    };

    return res.status(200).json({
      status: true,
      data,
    });
  } catch (err) {
    console.error("Get Payment By Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPaymentsByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;

    const {
      Payment, Student, StudentFeeAssignment, FeeStructure, FeeHeadMaster,
      TransportFee, AcademicYear,
    } = req.tenantModels;

    const student = await Student.findByPk(student_id, {
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
    });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    const payments = await Payment.findAll({
      where: { student_id },
      order: [["createdAt", "DESC"]],
    });

    const [assignments, transportFees] = await Promise.all([
      StudentFeeAssignment.findAll({ where: { studentId: student_id } }),
      TransportFee.findAll({ where: { student_id } }),
    ]);

    const feeSummaryList = [];

    for (const a of assignments) {
      const paymentsForFee = payments.filter(p => p.fee_type === "feehead" && p.fee_reference_id === a.id);
      const total_paid = paymentsForFee.reduce((sum, p) => sum + p.amount_received, 0);
      const balance = Math.max(a.finalAmount - total_paid, 0);
      const structure = await FeeStructure.findByPk(a.feeStructureId, { attributes: ["feeHeadId"] });
      let feeHeadName = null;
      if (structure) {
        const fh = await FeeHeadMaster.findByPk(structure.feeHeadId, { attributes: ["feeName"] });
        feeHeadName = fh?.feeName || null;
      }
      feeSummaryList.push({ fee_type: "feehead", id: a.id, feeName: feeHeadName, total_fee: a.finalAmount, total_paid, balance });
    }

    for (const tf of transportFees) {
      const paymentsForFee = payments.filter(p => p.fee_type === "transport" && p.fee_reference_id === tf.id);
      const total_paid = paymentsForFee.reduce((sum, p) => sum + p.amount_received, 0);
      const total_fee = tf.annual_fee || tf.monthly_fee || 0;
      const balance = Math.max(total_fee - total_paid, 0);
      const fh = await FeeHeadMaster.findByPk(tf.feehead_id, { attributes: ["feeName"] });
      feeSummaryList.push({ fee_type: "transport", id: tf.id, feeName: fh?.feeName || null, total_fee, total_paid, balance });
    }

    const data = await Promise.all(
      payments.map(async (payment) => {
        const academicYear = payment.academicYearId
          ? await AcademicYear.findByPk(payment.academicYearId, { attributes: ["yearName"] })
          : null;
        return {
          ...payment.toJSON(),
          academicYear: academicYear?.yearName || null,
        };
      })
    );

    return res.status(200).json({
      status: true,
      data: {
        student: {
          id: student.id,
          name: `${student.first_name} ${student.last_name || ""}`.trim(),
        },
        fee_summaries: feeSummaryList,
        payments: data,
      },
    });
  } catch (err) {
    console.error("Get Payments By Student ID Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPendingFeesByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;

    const {
      Student, StudentFeeAssignment, FeeStructure, FeeHeadMaster,
      TransportFee, Payment,
    } = req.tenantModels;

    const student = await Student.findByPk(student_id, {
      attributes: ["id", "first_name", "last_name"],
    });

    if (!student) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    const studentName = `${student.first_name} ${student.last_name || ""}`.trim();

    const allPayments = await Payment.findAll({
      where: { student_id },
      attributes: ["fee_type", "fee_reference_id", "amount_received"],
    });

    function paidFor(fee_type, fee_reference_id) {
      return allPayments
        .filter(p => p.fee_type === fee_type && p.fee_reference_id === fee_reference_id)
        .reduce((sum, p) => sum + p.amount_received, 0);
    }

    const details = [];
    let totalOriginal = 0;
    let totalDiscount = 0;
    let totalFinal = 0;
    let totalPaid = 0;
    let totalDue = 0;

    const assignments = await StudentFeeAssignment.findAll({ where: { studentId: student_id } });
    const structureIds = [...new Set(assignments.map(a => a.feeStructureId).filter(Boolean))];
    const structures = structureIds.length
      ? await FeeStructure.findAll({ where: { id: structureIds }, attributes: ["id", "feeHeadId", "dueDate"] })
      : [];
    const structMap = {};
    for (const s of structures) {
      const fh = await FeeHeadMaster.findByPk(s.feeHeadId, { attributes: ["feeName"] });
      structMap[s.id] = { dueDate: s.dueDate, feeHeadName: fh?.feeName || null };
    }

    for (const a of assignments) {
      const paidAmount = paidFor("feehead", a.id);
      const dueAmount = Math.max(a.finalAmount - paidAmount, 0);
      const sInfo = structMap[a.feeStructureId] || {};
      totalOriginal += a.originalAmount;
      totalDiscount += a.discountAmount;
      totalFinal += a.finalAmount;
      totalPaid += paidAmount;
      totalDue += dueAmount;
      details.push({
        id: a.id,
        feeHeadName: sInfo.feeHeadName,
        originalAmount: a.originalAmount,
        discountAmount: a.discountAmount,
        finalAmount: a.finalAmount,
        paidAmount,
        dueAmount,
        status: dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING",
        dueDate: sInfo.dueDate || null,
      });
    }

    const transportFees = await TransportFee.findAll({ where: { student_id } });
    for (const tf of transportFees) {
      const total_fee = tf.annual_fee || tf.monthly_fee || 0;
      const paidAmount = paidFor("transport", tf.id);
      const dueAmount = Math.max(total_fee - paidAmount, 0);
      const fh = await FeeHeadMaster.findByPk(tf.feehead_id, { attributes: ["feeName"] });
      totalOriginal += total_fee;
      totalFinal += total_fee;
      totalPaid += paidAmount;
      totalDue += dueAmount;
      details.push({
        id: tf.id,
        fee_type: "transport",
        feeHeadName: fh?.feeName || null,
        originalAmount: total_fee,
        discountAmount: 0,
        finalAmount: total_fee,
        paidAmount,
        dueAmount,
        status: dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING",
        dueDate: null,
      });
    }

    const overallStatus =
      details.some(d => d.status === "PENDING") ? "PENDING" :
      details.some(d => d.status === "PARTIAL") ? "PARTIAL" :
      "PAID";

    return res.status(200).json({
      status: true,
      data: {
        student: {
          id: student.id,
          name: studentName,
        },
        summary: {
          totalOriginal,
          totalDiscount,
          totalFinal,
          totalPaid,
          totalDue,
          overallStatus,
        },
        details,
      },
    });
  } catch (err) {
    console.error("Get Pending Fees By Student ID Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount_received, payment_mode, reference_no, payment_date, notes } = req.body;

    const { Payment, Student } = req.tenantModels;

    const payment = await Payment.findByPk(id);

    if (!payment) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    const updatedAmountReceived = amount_received !== undefined ? amount_received : payment.amount_received;

    const otherPayments = await Payment.findAll({
      where: {
        student_id: payment.student_id,
        fee_type: payment.fee_type,
        fee_reference_id: payment.fee_reference_id,
        id: { [Op.ne]: id },
      },
      attributes: ["amount_received"],
    });

    const total_paid_before = otherPayments.reduce((sum, p) => sum + p.amount_received, 0);
    const total_paid = total_paid_before + updatedAmountReceived;
    const balance_amount = Math.max(payment.total_fee - total_paid, 0);

    await payment.update({
      amount_received: updatedAmountReceived,
      total_paid,
      balance_amount,
      payment_mode: payment_mode || payment.payment_mode,
      reference_no: reference_no !== undefined ? reference_no : payment.reference_no,
      payment_date: payment_date || payment.payment_date,
      notes: notes !== undefined ? notes : payment.notes,
    });

    return res.status(200).json({
      status: true,
      message: "Payment updated successfully",
      data: payment,
    });
  } catch (err) {
    console.error("Update Payment Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllPendingFees = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    const {
      Student, StudentFeeAssignment, FeeStructure, FeeHeadMaster,
      TransportFee, Payment, Class, Section,
    } = req.tenantModels;

    const allPayments = await Payment.findAll({
      attributes: ["student_id", "fee_type", "fee_reference_id", "amount_received"],
    });

    function paidFor(student_id, fee_type, fee_reference_id) {
      return allPayments
        .filter(p => p.student_id === student_id && p.fee_type === fee_type && p.fee_reference_id === fee_reference_id)
        .reduce((sum, p) => sum + p.amount_received, 0);
    }

    const assignments = await StudentFeeAssignment.findAll();

    const structureIds = [...new Set(assignments.map(a => a.feeStructureId).filter(Boolean))];
    const structures = structureIds.length
      ? await FeeStructure.findAll({ where: { id: structureIds }, attributes: ["id", "feeHeadId", "dueDate"] })
      : [];
    const structMap = {};
    for (const s of structures) structMap[s.id] = s;

    const feeHeadIds = [...new Set(structures.map(s => s.feeHeadId).filter(Boolean))];
    const feeHeads = feeHeadIds.length
      ? await FeeHeadMaster.findAll({ where: { id: feeHeadIds }, attributes: ["id", "feeName"] })
      : [];
    const fhMap = {};
    for (const f of feeHeads) fhMap[f.id] = f.feeName;

    const studentIds = [...new Set(assignments.map(a => a.studentId).filter(Boolean))];
    const students = studentIds.length
      ? await Student.findAll({
          where: { id: studentIds },
          attributes: ["id", "first_name", "last_name"],
        })
      : [];
    const studentMap = {};
    for (const s of students) {
      studentMap[s.id] = `${s.first_name} ${s.last_name || ""}`.trim();
    }

    const studentData = {};

    for (const a of assignments) {
      const sid = a.studentId;
      if (!sid) continue;
      if (!studentData[sid]) {
        studentData[sid] = { details: [], totalOriginal: 0, totalDiscount: 0, totalFinal: 0, totalPaid: 0, totalDue: 0 };
      }
      const paidAmount = paidFor(sid, "feehead", a.id);
      const dueAmount = Math.max(a.finalAmount - paidAmount, 0);
      const sInfo = structMap[a.feeStructureId] || {};
      studentData[sid].totalOriginal += a.originalAmount;
      studentData[sid].totalDiscount += a.discountAmount;
      studentData[sid].totalFinal += a.finalAmount;
      studentData[sid].totalPaid += paidAmount;
      studentData[sid].totalDue += dueAmount;
      studentData[sid].details.push({
        id: a.id,
        feeHeadName: fhMap[sInfo.feeHeadId] || null,
        originalAmount: a.originalAmount,
        discountAmount: a.discountAmount,
        finalAmount: a.finalAmount,
        paidAmount,
        dueAmount,
        status: dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING",
        dueDate: sInfo.dueDate || null,
      });
    }

    const transportFees = await TransportFee.findAll();
    for (const tf of transportFees) {
      const sid = tf.student_id;
      if (!sid) continue;
      if (!studentData[sid]) {
        studentData[sid] = { details: [], totalOriginal: 0, totalDiscount: 0, totalFinal: 0, totalPaid: 0, totalDue: 0 };
      }
      const total_fee = tf.annual_fee || tf.monthly_fee || 0;
      const paidAmount = paidFor(sid, "transport", tf.id);
      const dueAmount = Math.max(total_fee - paidAmount, 0);
      const fh = await FeeHeadMaster.findByPk(tf.feehead_id, { attributes: ["feeName"] });
      studentData[sid].totalOriginal += total_fee;
      studentData[sid].totalFinal += total_fee;
      studentData[sid].totalPaid += paidAmount;
      studentData[sid].totalDue += dueAmount;
      studentData[sid].details.push({
        id: tf.id,
        fee_type: "transport",
        feeHeadName: fh?.feeName || null,
        originalAmount: total_fee,
        discountAmount: 0,
        finalAmount: total_fee,
        paidAmount,
        dueAmount,
        status: dueAmount <= 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING",
        dueDate: null,
      });
    }

    const missingIds = Object.keys(studentData).filter(sid => !studentMap[sid]);
    if (missingIds.length) {
      const missingStudents = await Student.findAll({
        where: { id: missingIds },
        attributes: ["id", "first_name", "last_name"],
      });
      for (const s of missingStudents) {
        studentMap[s.id] = `${s.first_name} ${s.last_name || ""}`.trim();
      }
    }

    let result = Object.entries(studentData).map(([sid, sd]) => {
      const statusList = sd.details.map(d => d.status);
      const overallStatus =
        statusList.some(s => s === "PENDING") ? "PENDING" :
        statusList.some(s => s === "PARTIAL") ? "PARTIAL" :
        "PAID";
      return {
        student: { id: sid, name: studentMap[sid] || sid },
        summary: {
          totalOriginal: sd.totalOriginal,
          totalDiscount: sd.totalDiscount,
          totalFinal: sd.totalFinal,
          totalPaid: sd.totalPaid,
          totalDue: sd.totalDue,
          overallStatus,
        },
        details: sd.details,
      };
    });

    if (search) {
      const term = search.toLowerCase();
      result = result.filter(r => r.student.name.toLowerCase().includes(term));
    }

    const total = result.length;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const paginatedData = result.slice(offset, offset + parseInt(limit));

    return res.status(200).json({
      status: true,
      count: total,
      totalPages: Math.ceil(total / parseInt(limit)),
      currentPage: parseInt(page),
      data: paginatedData,
    });
  } catch (err) {
    console.error("Get All Pending Fees Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deletePayment = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payment } = req.tenantModels;

    const payment = await Payment.findByPk(id);

    if (!payment) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    await payment.destroy();

    return res.status(200).json({
      status: true,
      message: "Payment deleted successfully",
    });
  } catch (err) {
    console.error("Delete Payment Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};



exports.getIncomeSummary = async (req, res) => {
  try {
    const { Payment, Ledger } = req.tenantModels;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const monthStart = new Date(currentYear, currentMonth, 1);
    const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59);

    const totalFeeCollection =
      (await Payment.sum("amount_received")) || 0;

    const totalOtherIncome =
      (await Ledger.sum("amount", {
        where: {
          type: { [Op.iLike]: "income" },
        },
      })) || 0;

    const totalIncome =
      Number(totalFeeCollection) +
      Number(totalOtherIncome);

    const monthFeeCollection =
      (await Payment.sum("amount_received", {
        where: {
          payment_date: {
            [Op.between]: [monthStart, monthEnd],
          },
        },
      })) || 0;

    const monthOtherIncome =
      (await Ledger.sum("amount", {
        where: {
          type: { [Op.iLike]: "income" },
          date: {
            [Op.between]: [monthStart, monthEnd],
          },
        },
      })) || 0;

    const monthIncome =
      Number(monthFeeCollection) +
      Number(monthOtherIncome);

    return res.status(200).json({
      status: true,
      message: "Income summary fetched successfully",
      data: {
        total_income: totalIncome,
        fee_collection: totalFeeCollection,
        other_income: totalOtherIncome,
        month_income: monthIncome,
        month_fee_collection: monthFeeCollection,
        month_other_income: monthOtherIncome,
      },
    });
  } catch (error) {
    console.error("Income Summary Error:", error);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};




exports.getRecentIncomeTransactions = async (req, res) => {
  try {
    const { Payment, Ledger, Student } = req.tenantModels;

    const payments = await Payment.findAll({
      limit: 20,
      order: [["payment_date", "DESC"]],
    });

    const feeCollections = await Promise.all(
      payments.map(async (payment) => {
        const student = await Student.findByPk(payment.student_id, {
          attributes: ["first_name", "last_name"],
        });

        return {
          date: payment.payment_date,
          type: "Fee Collection",
          description: payment.notes || "Fee Collection",
          reference_no: payment.receipt_no || "Auto",
          amount: Number(payment.amount_received),
          collected_by:
            student
              ? `${student.first_name} ${student.last_name || ""}`.trim()
              : "System Auto",
        };
      })
    );

    const ledgerIncome = await Ledger.findAll({
      where: { type: { [Op.iLike]: "income" } },
      limit: 20,
      order: [["date", "DESC"]],
    });

    const otherIncome = ledgerIncome.map((item) => ({
      date: item.date,
      type: "Other Income",
      description: item.description,
      reference_no: item.reference_no,
      amount: Number(item.amount),
      collected_by: item.created_by || "Admin",
    }));

    const all = [...feeCollections, ...otherIncome]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 20);

    const grouped = {};
    for (const t of all) {
      const key = `${t.date}|${t.type}`;
      if (!grouped[key]) {
        grouped[key] = {
          date: t.date,
          type: t.type,
          description: t.description,
          total_transactions: 0,
          total_amount: 0,
          references: [],
          collected_by: t.collected_by,
        };
      }
      grouped[key].total_transactions++;
      grouped[key].total_amount += t.amount;
      if (!grouped[key].references.includes(t.reference_no)) {
        grouped[key].references.push(t.reference_no);
      }
    }

    const transactions = Object.values(grouped)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 10);

    return res.status(200).json({
      status: true,
      message: "Recent income transactions fetched successfully",
      count: transactions.length,
      data: transactions,
    });
  } catch (error) {
    console.error("Recent Income Transactions Error:", error);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};



// exports.getDashboardSummary = async (req, res) => {
//   try {
//     const { Payment, Ledger, StudentFeeAssignment } = req.tenantModels;

//     const today = new Date();

//     const startOfToday = new Date(
//       today.getFullYear(),
//       today.getMonth(),
//       today.getDate()
//     );

//     const startOfMonth = new Date(
//       today.getFullYear(),
//       today.getMonth(),
//       1
//     );

//     // =========================
//     // Fee Collection
//     // =========================
//     const feeCollection =
//       (await Payment.sum("amount_received")) || 0;

//     // =========================
//     // Other Income
//     // =========================
//     const otherIncome =
//       (await Ledger.sum("amount", {
//         where: {
//           category: "INCOME",
//         },
//       })) || 0;

//     // =========================
//     // Total Income
//     // =========================
//     const totalIncome =
//       Number(feeCollection) + Number(otherIncome);

//     // =========================
//     // Today Collection
//     // =========================
//     const todayCollection =
//       (await Payment.sum("amount_received", {
//         where: {
//           payment_date: {
//             [Op.gte]: startOfToday,
//           },
//         },
//       })) || 0;

//     // =========================
//     // Month Collection
//     // =========================
//     const monthCollection =
//       (await Payment.sum("amount_received", {
//         where: {
//           payment_date: {
//             [Op.gte]: startOfMonth,
//           },
//         },
//       })) || 0;

//     // =========================
//     // Pending Fees
//     // =========================
//     const assignments =
//       await StudentFeeAssignment.findAll({
//         attributes: [
//           "id",
//           "finalAmount",
//         ],
//       });

//     let totalPendingFees = 0;

//     for (const fee of assignments) {
//       const paid =
//         (await Payment.sum("amount_received", {
//           where: {
//             fee_type: "feehead",
//             fee_reference_id: fee.id,
//           },
//         })) || 0;

//       totalPendingFees += Math.max(
//         Number(fee.finalAmount) - Number(paid),
//         0
//       );
//     }

//     return res.status(200).json({
//       status: true,
//       data: {
//         cards: {
//           total_income: Number(totalIncome),
//           fee_collection: Number(feeCollection),
//           other_income: Number(otherIncome),
//           total_pending_fees: Number(totalPendingFees),
//           today_collection: Number(todayCollection),
//           month_collection: Number(monthCollection),
//         },
//       },
//     });
//   } catch (error) {
//     console.error("Dashboard Summary Error:", error);

//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//       error: error.message,
//     });
//   }
// };


exports.getDashboardSummary = async (req, res) => {
  try {
    const { Payment, Ledger, StudentFeeAssignment, FeeStructure } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.academicYearId;
    const paymentWhere = academicYearId ? { academicYearId } : {};
    const ledgerWhere = academicYearId ? { academicYearId } : {};

    const today = new Date();

    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const startOfMonth = new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    );

    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - 7);

    // =========================
    // Fee Collection
    // =========================
    const feeCollection =
      (await Payment.sum("amount_received", { where: paymentWhere })) || 0;

    // =========================
    // Other Income
    // =========================
    const otherIncome =
      (await Ledger.sum("amount", {
        where: {
          ...ledgerWhere,
          type: { [Op.iLike]: "income" },
        },
      })) || 0;

    // =========================
    // Total Expense
    // =========================
    const totalExpense =
      (await Ledger.sum("amount", {
        where: {
          ...ledgerWhere,
          type: { [Op.iLike]: "expense" },
        },
      })) || 0;

    // =========================
    // Total Income
    // =========================
    const totalIncome =
      Number(feeCollection) + Number(otherIncome);

    // =========================
    // Net Profit
    // =========================
    const netProfit =
      Number(totalIncome) - Number(totalExpense);

    // =========================
    // Today's Collection
    // =========================
    const todayCollection =
      (await Payment.sum("amount_received", {
        where: {
          ...paymentWhere,
          payment_date: {
            [Op.gte]: startOfToday,
          },
        },
      })) || 0;

    // =========================
    // Monthly Collection
    // =========================
    const monthCollection =
      (await Payment.sum("amount_received", {
        where: {
          ...paymentWhere,
          payment_date: {
            [Op.gte]: startOfMonth,
          },
        },
      })) || 0;

    // =========================
    // Weekly Collection
    // =========================
    const weeklyCollection =
      (await Payment.sum("amount_received", {
        where: {
          ...paymentWhere,
          payment_date: {
            [Op.gte]: startOfWeek,
          },
        },
      })) || 0;

    // =========================
    // Pending Fees
    // =========================
    // StudentFeeAssignment has no academicYearId of its own — scope it through the
    // fee structure it belongs to, which does.
    let assignmentsWhere = {};
    if (academicYearId) {
      const structuresInYear = await FeeStructure.findAll({
        where: { academicYearId },
        attributes: ["id"],
        raw: true,
      });
      assignmentsWhere = { feeStructureId: structuresInYear.map((s) => s.id) };
    }

    const assignments =
      await StudentFeeAssignment.findAll({
        where: assignmentsWhere,
        attributes: ["id", "finalAmount"],
      });

    let totalPendingFees = 0;

    for (const fee of assignments) {
      const paid =
        (await Payment.sum("amount_received", {
          where: {
            ...paymentWhere,
            fee_type: "feehead",
            fee_reference_id: fee.id,
          },
        })) || 0;

      totalPendingFees += Math.max(
        Number(fee.finalAmount) - Number(paid),
        0
      );
    }

    return res.status(200).json({
      status: true,
      message: "Dashboard summary fetched successfully",
      data: {
        collected_today: Number(todayCollection),
        month_collection: Number(monthCollection),
        weekly_collection: Number(weeklyCollection),

        fee_collection: Number(feeCollection),
        other_income: Number(otherIncome),

        total_income: Number(totalIncome),
        total_expense: Number(totalExpense),

        total_pending_fees: Number(totalPendingFees),

        net_profit: Number(netProfit),
        net_loss: netProfit < 0 ? Math.abs(netProfit) : 0,
      },
    });
  } catch (error) {
    console.error("Dashboard Summary Error:", error);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

exports.getTodayPayments = async (req, res) => {
  try {
    const { Payment, Student, AcademicYear } = req.tenantModels;
    const academicYearId = req.query.academicYearId || req.academicYearId;

    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    const where = {
      createdAt: { [Op.between]: [startOfDay, endOfDay] },
    };
    if (academicYearId) where.academicYearId = academicYearId;

    const payments = await Payment.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const data = await Promise.all(
      payments.map(async (payment) => {
        const [student, feeName, academicYear] = await Promise.all([
          Student.findByPk(payment.student_id, { attributes: ["first_name", "last_name"] }),
          resolveFeeName(req.tenantModels, payment.fee_type, payment.fee_reference_id, payment.feehead_id),
          payment.academicYearId
            ? AcademicYear.findByPk(payment.academicYearId, { attributes: ["yearName"] })
            : Promise.resolve(null),
        ]);

        return {
          ...payment.toJSON(),
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
          feeName,
          academicYear: academicYear?.yearName || null,
        };
      })
    );

    return res.status(200).json({
      status: true,
      message: "Today's payments fetched successfully",
      count: data.length,
      totalAmount: data.reduce((sum, p) => sum + Number(p.amount_received || 0), 0),
      data,
    });
  } catch (err) {
    console.error("Get Today Payments Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

function drawPaymentReceiptRow(doc, left, width, label, value, highlight) {
  const y = doc.y;
  const col1 = left;
  const col2 = left + width - 80;

  if (highlight) {
    doc.fontSize(9).font("Helvetica-Bold").fillColor("#FFFFFF");
    doc.rect(left, y, width, 16).fill("#2563EB");
    doc.fillColor("#FFFFFF");
    doc.text(label, col1 + 4, y + 4, { width: col2 - col1 - 8 });
    doc.text(value, col2, y + 4, { width: 76, align: "right" });
    doc.fillColor("#000000");
  } else {
    doc.fontSize(9).font("Helvetica");
    doc.text(label, col1 + 4, y + 2, { width: col2 - col1 - 8 });
    doc.text(value, col2, y + 2, { width: 76, align: "right" });
  }

  doc.moveDown(0.3);
}

exports.downloadPaymentReceipt = async (req, res) => {
  try {
    const { id } = req.params;

    const { Payment, Student, Class, Section, AcademicYear } = req.tenantModels;

    const payment = await Payment.findByPk(id);

    if (!payment) {
      return res.status(404).json({ status: false, message: "Payment not found" });
    }

    const student = await Student.findByPk(payment.student_id, {
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
    });

    const [cls, section, academicYear] = await Promise.all([
      student?.class_id ? Class.findByPk(student.class_id, { attributes: ["class_name"] }) : Promise.resolve(null),
      student?.sectionId ? Section.findByPk(student.sectionId, { attributes: ["sectionName"] }) : Promise.resolve(null),
      payment.academicYearId
        ? AcademicYear.findByPk(payment.academicYearId, { attributes: ["yearName"] })
        : Promise.resolve(null),
    ]);

    const { drawHeader } = await createHeaderDrawer(req.user?.school_id);

    const doc = new PDFDocument({ margin: 40, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=payment_receipt_${payment.receipt_no || id}.pdf`);

    doc.pipe(res);

    const pageWidth = doc.page.width - 80;
    const left = 40;

    drawHeader(doc);

    doc.fontSize(16).font("Helvetica-Bold").text("PAYMENT RECEIPT", left, doc.y, { align: "center", width: pageWidth });
    doc.moveDown(0.3);
    doc.fontSize(10).font("Helvetica").text(`Receipt No: ${payment.receipt_no}`, { align: "center", width: pageWidth });
    doc.moveDown(0.8);

    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.8);

    doc.fontSize(11).font("Helvetica-Bold").text("Student Details", left);
    doc.moveDown(0.5);

    const detailsLeft = left;
    const detailsRight = left + pageWidth / 2;

    doc.fontSize(9).font("Helvetica");
    const studentName = student ? `${student.first_name} ${student.last_name || ""}`.trim() : "N/A";
    doc.text(`Student Name: ${studentName}`, detailsLeft, doc.y, { continued: true });
    doc.text(`Class: ${cls?.class_name || "N/A"}`, detailsRight);

    const row1Y = doc.y;
    doc.text(`Academic Year: ${academicYear?.yearName || "N/A"}`, detailsLeft, row1Y, { continued: true });
    doc.text(`Section: ${section?.sectionName || "N/A"}`, detailsRight);

    doc.moveDown(1);

    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.8);

    doc.fontSize(11).font("Helvetica-Bold").text("Payment Details", left);
    doc.moveDown(0.3);

    drawPaymentReceiptRow(doc, left, pageWidth, "Description", "Value", true);
    drawPaymentReceiptRow(doc, left, pageWidth, "Fee Type", payment.fee_type || "N/A", false);
    drawPaymentReceiptRow(doc, left, pageWidth, "Payment Mode", payment.payment_mode || "N/A", false);
    drawPaymentReceiptRow(doc, left, pageWidth, "Reference No", payment.reference_no || "N/A", false);
    drawPaymentReceiptRow(doc, left, pageWidth, "Total Fee", `₹ ${Number(payment.total_fee || 0).toFixed(2)}`, false);
    drawPaymentReceiptRow(doc, left, pageWidth, "Amount Received", `₹ ${Number(payment.amount_received || 0).toFixed(2)}`, true);
    drawPaymentReceiptRow(doc, left, pageWidth, "Total Paid", `₹ ${Number(payment.total_paid || 0).toFixed(2)}`, false);
    drawPaymentReceiptRow(doc, left, pageWidth, "Balance Amount", `₹ ${Number(payment.balance_amount || 0).toFixed(2)}`, false);
    drawPaymentReceiptRow(doc, left, pageWidth, "Payment Date", payment.payment_date || "N/A", false);

    doc.moveDown(1.5);

    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.5);

    const netY = doc.y;
    doc.fontSize(14).font("Helvetica-Bold").text("Amount Paid", left, netY);
    doc.fontSize(14).font("Helvetica-Bold").text(`₹ ${Number(payment.amount_received || 0).toFixed(2)}`, left + pageWidth - 80, netY, { width: 80, align: "right" });

    doc.moveDown(0.5);
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");

    doc.moveDown(1);

    if (payment.notes) {
      doc.fontSize(9).font("Helvetica").text(`Notes: ${payment.notes}`, left);
      doc.moveDown(1);
    }

    doc.fontSize(8).font("Helvetica-Oblique").fillColor("#999999");
    doc.text(`Generated on: ${new Date().toLocaleString()}`, { align: "center" });

    doc.end();
  } catch (err) {
    console.error("Download Payment Receipt Error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: "Failed to generate payment receipt PDF" });
    }
  }
};

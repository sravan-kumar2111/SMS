const { Op } = require("sequelize");
const PDFDocument = require("pdfkit");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.createRecordFeePayment = async (req, res) => {
  try {
    const { class_id, section_id, student_id, payment_mode, amount, topay, receipt_no, transaction_id, payment_date } = req.body;

    if (!class_id || !section_id || !student_id || !payment_mode || amount === undefined || !topay || !receipt_no || !payment_date) {
      return res.status(400).json({
        status: false,
        message: "class_id, section_id, student_id, payment_mode, amount, topay, receipt_no, and payment_date are required",
      });
    }

    for (const field of ["class_id", "section_id", "student_id"]) {
      if (!uuidRegex.test(req.body[field])) {
        return res.status(400).json({ status: false, message: `Invalid UUID format for ${field}` });
      }
    }

    const { RecordFeePayment, Student, Class, Section } = req.tenantModels;

    const student = await Student.findByPk(student_id, {
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
    });
    if (!student) {
      return res.status(404).json({ status: false, message: "Student not found" });
    }

    const existing = await RecordFeePayment.findOne({ where: { receipt_no } });
    if (existing) {
      return res.status(409).json({ status: false, message: "Receipt number already exists" });
    }

    const record = await RecordFeePayment.create({
      class_id,
      section_id,
      student_id,
      payment_mode,
      amount,
      topay,
      receipt_no,
      transaction_id,
      payment_date,
    });

    const [cls, section] = await Promise.all([
      Class.findByPk(class_id, { attributes: ["class_name"] }),
      Section.findByPk(section_id, { attributes: ["sectionName"] }),
    ]);

    return res.status(201).json({
      status: true,
      message: "Fee payment recorded successfully",
      data: {
        ...record.toJSON(),
        studentName: `${student.first_name} ${student.last_name || ""}`.trim(),
        className: cls?.class_name || null,
        sectionName: section?.sectionName || null,
      },
    });
  } catch (err) {
    console.error("Create Record Fee Payment Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAllRecordFeePayments = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, class_id, section_id, student_id } = req.query;

    const { RecordFeePayment, Student, Class, Section } = req.tenantModels;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};
    if (class_id) where.class_id = class_id;
    if (section_id) where.section_id = section_id;
    if (student_id) where.student_id = student_id;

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
        return res.status(200).json({ status: true, count: 0, totalPages: 0, currentPage: parseInt(page), data: [] });
      }
      where.student_id = { [Op.in]: studentIds };
    }

    const { rows: records, count: total } = await RecordFeePayment.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      offset,
      limit: parseInt(limit),
    });

    const data = await Promise.all(
      records.map(async (record) => {
        const [student, cls, section] = await Promise.all([
          Student.findByPk(record.student_id, { attributes: ["first_name", "last_name"] }),
          Class.findByPk(record.class_id, { attributes: ["class_name"] }),
          Section.findByPk(record.section_id, { attributes: ["sectionName"] }),
        ]);
        return {
          ...record.toJSON(),
          studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
          className: cls?.class_name || null,
          sectionName: section?.sectionName || null,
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
    console.error("Get All Record Fee Payments Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getRecordFeePaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const { RecordFeePayment, Student, Class, Section } = req.tenantModels;

    const record = await RecordFeePayment.findByPk(id);
    if (!record) {
      return res.status(404).json({ status: false, message: "Record not found" });
    }

    const [student, cls, section] = await Promise.all([
      Student.findByPk(record.student_id, { attributes: ["first_name", "last_name"] }),
      Class.findByPk(record.class_id, { attributes: ["class_name"] }),
      Section.findByPk(record.section_id, { attributes: ["sectionName"] }),
    ]);

    return res.status(200).json({
      status: true,
      data: {
        ...record.toJSON(),
        studentName: student ? `${student.first_name} ${student.last_name || ""}`.trim() : null,
        className: cls?.class_name || null,
        sectionName: section?.sectionName || null,
      },
    });
  } catch (err) {
    console.error("Get Record Fee Payment By Id Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getPaymentsByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;

    const { RecordFeePayment, Student, Class, Section } = req.tenantModels;

    const student = await Student.findByPk(student_id, {
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId"],
    });
    if (!student) {
      return res.status(404).json({ status: false, message: "Student not found" });
    }

    const records = await RecordFeePayment.findAll({
      where: { student_id },
      order: [["payment_date", "DESC"]],
    });

    const data = await Promise.all(
      records.map(async (record) => {
        const [cls, section] = await Promise.all([
          Class.findByPk(record.class_id, { attributes: ["class_name"] }),
          Section.findByPk(record.section_id, { attributes: ["sectionName"] }),
        ]);
        return {
          ...record.toJSON(),
          className: cls?.class_name || null,
          sectionName: section?.sectionName || null,
        };
      })
    );

    const totalPaid = records.reduce((sum, r) => sum + r.amount, 0);

    return res.status(200).json({
      status: true,
      data: {
        student: {
          id: student.id,
          name: `${student.first_name} ${student.last_name || ""}`.trim(),
        },
        summary: {
          totalPaid,
        },
        payments: data,
      },
    });
  } catch (err) {
    console.error("Get Payments By Student ID Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateRecordFeePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { class_id, section_id, student_id, payment_mode, amount, topay, receipt_no, transaction_id, payment_date } = req.body;

    const { RecordFeePayment } = req.tenantModels;

    const record = await RecordFeePayment.findByPk(id);
    if (!record) {
      return res.status(404).json({ status: false, message: "Record not found" });
    }

    if (receipt_no && receipt_no !== record.receipt_no) {
      const existing = await RecordFeePayment.findOne({ where: { receipt_no, id: { [Op.ne]: id } } });
      if (existing) {
        return res.status(409).json({ status: false, message: "Receipt number already exists" });
      }
    }

    await record.update({
      class_id: class_id || record.class_id,
      section_id: section_id || record.section_id,
      student_id: student_id || record.student_id,
      payment_mode: payment_mode || record.payment_mode,
      amount: amount !== undefined ? amount : record.amount,
      topay: topay !== undefined ? topay : record.topay,
      receipt_no: receipt_no || record.receipt_no,
      transaction_id: transaction_id !== undefined ? transaction_id : record.transaction_id,
      payment_date: payment_date || record.payment_date,
    });

    return res.status(200).json({
      status: true,
      message: "Record updated successfully",
      data: record,
    });
  } catch (err) {
    console.error("Update Record Fee Payment Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteRecordFeePayment = async (req, res) => {
  try {
    const { id } = req.params;

    const { RecordFeePayment } = req.tenantModels;

    const record = await RecordFeePayment.findByPk(id);
    if (!record) {
      return res.status(404).json({ status: false, message: "Record not found" });
    }

    await record.destroy();

    return res.status(200).json({
      status: true,
      message: "Record deleted successfully",
    });
  } catch (err) {
    console.error("Delete Record Fee Payment Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.downloadRecordFeePaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Invalid UUID format" });
    }

    const { RecordFeePayment, Student, Class, Section } = req.tenantModels;

    const record = await RecordFeePayment.findByPk(id);
    if (!record) {
      return res.status(404).json({ status: false, message: "Record not found" });
    }

    const [student, cls, section] = await Promise.all([
      Student.findByPk(record.student_id, { attributes: ["first_name", "last_name"] }),
      Class.findByPk(record.class_id, { attributes: ["class_name"] }),
      Section.findByPk(record.section_id, { attributes: ["sectionName"] }),
    ]);

    const { drawHeader } = await createHeaderDrawer(req.user?.school_id);

    const doc = new PDFDocument({ margin: 40, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=receipt_${record.receipt_no || id}.pdf`);

    doc.pipe(res);

    const pageWidth = doc.page.width - 80;
    const left = 40;

    // School header
    drawHeader(doc);

    // Header
    doc.fontSize(16).font("Helvetica-Bold").text("PAYMENT RECEIPT", left, doc.y, { align: "center", width: pageWidth });
    doc.moveDown(0.3);
    doc.fontSize(10).font("Helvetica").text(`Receipt No: ${record.receipt_no}`, { align: "center", width: pageWidth });
    doc.moveDown(0.8);

    // Divider
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.8);

    // Student Details
    doc.fontSize(11).font("Helvetica-Bold").text("Student Details", left);
    doc.moveDown(0.5);

    const detailsLeft = left;
    const detailsRight = left + pageWidth / 2;

    doc.fontSize(9).font("Helvetica");
    const studentName = student ? `${student.first_name} ${student.last_name || ""}`.trim() : "N/A";
    doc.text(`Student Name: ${studentName}`, detailsLeft, doc.y, { continued: true });
    doc.text(`Class: ${cls?.class_name || "N/A"}`, detailsRight);

    const row1Y = doc.y;
    doc.text(`Section: ${section?.sectionName || "N/A"}`, detailsLeft, row1Y, { continued: true });
    doc.text(`Payment Date: ${record.payment_date || "N/A"}`, detailsRight);

    doc.moveDown(1);

    // Divider
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.8);

    // Payment Details Table
    doc.fontSize(11).font("Helvetica-Bold").text("Payment Details", left);
    doc.moveDown(0.3);

    drawReceiptRow(doc, left, pageWidth, "Description", "Amount", true);
    drawReceiptRow(doc, left, pageWidth, "Payment Mode", record.payment_mode || "N/A", false);
    drawReceiptRow(doc, left, pageWidth, "Transaction ID", record.transaction_id || "N/A", false);
    drawReceiptRow(doc, left, pageWidth, "Total Pay (Topay)", Number(record.topay || 0).toFixed(2), false);
    drawReceiptRow(doc, left, pageWidth, "Amount Paid", Number(record.amount || 0).toFixed(2), true);

    doc.moveDown(1.5);

    // Net Paid
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.5);

    const netY = doc.y;
    doc.fontSize(14).font("Helvetica-Bold").text("Amount Paid", left, netY);
    doc.fontSize(14).font("Helvetica-Bold").text(`₹ ${Number(record.amount || 0).toFixed(2)}`, left + pageWidth - 80, netY, { width: 80, align: "right" });

    doc.moveDown(0.5);
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");

    doc.moveDown(1.5);

    // Footer
    doc.fontSize(8).font("Helvetica-Oblique").fillColor("#999999");
    doc.text(`Generated on: ${new Date().toLocaleString()}`, { align: "center" });

    doc.end();
  } catch (err) {
    console.error("Download Record Fee Payment Error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: "Failed to generate receipt PDF" });
    }
  }
};

function drawReceiptRow(doc, left, width, label, value, highlight) {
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

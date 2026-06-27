const { Op } = require("sequelize");

exports.getReceipts = async (req, res) => {
  try {
    const { studentId, feeHead, period } = req.query;

    const { Receipt } = req.tenantModels;

    const where = {};
    if (studentId) where.studentId = studentId;
    if (feeHead) where.feeHead = feeHead;
    if (period) where.period = period;

    const receipts = await Receipt.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: receipts.length,
      data: receipts,
    });
  } catch (err) {
    console.error("Get Receipts Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.createReceipt = async (req, res) => {
  try {
    const { studentId, feeHead, paymentMode, period, amount, paymentDate, receiptNo } = req.body;

    if (!studentId || !feeHead || !paymentMode || !period || amount === undefined || !paymentDate || !receiptNo) {
      return res.status(400).json({
        status: false,
        message: "All fields are required: studentId, feeHead, paymentMode, period, amount, paymentDate, receiptNo",
      });
    }

    const { Receipt } = req.tenantModels;

    const existing = await Receipt.findOne({ where: { receiptNo } });
    if (existing) {
      return res.status(409).json({
        status: false,
        message: "Receipt with this number already exists",
      });
    }

    const receipt = await Receipt.create({
      studentId, feeHead, paymentMode, period, amount, paymentDate, receiptNo,
    });

    return res.status(201).json({
      status: true,
      message: "Receipt created successfully",
      data: receipt,
    });
  } catch (err) {
    console.error("Create Receipt Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getReceiptById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Receipt } = req.tenantModels;

    const receipt = await Receipt.findByPk(id);

    if (!receipt) {
      return res.status(404).json({
        status: false,
        message: "Receipt not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: receipt,
    });
  } catch (err) {
    console.error("Get Receipt By Id Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.searchStudents = async (req, res) => {
  try {
    const { studentname, studentid } = req.query;

    if (!studentname && !studentid) {
      return res.status(400).json({
        status: false,
        message: "Student name or student ID is required",
      });
    }

    const { Student } = req.tenantModels;

    const orConditions = [];
    if (studentid) {
      orConditions.push(
        { id: studentid },
        { roll_number: { [Op.iLike]: `%${studentid}%` } },
        { admission_number: { [Op.iLike]: `%${studentid}%` } }
      );
    }
    if (studentname) {
      orConditions.push(
        { first_name: { [Op.iLike]: `%${studentname}%` } },
        { last_name: { [Op.iLike]: `%${studentname}%` } }
      );
    }
    const where = orConditions.length ? { [Op.or]: orConditions } : {};

    const students = await Student.findAll({
      where,
      order: [["first_name", "ASC"]],
    });

    return res.status(200).json({
      status: true,
      count: students.length,
      data: students,
    });
  } catch (err) {
    console.error("Search Students Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

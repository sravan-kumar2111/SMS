const { Op } = require("sequelize");

exports.getReports = async (req, res) => {
  try {
    const { reportType, classFilter, format } = req.query;
    const academicYearId = req.query.academicYearId || req.academicYearId;
    const { AccountantReport } = req.tenantModels;

    const where = {};
    if (reportType) where.reportType = reportType;
    if (classFilter) where.classFilter = classFilter;
    if (format) where.format = format;
    if (academicYearId) where.academicYearId = academicYearId;

    const reports = await AccountantReport.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: reports.length,
      data: reports,
    });
  } catch (err) {
    console.error("Get Accountant Reports Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.generateReport = async (req, res) => {
  try {
    const {
      reportType,
      asOfDate,
      classFilter,
      minOverdue,
      includeColumns,
      format,
      sendTo,
      school_code,
    } = req.body;

    if (!reportType) {
      return res.status(400).json({ status: false, message: "reportType is required" });
    }
    if (!asOfDate) {
      return res.status(400).json({ status: false, message: "asOfDate is required" });
    }
    if (!format) {
      return res.status(400).json({ status: false, message: "format is required" });
    }
    if (!school_code) {
      return res.status(400).json({ status: false, message: "school_code is required" });
    }

    const { AccountantReport } = req.tenantModels;
    const academicYearId = req.body.academicYearId || req.academicYearId;

    const newReport = await AccountantReport.create({
      reportType,
      asOfDate,
      classFilter,
      minOverdue,
      includeColumns,
      format,
      sendTo,
      school_code,
      academicYearId,
    });

    return res.status(201).json({
      status: true,
      message: "Report generated successfully",
      data: newReport,
    });
  } catch (err) {
    console.error("Generate Accountant Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteReport = async (req, res) => {
  try {
    const { id } = req.params;

    const { AccountantReport } = req.tenantModels;

    const report = await AccountantReport.findByPk(id);

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    await report.destroy();

    return res.status(200).json({
      status: true,
      message: "Report deleted successfully",
    });
  } catch (err) {
    console.error("Delete Accountant Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

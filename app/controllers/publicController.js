const { connectTenant } = require("../../config/tenantManager");
const defineTenantModels = require("../model/tenants/tenantModelsLoader");
const { school } = require("../model");

exports.getExamTimetable = async (req, res) => {
  try {
    const { academic_year, school_code } = req.query;

    if (!academic_year || !school_code) {
      return res.status(400).json({
        status: false,
        message: "academic_year and school_code are required",
      });
    }

    const org = await school.findOne({ where: { school_code } });
    if (!org) {
      return res.status(404).json({
        status: false,
        message: "School not found",
      });
    }

    const sequelize = connectTenant(org.db_name);
    const tenantModels = await defineTenantModels(sequelize);
    const { ExamsTimetable } = tenantModels;

    const exams = await ExamsTimetable.findAll({
      where: { academic_year, school_code },
      order: [["exam_date", "ASC"], ["start_time", "ASC"]],
    });

    return res.status(200).json({
      status: true,
      count: exams.length,
      data: exams,
    });
  } catch (err) {
    console.error("Get Exam Timetable Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

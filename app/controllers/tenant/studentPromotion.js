const { validatePromotions, executePromotions } = require("../../../services/carryForward/promotionService");

exports.promoteStudents = async (req, res) => {
  try {
    const { sourceAcademicYearId, targetAcademicYearId, students } = req.body;

    if (!sourceAcademicYearId || !targetAcademicYearId) {
      return res.status(400).json({
        status: false,
        message: "sourceAcademicYearId and targetAcademicYearId are required",
      });
    }

    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({
        status: false,
        message: "students must be a non-empty array",
      });
    }

    await validatePromotions(sourceAcademicYearId, targetAcademicYearId, students, req.tenantModels);

    const { connectTenant } = require("../../../config/tenantManager");
    const db = Object.values(req.tenantModels).find(m => m.sequelize)?.sequelize || connectTenant(req.context.db_name);

    await db.transaction(async (transaction) => {
      await executePromotions(sourceAcademicYearId, targetAcademicYearId, students, req.tenantModels, transaction, {});
    });

    return res.status(200).json({
      status: true,
      message: "Student promotions processed successfully",
    });
  } catch (err) {
    console.error("Student Promotion Error:", err);
    return res.status(400).json({ status: false, message: err.message });
  }
};

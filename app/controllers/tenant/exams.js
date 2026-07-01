const { Op } = require("sequelize");
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addExam = async (req, res) => {
  try {
    const { exam_name, academicYearId } = req.body;

    if (!exam_name) {
      return res.status(400).json({ status: false, message: "exam_name is required" });
    }
    if (!academicYearId) {
      return res.status(400).json({ status: false, message: "academicYearId is required" });
    }

    const { Exam } = req.tenantModels;

    const existing = await Exam.findOne({
      where: { exam_name, academicYearId },
    });
    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Exam with this name already exists in the selected academic year",
      });
    }

    const exam = await Exam.create({ exam_name, academicYearId });

    return res.status(201).json({
      status: true,
      message: "Exam added successfully",
      data: exam,
    });
  } catch (err) {
    console.error("Add Exam Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

// exports.getExams = async (req, res) => {
//   try {
//     const { search, academicYearId, page = 1, limit = 10 } = req.query;
//     const offset = (parseInt(page) - 1) * parseInt(limit);

//     const { Exam } = req.tenantModels;

//     const where = {};
//     if (search) {
//       where.exam_name = { [Op.iLike]: `%${search}%` };
//     }
//     if (academicYearId) {
//       where.academicYearId = academicYearId;
//     }

//     const { count, rows } = await Exam.findAndCountAll({
//       where,
//       offset,
//       limit: parseInt(limit),
//       order: [["createdAt", "DESC"]],
//     });

//     return res.status(200).json({
//       status: true,
//       count,
//       totalPages: Math.ceil(count / parseInt(limit)),
//       currentPage: parseInt(page),
//       data: rows,
//     });
//   } catch (err) {
//     console.error("Get Exams Error:", err);
//     return res.status(500).json({ status: false, message: "Internal Server Error" });
//   }
// };
exports.getExams = async (req, res) => {
  try {
    const { search, academicYearId: qAcademicYearId, page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const { Exam, AcademicYear } = req.tenantModels;

    const where = {};

    if (search) {
      where.exam_name = {
        [Op.iLike]: `%${search}%`,
      };
    }

    const ayId = qAcademicYearId || req.context.academicYearId;
    if (ayId) {
      if (!uuidRegex.test(ayId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = ayId;
    }

    const { count, rows } = await Exam.findAndCountAll({
      where,
      include: [
        {
          model: AcademicYear,
          as: "academicYear", // must match association alias
          attributes: ["id", "yearName"],
        },
      ],
      offset,
      limit: parseInt(limit),
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count,
      totalPages: Math.ceil(count / parseInt(limit)),
      currentPage: parseInt(page),
      data: rows,
    });
  } catch (err) {
    console.error("Get Exams Error:", err);
    return res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};
exports.getExamById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Exam ID is required" });
    }

    const { Exam } = req.tenantModels;

    const exam = await Exam.findByPk(id);

    if (!exam) {
      return res.status(404).json({ status: false, message: "Exam not found" });
    }

    return res.status(200).json({
      status: true,
      data: exam,
    });
  } catch (err) {
    console.error("Get Exam Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateExam = async (req, res) => {
  try {
    const { id } = req.params;
    const { exam_name, academicYearId } = req.body;

    if (!id) {
      return res.status(400).json({ status: false, message: "Exam ID is required" });
    }

    const { Exam } = req.tenantModels;

    const exam = await Exam.findByPk(id);
    if (!exam) {
      return res.status(404).json({ status: false, message: "Exam not found" });
    }

    if (exam_name || academicYearId) {
      const nameToCheck = exam_name || exam.exam_name;
      const yearToCheck = academicYearId || exam.academicYearId;

      const existing = await Exam.findOne({
        where: {
          id: { [Op.ne]: id },
          exam_name: nameToCheck,
          academicYearId: yearToCheck,
        },
      });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Another exam with this name already exists in the selected academic year",
        });
      }
    }

    await exam.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Exam updated successfully",
      data: exam,
    });
  } catch (err) {
    console.error("Update Exam Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteExam = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ status: false, message: "Exam ID is required" });
    }

    const { Exam } = req.tenantModels;

    const exam = await Exam.findByPk(id);
    if (!exam) {
      return res.status(404).json({ status: false, message: "Exam not found" });
    }

    await exam.destroy();

    return res.status(200).json({
      status: true,
      message: "Exam deleted successfully",
    });
  } catch (err) {
    console.error("Delete Exam Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

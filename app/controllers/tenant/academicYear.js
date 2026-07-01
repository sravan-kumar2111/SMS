const { Op } = require("sequelize");

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.createAcademicYear = async (req, res) => {
  try {
    const { yearName, startDate, endDate } = req.body;

    if (!yearName || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message: "yearName, startDate, and endDate are required",
      });
    }

    if (new Date(endDate) <= new Date(startDate)) {
      return res.status(400).json({
        status: false,
        message: "endDate must be after startDate",
      });
    }

    const { AcademicYear } = req.tenantModels;

    const existing = await AcademicYear.findOne({
      where: { yearName },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Academic year with this name already exists",
      });
    }

    const academicYear = await AcademicYear.create({
      yearName,
      startDate,
      endDate,
      isActive: false,
    });

    return res.status(201).json({
      status: true,
      message: "Academic year created successfully",
      data: academicYear,
    });
  } catch (err) {
    console.error("Create AcademicYear Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAllAcademicYears = async (req, res) => {
  try {
    const { AcademicYear } = req.tenantModels;

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";

    const where = {};
    if (search) {
      where.yearName = { [Op.iLike]: `%${search}%` };
    }

    const { count, rows } = await AcademicYear.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({
      status: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      data: rows,
    });
  } catch (err) {
    console.error("Get AcademicYears Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAcademicYearById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid academic year id is required",
      });
    }

    const { AcademicYear } = req.tenantModels;
    const academicYear = await AcademicYear.findByPk(id);

    if (!academicYear) {
      return res.status(404).json({
        status: false,
        message: "Academic year not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: academicYear,
    });
  } catch (err) {
    console.error("Get AcademicYear Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid academic year id is required",
      });
    }

    const { AcademicYear } = req.tenantModels;
    const academicYear = await AcademicYear.findByPk(id);

    if (!academicYear) {
      return res.status(404).json({
        status: false,
        message: "Academic year not found",
      });
    }

    const allowedFields = ["yearName", "startDate", "endDate", "isActive"];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.startDate && updates.endDate && new Date(updates.endDate) <= new Date(updates.startDate)) {
      return res.status(400).json({
        status: false,
        message: "endDate must be after startDate",
      });
    }

    if (updates.isActive === true) {
      await AcademicYear.update(
        { isActive: false },
        { where: { id: { [Op.ne]: id } } }
      );
    }

    await academicYear.update(updates);

    return res.status(200).json({
      status: true,
      message: "Academic year updated successfully",
      data: academicYear,
    });
  } catch (err) {
    console.error("Update AcademicYear Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid academic year id is required",
      });
    }

    const { AcademicYear } = req.tenantModels;
    const academicYear = await AcademicYear.findByPk(id);

    if (!academicYear) {
      return res.status(404).json({
        status: false,
        message: "Academic year not found",
      });
    }

    await academicYear.destroy();

    return res.status(200).json({
      status: true,
      message: "Academic year deleted successfully",
    });
  } catch (err) {
    console.error("Delete AcademicYear Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAcademicYearDashboard = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({
        status: false,
        message: "Valid academic year id is required",
      });
    }

    const {
      Student, Staff, Class, Subject, Attendance,
      ExamsTimetable, Result, FeeTransaction
    } = req.tenantModels;

    const whereAY = { academicYearId: id };

    const [
      totalStudents,
      totalStaffs,
      totalClasses,
      totalSubjects,
      totalExams,
      totalResults,
      totalAttendanceRecords,
      totalFeeCollections,
    ] = await Promise.all([
      Student.count({ where: whereAY }),
      Staff.count({ where: whereAY }),
      Class.count({ where: whereAY }),
      Subject.count({ where: whereAY }),
      ExamsTimetable.count({ where: whereAY }),
      Result.count({ where: whereAY }),
      Attendance.count({ where: whereAY }),
      FeeTransaction.sum("paidAmount", { where: whereAY }),
    ]);

    const allZero = !totalStudents && !totalStaffs && !totalClasses && !totalSubjects && !totalExams && !totalResults && !totalAttendanceRecords && !totalFeeCollections;

    const response = {
      totalStudents,
      totalStaffs,
      totalClasses,
      totalSubjects,
      totalExams,
      totalResults,
      totalAttendanceRecords,
      totalFeeCollections: totalFeeCollections || 0,
    };

    if (allZero) {
      const [
        allStudents,
        allStaffs,
        allClasses,
        allSubjects,
        allExams,
        allResults,
        allAttendanceRecords,
        allFeeCollections,
      ] = await Promise.all([
        Student.count(),
        Staff.count(),
        Class.count(),
        Subject.count(),
        ExamsTimetable.count(),
        Result.count(),
        Attendance.count(),
        FeeTransaction.sum("paidAmount"),
      ]);

      response.unfilteredTotals = {
        totalStudents: allStudents,
        totalStaffs: allStaffs,
        totalClasses: allClasses,
        totalSubjects: allSubjects,
        totalExams: allExams,
        totalResults: allResults,
        totalAttendanceRecords: allAttendanceRecords,
        totalFeeCollections: allFeeCollections || 0,
      };
    }

    return res.status(200).json({
      status: true,
      data: response,
    });
  } catch (err) {
    console.error("AcademicYear Dashboard Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudentsByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { Student } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";

    const where = { academicYearId: id };
    if (search) {
      where[Op.or] = [
        { first_name: { [Op.iLike]: `%${search}%` } },
        { last_name: { [Op.iLike]: `%${search}%` } },
        { roll_number: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Student.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Students By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getStaffsByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { Staff } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";

    const where = { academicYearId: id };
    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { emp_number: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Staff.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Staffs By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getClassesByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { Class } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";
    const status = req.query.status;

    const where = { academicYearId: id };
    if (search) where.class_name = { [Op.iLike]: `%${search}%` };
    if (status) where.status = status;

    const { count, rows } = await Class.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Classes By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getSubjectsByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { Subject } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";

    const where = { academicYearId: id };
    if (search) where.subject_name = { [Op.iLike]: `%${search}%` };

    const { count, rows } = await Subject.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Subjects By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getAttendanceByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { Attendance } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";
    const status = req.query.status;
    const fromDate = req.query.fromDate;
    const toDate = req.query.toDate;

    const where = { academicYearId: id };
    if (search) where.studentName = { [Op.iLike]: `%${search}%` };
    if (status) where.status = status;
    if (fromDate || toDate) {
      where.date = {};
      if (fromDate) where.date[Op.gte] = fromDate;
      if (toDate) where.date[Op.lte] = toDate;
    }

    const { count, rows } = await Attendance.findAndCountAll({
      where,
      order: [["date", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Attendance By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getExamsByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { ExamsTimetable } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";

    const where = { academicYearId: id };
    if (search) {
      where[Op.or] = [
        { exam_name: { [Op.iLike]: `%${search}%` } },
        { classname: { [Op.iLike]: `%${search}%` } },
        { subjectname: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await ExamsTimetable.findAndCountAll({
      where,
      order: [["exam_date", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Exams By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getResultsByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { Result } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";

    const where = { academicYearId: id };
    if (search) {
      where[Op.or] = [
        { examName: { [Op.iLike]: `%${search}%` } },
        { className: { [Op.iLike]: `%${search}%` } },
        { subjectName: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Result.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Results By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.selectAcademicYear = async (req, res) => {
  try {
    const { academicYearId } = req.body;

    if (!academicYearId || !uuidRegex.test(academicYearId)) {
      return res.status(400).json({
        status: false,
        message: "Valid academicYearId is required",
      });
    }

    const { AcademicYear } = req.tenantModels;
    const academicYear = await AcademicYear.findByPk(academicYearId, {
      attributes: ["id", "yearName", "startDate", "endDate"],
    });

    if (!academicYear) {
      return res.status(404).json({
        status: false,
        message: "Academic year not found",
      });
    }

    // Update Redis context with new academicYearId
    const redisClient = require("../../../config/redis");
    const cacheKey = `tenant_ctx:${req.context.organization_id}:${req.user.id}`;
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      const context = JSON.parse(cached);
      context.academicYearId = academicYearId;
      await redisClient.set(cacheKey, JSON.stringify(context), { EX: 60 * 60 * 24 });
    }

    // Also update req.context for this request
    req.context.academicYearId = academicYearId;

    return res.status(200).json({
      status: true,
      message: "Academic year selected successfully",
      data: {
        id: academicYear.id,
        yearName: academicYear.yearName,
      },
    });
  } catch (err) {
    console.error("Select AcademicYear Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getFeesByAcademicYear = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !uuidRegex.test(id)) {
      return res.status(400).json({ status: false, message: "Valid academic year id is required" });
    }

    const { FeeTransaction } = req.tenantModels;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";
    const status = req.query.status;

    const where = { academicYearId: id };
    if (search) where.studentId = { [Op.iLike]: `%${search}%` };
    if (status) where.status = status;

    const { count, rows } = await FeeTransaction.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({ status: true, count, totalPages: Math.ceil(count / limit), currentPage: page, data: rows });
  } catch (err) {
    console.error("Get Fees By AcademicYear Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

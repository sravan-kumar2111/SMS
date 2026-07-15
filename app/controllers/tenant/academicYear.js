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

    // Note: intentionally no all-time/unfiltered fallback here. A genuinely empty
    // academic year (e.g. one just created, not yet carried forward into) must show
    // zeros, not another year's totals — mixing years defeats the purpose of this
    // per-year dashboard and was a direct cause of "wrong year" symptoms after switching.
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

    // Persist the selection on the user's own row — this is the durable source of truth
    // that loadContext falls back to whenever there is no cache and no header override,
    // so the selection survives cache eviction/restarts instead of reverting silently.
    const { Staff, Student } = req.tenantModels;
    const UserModel = req.user.type === "student" ? Student : Staff;
    await UserModel.update(
      { academicYearId },
      { where: { id: req.user.id } }
    );

    // Update (or (re)create) the cached context with the new academicYearId
    const redisClient = require("../../../config/redis");
    const cacheKey = `tenant_ctx:${req.context.organization_id}:${req.user.id}`;
    const context = { ...req.context, academicYearId };
    try {
      await redisClient.set(cacheKey, JSON.stringify(context), { EX: 60 * 60 * 24 });
    } catch (redisErr) {
      console.error("❌ Redis set failed:", redisErr.message);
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

const carryForwardService = require("../../../services/carryForward");

exports.carryForwardPreview = async (req, res) => {
  try {
    const { sourceAcademicYearId, modules } = req.body;
    if (!sourceAcademicYearId) {
      return res.status(400).json({ status: false, message: "sourceAcademicYearId is required" });
    }
    if (!Array.isArray(modules) || modules.length === 0) {
      return res.status(400).json({ status: false, message: "modules must be a non-empty array" });
    }

    await carryForwardService.validateSourceYearPreview(sourceAcademicYearId, req.tenantModels);

    const previewData = await carryForwardService.preview(sourceAcademicYearId, null, modules, req.tenantModels);
    return res.status(200).json({ status: true, data: previewData });
  } catch (err) {
    console.error("Carry Forward Preview Error:", err);
    return res.status(400).json({ status: false, message: err.message });
  }
};

exports.carryForwardExecute = async (req, res) => {
  try {
    const { sourceAcademicYearId, targetAcademicYearId, modules } = req.body;
    if (!sourceAcademicYearId || !targetAcademicYearId) {
      return res.status(400).json({ status: false, message: "sourceAcademicYearId and targetAcademicYearId are required" });
    }
    if (!Array.isArray(modules) || modules.length === 0) {
      return res.status(400).json({ status: false, message: "modules must be a non-empty array" });
    }

    const { AcademicYear } = req.tenantModels;
    const targetAy = await AcademicYear.findByPk(targetAcademicYearId);
    if (!targetAy) {
      return res.status(404).json({ status: false, message: "Target academic year not found" });
    }

    const sourceAy = await AcademicYear.findByPk(sourceAcademicYearId);

    await carryForwardService.validateSourceYear(sourceAcademicYearId, targetAcademicYearId, req.tenantModels);

    // Refuse to re-run carry forward for a module that already has data in the target
    // year — prevents accidental double-execution creating a second, larger batch of
    // "duplicate" copies (the per-record dedup inside each module is a safety net, not
    // a substitute for this explicit guard).
    const conflicts = await carryForwardService.checkAlreadyCarried(targetAcademicYearId, modules, req.tenantModels);
    if (conflicts.length) {
      return res.status(409).json({
        status: false,
        message: "Carry Forward already completed.",
        conflictingModules: conflicts,
      });
    }

    const { connectTenant } = require("../../../config/tenantManager");
    const db = Object.values(req.tenantModels).find(m => m.sequelize)?.sequelize || connectTenant(req.context.db_name);

    await db.transaction(async (transaction) => {
      await carryForwardService.execute(sourceAcademicYearId, targetAcademicYearId, modules, req.tenantModels, transaction);
    });

    return res.status(200).json({ status: true, message: "Carry forward completed successfully" });
  } catch (err) {
    console.error("Carry Forward Execute Error:", err);
    return res.status(500).json({ status: false, message: err.message });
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

exports.getCarryForwardStatus = async (req, res) => {
  try {
    const { AcademicYear } = req.tenantModels;

    const allYears = await AcademicYear.findAll({
      order: [["createdAt", "ASC"]],
      attributes: ["id", "yearName", "createdAt"],
    });

    const count = allYears.length;

    if (count < 2) {
      return res.status(200).json({
        status: true,
        canCarryForward: false,
        sourceAcademicYearId: null,
        completed: false,
      });
    }

    const sourceAcademicYearId = allYears[count - 2].id;

    return res.status(200).json({
      status: true,
      canCarryForward: true,
      sourceAcademicYearId,
      completed: false,
    });
  } catch (err) {
    console.error("Carry Forward Status Error:", err);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
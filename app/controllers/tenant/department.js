const { Op } = require("sequelize");

exports.createDepartment = async (req, res) => {
  try {
    const { departmentName, academicYearId } = req.body;

    if (!departmentName || !academicYearId) {
      return res.status(400).json({
        status: false,
        message: "departmentName and academicYearId are required",
      });
    }

    const { Department } = req.tenantModels;

    const existing = await Department.findOne({
      where: { departmentName, academicYearId },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Department with this name already exists in this academic year",
      });
    }

    const department = await Department.create({
      departmentName,
      academicYearId,
    });

    return res.status(201).json({
      status: true,
      message: "Department created successfully",
      data: department,
    });
  } catch (err) {
    console.error("Create Department Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getDepartments = async (req, res) => {
  try {
    const { Department, AcademicYear } = req.tenantModels;

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || "";
    const academicYearId = req.query.academicYearId || req.context.academicYearId || "";

    const where = {};
    if (search) {
      where.departmentName = { [Op.iLike]: `%${search}%` };
    }
    if (academicYearId) {
      where.academicYearId = academicYearId;
    }

    const { count, rows } = await Department.findAndCountAll({
      where,
      include: [
        {
          association: "academicYear",
          attributes: ["id", "yearName"],
        },
      ],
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
    console.error("Get Departments Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getDepartmentById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Department } = req.tenantModels;

    const department = await Department.findByPk(id, {
      include: [
        {
          association: "academicYear",
          attributes: ["id", "yearName"],
        },
        {
          association: "staffs",
          attributes: ["id", "name", "email", "phone", "role"],
          required: false,
        },
      ],
    });

    if (!department) {
      return res.status(404).json({
        status: false,
        message: "Department not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: department,
    });
  } catch (err) {
    console.error("Get Department Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    const { Department } = req.tenantModels;

    const department = await Department.findByPk(id);

    if (!department) {
      return res.status(404).json({
        status: false,
        message: "Department not found",
      });
    }

    const allowedFields = ["departmentName", "academicYearId"];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.departmentName || updates.academicYearId) {
      const existing = await Department.findOne({
        where: {
          departmentName: updates.departmentName || department.departmentName,
          academicYearId: updates.academicYearId || department.academicYearId,
          id: { [Op.ne]: id },
        },
      });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Department with this name already exists in this academic year",
        });
      }
    }

    await department.update(updates);

    return res.status(200).json({
      status: true,
      message: "Department updated successfully",
      data: department,
    });
  } catch (err) {
    console.error("Update Department Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    const { Department } = req.tenantModels;

    const department = await Department.findByPk(id);

    if (!department) {
      return res.status(404).json({
        status: false,
        message: "Department not found",
      });
    }

    await department.destroy();

    return res.status(200).json({
      status: true,
      message: "Department deleted successfully",
    });
  } catch (err) {
    console.error("Delete Department Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.bulkAddDepartments = async (req, res) => {
  try {
    if (!req.body || !Array.isArray(req.body.departments)) {
      return res.status(400).json({
        status: false,
        message: "An array of departments is required in the 'departments' field",
      });
    }

    const { Department } = req.tenantModels;
    const { departments } = req.body;
    const errors = [];
    const validDepartments = [];

    for (let i = 0; i < departments.length; i++) {
      const { departmentName, academicYearId } = departments[i];
      const rowErrors = [];

      if (!departmentName) rowErrors.push("departmentName is required");
      if (!academicYearId) rowErrors.push("academicYearId is required");

      if (rowErrors.length) {
        errors.push({ row: i, errors: rowErrors });
        continue;
      }

      const existing = await Department.findOne({
        where: { departmentName, academicYearId },
      });

      if (existing) {
        errors.push({ row: i, errors: [`Department "${departmentName}" already exists in this academic year`] });
        continue;
      }

      validDepartments.push({ departmentName, academicYearId });
    }

    if (!validDepartments.length) {
      return res.status(400).json({
        status: false,
        message: "No valid departments to insert",
        errors,
      });
    }

    const created = await Department.bulkCreate(validDepartments);

    return res.status(201).json({
      status: true,
      message: `${created.length} department(s) added successfully`,
      count: created.length,
      data: created,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    console.error("Bulk Add Departments Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

const { Op } = require("sequelize");

exports.addHoliday = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: false,
        message: "Request body is missing. Send JSON with Content-Type: application/json",
      });
    }

    const {
      holidayname,
      date,
      type,
      note,
      school_code,
      academicYearId,
    } = req.body;

    if (!holidayname || !date || !school_code) {
      return res.status(400).json({ status: false, message: "Holiday name, date, and school code are required" });
    }

    const validTypes = ["public", "optional", "restricted"];
    if (type && !validTypes.includes(type)) {
      return res.status(400).json({
        status: false,
        message: "Invalid type. Must be one of: public, optional, restricted",
      });
    }

    const { Holiday } = req.tenantModels;

    const newHoliday = await Holiday.create({
      holidayname,
      date,
      type: type || "public",
      note,
      school_code,
      academicYearId,
    });

    return res.status(201).json({
      status: true,
      message: "Holiday added successfully",
      data: newHoliday,
    });
  } catch (err) {
    console.error("Add Holiday Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getHolidays = async (req, res) => {
  try {
    const { type, school_code } = req.query;

    const { Holiday } = req.tenantModels;

    const where = {};
    if (type) where.type = type;

    const holidays = await Holiday.findAll({
      where,
      order: [["date", "ASC"]],
    });

    return res.status(200).json({
      status: true,
      count: holidays.length,
      data: holidays,
    });
  } catch (err) {
    console.error("Get Holidays Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getHolidayById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Holiday ID is required",
      });
    }

    const { Holiday } = req.tenantModels;

    const holiday = await Holiday.findByPk(id);

    if (!holiday) {
      return res.status(404).json({
        status: false,
        message: "Holiday not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: holiday,
    });
  } catch (err) {
    console.error("Get Holiday Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateHoliday = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Holiday ID is required",
      });
    }

    const { Holiday } = req.tenantModels;

    const holiday = await Holiday.findByPk(id);

    if (!holiday) {
      return res.status(404).json({
        status: false,
        message: "Holiday not found",
      });
    }

    await holiday.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Holiday updated successfully",
      data: holiday,
    });
  } catch (err) {
    console.error("Update Holiday Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteHoliday = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Holiday ID is required",
      });
    }

    const { Holiday } = req.tenantModels;

    const holiday = await Holiday.findByPk(id);

    if (!holiday) {
      return res.status(404).json({
        status: false,
        message: "Holiday not found",
      });
    }

    await holiday.destroy();

    return res.status(200).json({
      status: true,
      message: "Holiday deleted successfully",
    });
  } catch (err) {
    console.error("Delete Holiday Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.bulkAddHolidays = async (req, res) => {
  try {
    if (!req.body || !Array.isArray(req.body.holidays)) {
      return res.status(400).json({
        status: false,
        message: "An array of holidays is required in the 'holidays' field",
      });
    }

    const { Holiday } = req.tenantModels;
    const { holidays } = req.body;
    const validTypes = ["public", "optional", "restricted"];
    const errors = [];
    const validHolidays = [];

    holidays.forEach((item, index) => {
      const { holidayname, date, school_code, type, note, academicYearId } = item;
      const rowErrors = [];

      if (!holidayname) rowErrors.push("holidayname is required");
      if (!date) rowErrors.push("date is required");
      if (!school_code) rowErrors.push("school_code is required");
      if (type && !validTypes.includes(type)) rowErrors.push("type must be one of: public, optional, restricted");

      if (rowErrors.length) {
        errors.push({ row: index, errors: rowErrors });
      } else {
        validHolidays.push({
          holidayname,
          date,
          school_code,
          type: type || "public",
          note,
          academicYearId,
        });
      }
    });

    if (!validHolidays.length) {
      return res.status(400).json({
        status: false,
        message: "No valid holidays to insert",
        errors,
      });
    }

    const created = await Holiday.bulkCreate(validHolidays);

    return res.status(201).json({
      status: true,
      message: `${created.length} holiday(s) added successfully`,
      count: created.length,
      data: created,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    console.error("Bulk Add Holidays Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

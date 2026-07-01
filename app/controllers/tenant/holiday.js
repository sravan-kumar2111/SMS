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
      from_date,
      to_date,
      type,
      note,
      school_code,
      academicYearId,
    } = req.body;

    if (!holidayname || !school_code) {
      return res.status(400).json({ status: false, message: "Holiday name and school code are required" });
    }

    if (!date && !(from_date && to_date)) {
      return res.status(400).json({ status: false, message: "Either 'date' or both 'from_date' and 'to_date' are required" });
    }

    if (from_date && to_date && new Date(from_date) > new Date(to_date)) {
      return res.status(400).json({ status: false, message: "from_date must be before or equal to to_date" });
    }

    const validTypes = ["public", "optional", "restricted"];
    if (type && !validTypes.includes(type)) {
      return res.status(400).json({
        status: false,
        message: "Invalid type. Must be one of: public, optional, restricted",
      });
    }

    const { Holiday } = req.tenantModels;

    const dates = [];
    if (date) {
      dates.push(date);
    } else {
      const start = new Date(from_date);
      const end = new Date(to_date);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        dates.push(d.toISOString().split("T")[0]);
      }
    }

    const holidayData = dates.map(d => ({
      holidayname,
      date: d,
      type: type || "public",
      note,
      school_code,
      academicYearId,
    }));

    const created = await Holiday.bulkCreate(holidayData);

    return res.status(201).json({
      status: true,
      message: `${created.length} holiday(s) added successfully`,
      count: created.length,
      data: created,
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
    if (school_code) where.school_code = school_code;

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
      const { holidayname, date, from_date, to_date, school_code, type, note, academicYearId } = item;
      const rowErrors = [];

      if (!holidayname) rowErrors.push("holidayname is required");
      if (!date && !(from_date && to_date)) rowErrors.push("Either 'date' or both 'from_date' and 'to_date' are required");
      if (from_date && to_date && new Date(from_date) > new Date(to_date)) rowErrors.push("from_date must be before or equal to to_date");
      if (!school_code) rowErrors.push("school_code is required");
      if (type && !validTypes.includes(type)) rowErrors.push("type must be one of: public, optional, restricted");

      if (rowErrors.length) {
        errors.push({ row: index, errors: rowErrors });
      } else {
        const dates = [];
        if (date) {
          dates.push(date);
        } else {
          const start = new Date(from_date);
          const end = new Date(to_date);
          for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            dates.push(d.toISOString().split("T")[0]);
          }
        }
        for (const d of dates) {
          validHolidays.push({
            holidayname,
            date: d,
            school_code,
            type: type || "public",
            note,
            academicYearId,
          });
        }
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

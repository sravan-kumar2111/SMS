const { Op } = require("sequelize");
const { Marketing, MarketingAttendance } = require("../model");

exports.addMarketingPerson = async (req, res) => {
  try {
    const { name, email, role, phone, whatsapp_number, date_of_join, closing_date } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        status: false,
        message: "Name and phone are required",
      });
    }

    if (email) {
      const existingEmail = await Marketing.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(400).json({
          status: false,
          message: "Marketing person with this email already exists",
        });
      }
    }

    const existingPhone = await Marketing.findOne({ where: { phone } });
    if (existingPhone) {
      return res.status(400).json({
        status: false,
        message: "Marketing person with this phone already exists",
      });
    }

    const person = await Marketing.create({
      name, email, role, phone, whatsapp_number, date_of_join, closing_date,
      status: "active",
    });

    return res.status(201).json({
      status: true,
      message: "Marketing person added successfully",
      data: person,
    });
  } catch (err) {
    console.error("Add Marketing Person Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getMarketingTeam = async (req, res) => {
  try {
    const { search } = req.query;
    const where = {};

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { phone: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const team = await Marketing.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: team.length,
      data: team,
    });
  } catch (err) {
    console.error("Get Marketing Team Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getMarketingPersonById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Marketing person ID is required",
      });
    }

    const person = await Marketing.findByPk(id);

    if (!person) {
      return res.status(404).json({
        status: false,
        message: "Marketing person not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: person,
    });
  } catch (err) {
    console.error("Get Marketing Person Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateMarketingPerson = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Marketing person ID is required",
      });
    }

    if (!body || Object.keys(body).length === 0) {
      return res.status(400).json({
        status: false,
        message: "Request body is required",
      });
    }

    const person = await Marketing.findByPk(id);

    if (!person) {
      return res.status(404).json({
        status: false,
        message: "Marketing person not found",
      });
    }

    if (body.email && body.email !== person.email) {
      const existing = await Marketing.findOne({ where: { email: req.body.email } });
      if (existing) {
        return res.status(400).json({
          status: false,
          message: "Marketing person with this email already exists",
        });
      }
    }

    await person.update(body);

    return res.status(200).json({
      status: true,
      message: "Marketing person updated successfully",
      data: person,
    });
  } catch (err) {
    console.error("Update Marketing Person Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteMarketingPerson = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Marketing person ID is required",
      });
    }

    const person = await Marketing.findByPk(id);

    if (!person) {
      return res.status(404).json({
        status: false,
        message: "Marketing person not found",
      });
    }

    await person.update({ status: "inactive" });

    return res.status(200).json({
      status: true,
      message: "Marketing person deactivated successfully",
    });
  } catch (err) {
    console.error("Delete Marketing Person Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ==================== ATTENDANCE ====================

exports.markAttendance = async (req, res) => {
  try {
    const { marketing_id, date, status, marked_by, remarks } = req.body;

    if (!marketing_id || !date || !marked_by) {
      return res.status(400).json({
        status: false,
        message: "Marketing person ID, date, and marked by are required",
      });
    }

    const existing = await MarketingAttendance.findOne({
      where: { marketing_id, date },
    });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Attendance already marked for this person on this date",
      });
    }

    const attendance = await MarketingAttendance.create({
      marketing_id, date, status: status || "present", marked_by, remarks,
    });

    return res.status(201).json({
      status: true,
      message: "Attendance marked successfully",
      data: attendance,
    });
  } catch (err) {
    console.error("Mark Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAttendance = async (req, res) => {
  try {
    const { marketing_id, date, start_date, end_date } = req.query;
    const where = {};

    if (marketing_id) where.marketing_id = marketing_id;
    if (date) where.date = date;
    if (start_date && end_date) {
      where.date = { [Op.between]: [start_date, end_date] };
    }

    const attendance = await MarketingAttendance.findAll({
      where,
      order: [["date", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: attendance.length,
      data: attendance,
    });
  } catch (err) {
    console.error("Get Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getAttendanceById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Attendance ID is required",
      });
    }

    const attendance = await MarketingAttendance.findByPk(id);

    if (!attendance) {
      return res.status(404).json({
        status: false,
        message: "Attendance record not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: attendance,
    });
  } catch (err) {
    console.error("Get Attendance By ID Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Attendance ID is required",
      });
    }

    const attendance = await MarketingAttendance.findByPk(id);

    if (!attendance) {
      return res.status(404).json({
        status: false,
        message: "Attendance record not found",
      });
    }

    await attendance.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Attendance updated successfully",
      data: attendance,
    });
  } catch (err) {
    console.error("Update Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Attendance ID is required",
      });
    }

    const attendance = await MarketingAttendance.findByPk(id);

    if (!attendance) {
      return res.status(404).json({
        status: false,
        message: "Attendance record not found",
      });
    }

    await attendance.destroy();

    return res.status(200).json({
      status: true,
      message: "Attendance record deleted successfully",
    });
  } catch (err) {
    console.error("Delete Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.markBulkAttendance = async (req, res) => {
  try {
    const { records } = req.body;

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Records array is required",
      });
    }

    let created = 0;
    let skipped = 0;

    for (const record of records) {
      const { marketing_id, date, status, marked_by, remarks } = record;

      if (!marketing_id || !date || !marked_by) continue;

      const existing = await MarketingAttendance.findOne({
        where: { marketing_id, date },
      });

      if (existing) {
        skipped++;
        continue;
      }

      await MarketingAttendance.create({
        marketing_id, date, status: status || "present", marked_by, remarks,
      });

      created++;
    }

    return res.status(201).json({
      status: true,
      message: `${created} record(s) created, ${skipped} skipped`,
      created,
      skipped,
    });
  } catch (err) {
    console.error("Bulk Attendance Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

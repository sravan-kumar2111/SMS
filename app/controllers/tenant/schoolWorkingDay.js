const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addSchoolWorkingDay = async (req, res) => {
  try {
    const { selected_days, start_time, end_time, no_of_periods, duration_of_period, academicYearId } = req.body;

    if (!selected_days || !start_time || !end_time || !no_of_periods || !duration_of_period || !academicYearId) {
      return res.status(400).json({ status: false, message: "All fields are required" });
    }

    if (!Array.isArray(selected_days) || selected_days.length === 0) {
      return res.status(400).json({ status: false, message: "selected_days must be a non-empty array" });
    }

    if (!uuidRegex.test(academicYearId)) {
      return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
    }

    const { SchoolWorkingDay } = req.tenantModels;

    const existing = await SchoolWorkingDay.findOne({ where: { academicYearId } });
    if (existing) {
      return res.status(400).json({ status: false, message: "Working days already configured for this academic year" });
    }

    const record = await SchoolWorkingDay.create({
      selected_days,
      start_time,
      end_time,
      no_of_periods,
      duration_of_period,
      academicYearId,
    });

    return res.status(201).json({ status: true, message: "School working days added successfully", data: record });
  } catch (err) {
    console.error("Add School Working Day Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getSchoolWorkingDays = async (req, res) => {
  try {
    const { academicYearId } = req.query;
    const { SchoolWorkingDay } = req.tenantModels;

    const where = {};
    if (academicYearId) {
      if (!uuidRegex.test(academicYearId)) {
        return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
      }
      where.academicYearId = academicYearId;
    }

    const records = await SchoolWorkingDay.findAll({ where, order: [["createdAt", "DESC"]] });
    return res.status(200).json({ status: true, count: records.length, data: records });
  } catch (err) {
    console.error("Get School Working Days Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.getSchoolWorkingDayById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: false, message: "ID is required" });
    }

    const { SchoolWorkingDay } = req.tenantModels;
    const record = await SchoolWorkingDay.findByPk(id);

    if (!record) {
      return res.status(404).json({ status: false, message: "School working day not found" });
    }

    return res.status(200).json({ status: true, data: record });
  } catch (err) {
    console.error("Get School Working Day Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.updateSchoolWorkingDay = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: false, message: "ID is required" });
    }

    const { SchoolWorkingDay } = req.tenantModels;
    const record = await SchoolWorkingDay.findByPk(id);

    if (!record) {
      return res.status(404).json({ status: false, message: "School working day not found" });
    }

    if (req.body.academicYearId && !uuidRegex.test(req.body.academicYearId)) {
      return res.status(400).json({ status: false, message: "Invalid academicYearId format" });
    }
    if (req.body.selected_days && (!Array.isArray(req.body.selected_days) || req.body.selected_days.length === 0)) {
      return res.status(400).json({ status: false, message: "selected_days must be a non-empty array" });
    }

    await record.update(req.body);
    return res.status(200).json({ status: true, message: "School working days updated successfully", data: record });
  } catch (err) {
    console.error("Update School Working Day Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.deleteSchoolWorkingDay = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: false, message: "ID is required" });
    }

    const { SchoolWorkingDay } = req.tenantModels;
    const record = await SchoolWorkingDay.findByPk(id);

    if (!record) {
      return res.status(404).json({ status: false, message: "School working day not found" });
    }

    await record.destroy();
    return res.status(200).json({ status: true, message: "School working days deleted successfully" });
  } catch (err) {
    console.error("Delete School Working Day Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

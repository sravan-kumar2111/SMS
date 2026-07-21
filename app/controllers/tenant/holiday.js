const { Op } = require("sequelize");
const PDFDocument = require("pdfkit");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");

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
      academicYearId: academicYearId || null,
    }));

    const existingHolidays = await Holiday.findAll({
      where: {
        date: { [Op.in]: dates },
        school_code,
      },
      attributes: ["date"],
      raw: true,
    });

    const existingDates = new Set(existingHolidays.map(h => h.date));
    const newHolidayData = holidayData.filter(h => !existingDates.has(h.date));
    const skippedDates = holidayData.filter(h => existingDates.has(h.date)).map(h => h.date);

    if (!newHolidayData.length) {
      return res.status(409).json({
        status: false,
        message: `Holiday already exists for date(s): ${skippedDates.join(", ")}`,
      });
    }

    const created = await Holiday.bulkCreate(newHolidayData);

    return res.status(201).json({
      status: true,
      message: `${created.length} holiday(s) added successfully`,
      count: created.length,
      skipped: skippedDates.length ? skippedDates : undefined,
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

    const allDates = validHolidays.map(h => h.date);
    const existingHolidays = await Holiday.findAll({
      where: {
        date: { [Op.in]: allDates },
      },
      attributes: ["date"],
      raw: true,
    });

    const existingDateSet = new Set(existingHolidays.map(h => h.date));
    const newValidHolidays = validHolidays.filter(h => !existingDateSet.has(h.date));
    const skippedDates = validHolidays.filter(h => existingDateSet.has(h.date)).map(h => h.date);

    if (!newValidHolidays.length) {
      return res.status(409).json({
        status: false,
        message: `Holiday already exists for date(s): ${skippedDates.join(", ")}`,
        errors: errors.length ? errors : undefined,
      });
    }

    const created = await Holiday.bulkCreate(newValidHolidays);

    return res.status(201).json({
      status: true,
      message: `${created.length} holiday(s) added successfully`,
      count: created.length,
      skipped: skippedDates.length ? skippedDates : undefined,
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

exports.downloadHolidayPdf = async (req, res) => {
  try {
    const { school_code, academicYearId, type, from_date, to_date } = req.query;

    if (from_date && isNaN(new Date(from_date).getTime())) {
      return res.status(400).json({ status: false, message: "Invalid from_date format" });
    }
    if (to_date && isNaN(new Date(to_date).getTime())) {
      return res.status(400).json({ status: false, message: "Invalid to_date format" });
    }
    if (from_date && to_date && new Date(from_date) > new Date(to_date)) {
      return res.status(400).json({ status: false, message: "from_date must be before or equal to to_date" });
    }

    const { Holiday } = req.tenantModels;

    const where = {};
    if (school_code) where.school_code = school_code;
    if (academicYearId) where.academicYearId = academicYearId;
    if (type) where.type = type;
    if (from_date && to_date) {
      where.date = { [Op.between]: [from_date, to_date] };
    } else if (from_date) {
      where.date = { [Op.gte]: from_date };
    } else if (to_date) {
      where.date = { [Op.lte]: to_date };
    }

    const holidays = await Holiday.findAll({ where, order: [["date", "ASC"]] });

    if (!holidays.length) {
      return res.status(404).json({ status: false, message: "No holidays found" });
    }

    const { drawHeader } = await createHeaderDrawer(req.user?.school_id);

    const doc = new PDFDocument({ margin: 40, size: "A4", bufferPages: true });
    const pageWidth = doc.page.width - 80;
    const left = 40;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=holidays_${Date.now()}.pdf`);

    doc.pipe(res);

    drawHeader(doc);
    doc.on("pageAdded", () => drawHeader(doc));

    doc.fontSize(14).font("Helvetica-Bold").text("Holiday List", left, doc.y, { align: "center", width: pageWidth });
    doc.moveDown(0.2);
    doc.fontSize(9).font("Helvetica").fillColor("#666666");
    doc.text(`Generated on: ${new Date().toLocaleString()}`, { align: "center", width: pageWidth });
    doc.fillColor("#000000");
    doc.moveDown(0.5);

    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
    doc.moveDown(0.5);

    const activeFilters = [];
    if (school_code) activeFilters.push(`School Code: ${school_code}`);
    if (academicYearId) activeFilters.push(`Academic Year: ${academicYearId}`);
    if (type) activeFilters.push(`Type: ${type}`);
    if (from_date || to_date) {
      activeFilters.push(`Date Range: ${from_date || "Start"} to ${to_date || "End"}`);
    }
    if (activeFilters.length) {
      doc.fontSize(9).font("Helvetica-Bold").text("Applied Filters:", left);
      doc.moveDown(0.2);
      doc.font("Helvetica").fontSize(8).text(activeFilters.join("  |  "), left);
      doc.moveDown(0.5);
    }

    const tableTop = doc.y;
    const colWidths = [35, 160, 80, 75, 140];
    const headers = ["S.No", "Holiday Name", "Date", "Type", "Note"];
    const rowHeight = 20;

    function drawTableHeader(docRef, y) {
      docRef.fontSize(9).font("Helvetica-Bold").fillColor("#FFFFFF");
      docRef.rect(left, y, pageWidth, rowHeight).fill("#2563EB");
      let x = left;
      for (let i = 0; i < headers.length; i++) {
        docRef.fillColor("#FFFFFF").text(headers[i], x + 4, y + 5, { width: colWidths[i] - 8 });
        x += colWidths[i];
      }
      docRef.fillColor("#000000");
      return y + rowHeight;
    }

    let currentY = drawTableHeader(doc, tableTop);

    for (let i = 0; i < holidays.length; i++) {
      if (currentY + rowHeight > doc.page.height - 60) {
        doc.addPage();
        currentY = drawTableHeader(doc, doc.y);
      }

      const h = holidays[i];
      const bgColor = i % 2 === 1 ? "#F3F4F6" : "#FFFFFF";

      doc.save();
      doc.rect(left, currentY, pageWidth, rowHeight).fill(bgColor);
      doc.restore();

      const typeLabel = h.type ? h.type.charAt(0).toUpperCase() + h.type.slice(1) : "";
      const noteText = h.note ? (h.note.length > 35 ? h.note.substring(0, 35) + "..." : h.note) : "-";

      let x = left;
      const cellY = currentY + 5;
      doc.fontSize(8).font("Helvetica");

      doc.text(String(i + 1), x + 4, cellY, { width: colWidths[0] - 8 });
      x += colWidths[0];

      doc.text(h.holidayname || "-", x + 4, cellY, { width: colWidths[1] - 8 });
      x += colWidths[1];

      doc.text(h.date || "-", x + 4, cellY, { width: colWidths[2] - 8 });
      x += colWidths[2];

      doc.text(typeLabel, x + 4, cellY, { width: colWidths[3] - 8 });
      x += colWidths[3];

      doc.text(noteText, x + 4, cellY, { width: colWidths[4] - 8 });

      doc.save();
      doc.moveTo(left, currentY + rowHeight).lineTo(left + pageWidth, currentY + rowHeight).stroke("#E5E7EB");
      doc.restore();

      currentY += rowHeight;
    }

    doc.save();
    doc.moveTo(left, currentY).lineTo(left + pageWidth, currentY).stroke("#2563EB");
    doc.restore();

    const totalPages = doc.bufferedPageRange().count;
    for (let i = 0; i < totalPages; i++) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 30;
      doc.fontSize(8).font("Helvetica-Oblique").fillColor("#999999");
      doc.text(
        `Page ${i + 1} of ${totalPages}  |  Generated by School ERP`,
        left,
        footerY,
        { align: "center", width: pageWidth }
      );
    }
    doc.fillColor("#000000");

    doc.end();
  } catch (err) {
    console.error("Download Holiday PDF Error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: "Failed to generate holiday PDF" });
    }
  }
};

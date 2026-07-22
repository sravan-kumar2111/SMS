const { Op, Sequelize } = require("sequelize");
const PDFDocument = require("pdfkit");
const { v4: uuidv4 } = require("uuid");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.addReport = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: false,
        message: "Request body is missing",
      });
    }

    const {
      reportype,
      from,
      to,
      class_id,
      section_id,
      academic_year_id,
      format,
      emailreport,
      school_code,
    } = req.body;

    if (!reportype || !school_code) {
      return res.status(400).json({
        status: false,
        message: "Report type and school code are required",
      });
    }

    const { Report } = req.tenantModels;

    const newReport = await Report.create({
      reportype,
      from,
      to,
      class_id,
      section_id,
      academic_year_id,
      format,
      emailreport: emailreport || false,
      school_code,
    });

    return res.status(201).json({
      status: true,
      message: "Report created successfully",
      data: newReport,
    });
  } catch (err) {
    console.error("Add Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getReports = async (req, res) => {
  try {
    const { reportype, school_code } = req.query;
    const academic_year_id = req.query.academic_year_id || req.context.academicYearId;

    const { Report, Class, Section, AcademicYear } = req.tenantModels;

    const where = {};
    if (reportype) where.reportype = reportype;
    if (school_code) where.school_code = school_code;
    if (academic_year_id) where.academic_year_id = academic_year_id;

    const reports = await Report.findAll({
      where,
      include: [
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: Section, as: "section", attributes: ["id", "sectionName"] },
        { model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    const data = reports.map((r) => {
      const plain = r.get({ plain: true });
      const item = {
        id: plain.id,
        reportype: plain.reportype,
        from: plain.from,
        to: plain.to,
        class_id: plain.class_id,
        class_name: plain.class?.class_name || null,
        section_id: plain.section_id,
        section_name: plain.section?.sectionName || null,
        academic_year_id: plain.academic_year_id,
        academic_year: plain.academicYear?.yearName || null,
        format: plain.format,
        emailreport: plain.emailreport,
        school_code: plain.school_code,
        createdAt: plain.createdAt,
        updatedAt: plain.updatedAt,
      };
      if (plain.data) {
        Object.assign(item, plain.data);
      }
      return item;
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Reports Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getReportById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Report ID is required",
      });
    }

    const { Report, Class, Section, AcademicYear } = req.tenantModels;

    const report = await Report.findByPk(id, {
      include: [
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: Section, as: "section", attributes: ["id", "sectionName"] },
        { model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] },
      ],
    });

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    const plain = report.get({ plain: true });
    const responseData = {
      id: plain.id,
      reportype: plain.reportype,
      from: plain.from,
      to: plain.to,
      class_id: plain.class_id,
      class_name: plain.class?.class_name || null,
      section_id: plain.section_id,
      section_name: plain.section?.sectionName || null,
      academic_year_id: plain.academic_year_id,
      academic_year: plain.academicYear?.yearName || null,
      format: plain.format,
      emailreport: plain.emailreport,
      school_code: plain.school_code,
      createdAt: plain.createdAt,
      updatedAt: plain.updatedAt,
    };

    if (plain.data) {
      Object.assign(responseData, plain.data);
    }

    return res.status(200).json({
      status: true,
      data: responseData,
    });
  } catch (err) {
    console.error("Get Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateReport = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Report ID is required",
      });
    }

    const { Report } = req.tenantModels;

    const report = await Report.findByPk(id);

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    await report.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Report updated successfully",
      data: report,
    });
  } catch (err) {
    console.error("Update Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteReport = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Report ID is required",
      });
    }

    const { Report } = req.tenantModels;

    const report = await Report.findByPk(id);

    if (!report) {
      return res.status(404).json({
        status: false,
        message: "Report not found",
      });
    }

    await report.destroy();

    return res.status(200).json({
      status: true,
      message: "Report deleted successfully",
    });
  } catch (err) {
    console.error("Delete Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.downloadReport = async (req, res) => {
  try {
    const { id } = req.params;

    const { Report, Class, Section, AcademicYear } = req.tenantModels;

    let reports;
    if (id) {
      const report = await Report.findByPk(id, {
        include: [
          { model: Class, as: "class", attributes: ["id", "class_name"] },
          { model: Section, as: "section", attributes: ["id", "sectionName"] },
          { model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] },
        ],
      });
      if (!report) {
        return res.status(404).json({ status: false, message: "Report not found" });
      }
      reports = [report];
    } else {
      reports = await Report.findAll({
        include: [
          { model: Class, as: "class", attributes: ["id", "class_name"] },
          { model: Section, as: "section", attributes: ["id", "sectionName"] },
          { model: AcademicYear, as: "academicYear", attributes: ["id", "yearName"] },
        ],
        order: [["createdAt", "DESC"]],
        limit: 50,
      });
    }

    const { drawHeader } = await createHeaderDrawer(req.user?.school_id);

    const doc = new PDFDocument({ margin: 40, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=reports_${Date.now()}.pdf`);

    doc.pipe(res);

    drawHeader(doc);
    doc.on("pageAdded", () => drawHeader(doc));

    const pageWidth = doc.page.width - 80;
    const left = 40;

    for (let idx = 0; idx < reports.length; idx++) {
      if (idx > 0) doc.addPage();

      const r = reports[idx];
      const plain = r.get({ plain: true });

      // Report title below school header
      doc.fontSize(14).font("Helvetica-Bold").text(plain.reportype || "Report", left, doc.y, { align: "center", width: pageWidth });
      doc.moveDown(0.3);
      doc.fontSize(10).font("Helvetica").text(`Generated on: ${new Date(plain.createdAt).toLocaleString()}`, { align: "center", width: pageWidth });
      doc.moveDown(0.8);

      // Divider
      doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
      doc.moveDown(0.8);

      // Report Info
      doc.fontSize(11).font("Helvetica-Bold").text("Report Information", left);
      doc.moveDown(0.5);

      const detailsLeft = left;
      const detailsRight = left + pageWidth / 2;

      doc.fontSize(9).font("Helvetica");
      doc.text(`From: ${plain.from || "N/A"}`, detailsLeft, doc.y, { continued: true });
      doc.text(`To: ${plain.to || "N/A"}`, detailsRight);

      const row1Y = doc.y;
      doc.text(`Class: ${plain.class?.class_name || "N/A"}`, detailsLeft, row1Y, { continued: true });
      doc.text(`Section: ${plain.section?.sectionName || "N/A"}`, detailsRight);

      const row2Y = doc.y;
      doc.text(`Academic Year: ${plain.academicYear?.yearName || "N/A"}`, detailsLeft, row2Y, { continued: true });
      doc.text(`Format: ${plain.format || "N/A"}`, detailsRight);

      doc.moveDown(1);

      // Divider
      doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
      doc.moveDown(0.8);

      // Report Data
      if (plain.data) {
        const reportData = typeof plain.data === "string" ? JSON.parse(plain.data) : plain.data;

        const skipSections = ["filters", "report_type", "generated_at", "report_type"];

        for (const [sectionKey, sectionValue] of Object.entries(reportData)) {
          if (skipSections.includes(sectionKey)) continue;

          if (doc.y > doc.page.height - 100) {
            doc.addPage();
          }

          const label = sectionKey
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());

          doc.fontSize(11).font("Helvetica-Bold").text(label, left);
          doc.moveDown(0.3);

          const isUuid = (val) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val));

          if (Array.isArray(sectionValue)) {
            if (sectionValue.length > 0) {
              const idFields = ["student_id", "staff_id", "teacher_id", "id", "fee_reference_id"];
              const headers = Object.keys(sectionValue[0]).filter(
                (h) => !idFields.includes(h) && !isUuid(sectionValue[0][h])
              );
              if (headers.length > 6) {
                drawReportTableCompact(doc, left, pageWidth, headers, sectionValue);
              } else {
                drawReportTable(doc, left, pageWidth, headers, sectionValue);
              }
            } else {
              doc.fontSize(9).font("Helvetica").fillColor("#666666").text("No data", left);
              doc.fillColor("#000000");
            }
          } else if (sectionValue !== null && typeof sectionValue === "object") {
            for (const [k, v] of Object.entries(sectionValue)) {
              if (isUuid(v)) continue;
              const keyLabel = k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
              const displayVal = v !== null && typeof v === "object" ? JSON.stringify(v) : v;
              if (k === keyLabel && isUuid(displayVal)) continue;
              doc.fontSize(10).font("Helvetica").text(`${keyLabel}: ${displayVal}`, left, doc.y, { width: pageWidth });
            }
          } else {
            if (!isUuid(sectionValue)) {
              doc.fontSize(10).font("Helvetica").text(`${sectionValue}`, left);
            }
          }

          doc.moveDown(0.5);
        }
      }

      // Footer
      doc.moveDown(1);
      doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#CCCCCC");
      doc.moveDown(0.5);
      doc.fontSize(8).font("Helvetica-Oblique").fillColor("#999999");
      doc.text(`Report ID: ${plain.id}  |  Generated on: ${new Date().toLocaleString()}`, { align: "center" });
    }

    doc.end();
  } catch (err) {
    console.error("Download Report Error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ status: false, message: "Failed to generate report PDF" });
    }
  }
};

function drawReportTable(doc, left, width, headers, rows) {
  const colW = width / headers.length;
  const cellPadding = 4;
  const headerH = 18;

  doc.fontSize(9).font("Helvetica-Bold").fillColor("#FFFFFF");
  const headerY = doc.y;
  doc.rect(left, headerY, width, headerH).fill("#2563EB");
  let hx = left;
  for (const h of headers) {
    const label = h.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    doc.fillColor("#FFFFFF").text(label, hx + cellPadding, headerY + cellPadding, { width: colW - cellPadding * 2, height: headerH, lineBreak: false });
    hx += colW;
  }
  doc.fillColor("#000000");
  doc.y = headerY + headerH;
  doc.moveDown(0.4);

  doc.font("Helvetica").fontSize(9);
  for (const row of rows) {
    if (doc.y > doc.page.height - 40) {
      doc.addPage();
    }
    const rowY = doc.y;
    let rx = left;
    for (const h of headers) {
      let val = row[h] !== null && row[h] !== undefined ? String(row[h]) : "";
      if (val.length > 35) val = val.substring(0, 35) + "...";
      doc.text(val, rx + cellPadding, rowY + 2, { width: colW - cellPadding * 2 });
      rx += colW;
    }
    doc.moveDown(0.3);
  }
}

function drawReportTableCompact(doc, left, width, headers, rows) {
  const colW = width / headers.length;
  const cellPadding = 3;

  doc.fontSize(7).font("Helvetica-Bold").fillColor("#FFFFFF");
  const headerY = doc.y;
  const headerH = 14;
  doc.rect(left, headerY, width, headerH).fill("#2563EB");
  let hx = left;
  for (const h of headers) {
    const label = h.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    doc.fillColor("#FFFFFF").text(label, hx + cellPadding, headerY + 3, { width: colW - cellPadding * 2, height: headerH, lineBreak: false });
    hx += colW;
  }
  doc.fillColor("#000000");
  doc.y = headerY + headerH;
  doc.moveDown(0.3);

  doc.font("Helvetica").fontSize(7);
  for (const row of rows) {
    if (doc.y > doc.page.height - 40) {
      doc.addPage();
    }
    const rowY = doc.y;
    let rx = left;
    for (const h of headers) {
      let val = row[h] !== null && row[h] !== undefined ? String(row[h]) : "";
      if (val.length > 25) val = val.substring(0, 25) + "...";
      doc.text(val, rx + cellPadding, rowY + 1, { width: colW - cellPadding * 2 });
      rx += colW;
    }
    doc.moveDown(0.2);
  }
}

const getDateRange = (report_range, from_date, to_date) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  if (report_range === "this_month") {
    const start = new Date(year, month, 1).toISOString().split("T")[0];
    const end = new Date(year, month + 1, 0).toISOString().split("T")[0];
    return { startDate: start, endDate: end };
  }

  if (report_range === "last_month") {
    const start = new Date(year, month - 1, 1).toISOString().split("T")[0];
    const end = new Date(year, month, 0).toISOString().split("T")[0];
    return { startDate: start, endDate: end };
  }

  if (report_range === "custom" && from_date && to_date) {
    if (new Date(from_date) > new Date(to_date)) {
      throw new Error("from_date cannot be after to_date");
    }
    return { startDate: from_date, endDate: to_date };
  }

  const start = new Date(year, month, 1).toISOString().split("T")[0];
  const end = new Date(year, month + 1, 0).toISOString().split("T")[0];
  return { startDate: start, endDate: end };
};

exports.generateAttendanceReport = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { academic_year_id, class_id, section_id, report_range, from_date, to_date, include_sections } = req.body;

    if (!academic_year_id) {
      return res.status(400).json({ status: false, message: "academic_year_id is required" });
    }

    let startDate, endDate;
    try {
      const range = getDateRange(report_range, from_date, to_date);
      startDate = range.startDate;
      endDate = range.endDate;
    } catch (err) {
      return res.status(400).json({ status: false, message: err.message });
    }

    const { Student, Attendance, Class, Section, Staff, Report } = req.tenantModels;

    const studentWhere = { school_id, academicYearId: academic_year_id, status: "active" };
    if (class_id) studentWhere.class_id = class_id;
    if (section_id) studentWhere.sectionId = section_id;

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "first_name", "last_name", "admission_number", "roll_number", "class_id", "sectionId"],
      include: [
        { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
        { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
      ],
      order: [["roll_number", "ASC"]],
    });

    if (!students.length) {
      return res.status(200).json({
        status: true,
        message: "No active students found for the selected filters",
        report_period: { from: startDate, to: endDate },
        data: {},
      });
    }

    const studentIds = students.map((s) => s.id);
    const className = students[0]?.classDetail?.class_name || null;
    const sectionName = students[0]?.sectionDetail?.sectionName || null;

    const attendanceWhere = {
      studentId: { [Op.in]: studentIds },
      date: { [Op.between]: [startDate, endDate] },
    };
    if (class_id) attendanceWhere.class_id = class_id;
    if (section_id) attendanceWhere.section_id = section_id;

    const attendanceRecords = await Attendance.findAll({
      where: attendanceWhere,
      include: [
        { model: Student, as: "student", attributes: ["id", "first_name", "last_name", "admission_number"] },
        { model: Class, as: "class", attributes: ["id", "class_name"] },
        { model: Section, as: "section", attributes: ["id", "sectionName"] },
        { model: Staff, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["date", "ASC"]],
    });

    const sections = include_sections || {};
    const data = {};

    // Section 1: Class Wise Attendance Summary
    if (sections.class_summary) {
      let totalPresent = 0;
      let totalAbsent = 0;
      for (const rec of attendanceRecords) {
        const status = rec.status.toLowerCase();
        if (status === "present") totalPresent++;
        else if (status === "absent") totalAbsent++;
      }
      const totalRecords = totalPresent + totalAbsent;
      const percentage = totalRecords > 0 ? ((totalPresent / totalRecords) * 100).toFixed(2) : "0.00";

      data.class_summary = {
        class_name: className,
        section_name: sectionName,
        total_students: students.length,
        total_present: totalPresent,
        total_absent: totalAbsent,
        attendance_percentage: percentage,
      };
    }

    // Section 2: Daily Attendance List
    if (sections.daily_attendance) {
      data.daily_attendance = attendanceRecords.map((rec) => ({
        date: rec.date,
        student_name: rec.student ? `${rec.student.first_name} ${rec.student.last_name}`.trim() : null,
        admission_no: rec.student?.admission_number || null,
        status: rec.status.charAt(0).toUpperCase() + rec.status.slice(1),
      }));
    }

    // Section 3: Chronic Absentees (5+ absences)
    if (sections.chronic_absentees) {
      const absenceCounts = {};
      for (const rec of attendanceRecords) {
        if (rec.status.toLowerCase() === "absent") {
          const sid = rec.studentId;
          if (!absenceCounts[sid]) {
            absenceCounts[sid] = { count: 0, student: rec.student };
          }
          absenceCounts[sid].count++;
        }
      }

      data.chronic_absentees = Object.entries(absenceCounts)
        .filter(([, v]) => v.count >= 5)
        .map(([sid, v]) => ({
          student_id: sid,
          student_name: v.student ? `${v.student.first_name} ${v.student.last_name}`.trim() : null,
          admission_no: v.student?.admission_number || null,
          absent_days: v.count,
        }))
        .sort((a, b) => b.absent_days - a.absent_days);
    }

    // Section 4: Teacher Wise Attendance Marking Status
    if (sections.teacher_wise_status) {
      const teacherMap = {};
      const seenTeacherDates = new Set();

      for (const rec of attendanceRecords) {
        if (rec.teacher_id) {
          const key = `${rec.teacher_id}_${rec.date}`;
          if (!seenTeacherDates.has(key)) {
            seenTeacherDates.add(key);
            if (!teacherMap[rec.teacher_id]) {
              teacherMap[rec.teacher_id] = { count: 0, name: rec.teacher?.name || null };
            }
            teacherMap[rec.teacher_id].count++;
          }
        }
      }

      data.teacher_wise_status = Object.entries(teacherMap).map(([tid, v]) => ({
        teacher_id: tid,
        teacher_name: v.name,
        attendance_marked: v.count,
      }));
    }

    const reportRecord = await Report.create({
      reportype: "attendance_report",
      from: startDate,
      to: endDate,
      class_id: class_id || null,
      section_id: section_id || null,
      academic_year_id,
      format: "json",
      emailreport: false,
      school_code: school_id,
    });

    return res.status(200).json({
      status: true,
      message: "Attendance report generated successfully",
      report_id: reportRecord.id,
      report_period: { from: startDate, to: endDate },
      data,
    });
  } catch (err) {
    console.error("Generate Attendance Report Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

exports.generateStudentReport = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { academic_year_id, class_id, section_id, student_id, report_range, from_date, to_date, include_sections } = req.body;

    if (!academic_year_id) {
      return res.status(400).json({ status: false, message: "academic_year_id is required" });
    }

    let startDate, endDate;
    try {
      const range = getDateRange(report_range, from_date, to_date);
      startDate = range.startDate;
      endDate = range.endDate;
    } catch (err) {
      return res.status(400).json({ status: false, message: err.message });
    }

    const { Student, Attendance, Class, Section, Report } = req.tenantModels;

    const studentWhere = { school_id, academicYearId: academic_year_id, status: "active" };
    if (class_id) studentWhere.class_id = class_id;
    if (section_id) studentWhere.sectionId = section_id;

    const students = await Student.findAll({
      where: studentWhere,
      include: [
        { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
        { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
      ],
      order: [["roll_number", "ASC"]],
    });

    const data = {};

    // 1. student_list
    if (include_sections?.student_list) {
      data.student_list = students.map((s) => ({
        student_id: s.id,
        admission_number: s.admission_number,
        roll_number: s.roll_number,
        student_name: `${s.first_name} ${s.last_name}`.trim(),
        gender: s.gender,
        class_name: s.classDetail?.class_name || null,
        section_name: s.sectionDetail?.sectionName || null,
        status: s.status,
      }));
    }

    // 2. admission_report
    if (include_sections?.admission_report) {
      const admitted = students.filter(
        (s) => s.admission_date && s.admission_date >= startDate && s.admission_date <= endDate
      );
      data.admission_report = {
        total_admissions: admitted.length,
        students: admitted.map((s) => ({
          student_id: s.id,
          admission_number: s.admission_number,
          roll_number: s.roll_number,
          student_name: `${s.first_name} ${s.last_name}`.trim(),
          admission_date: s.admission_date,
          class_name: s.classDetail?.class_name || null,
          section_name: s.sectionDetail?.sectionName || null,
        })),
      };
    }

    // 3. transfer_report
    if (include_sections?.transfer_report) {
      const { Op } = require("sequelize");
      const transferred = await Student.findAll({
        where: {
          school_id,
          academicYearId: academic_year_id,
          status: "transferred",
          transfer_date: {
            [Op.between]: [startDate, endDate],
          },
          ...(class_id && { class_id }),
          ...(section_id && { sectionId: section_id }),
        },
        include: [
          { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
          { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
        ],
        order: [["transfer_date", "DESC"]],
      });

      data.transfer_report = {
        total_transferred: transferred.length,
        students: transferred.map((s) => ({
          student_id: s.id,
          admission_number: s.admission_number,
          roll_number: s.roll_number,
          student_name: `${s.first_name} ${s.last_name}`.trim(),
          transfer_date: s.transfer_date,
          class_name: s.classDetail?.class_name || null,
          section_name: s.sectionDetail?.sectionName || null,
        })),
      };
    }

    // 4. class_strength
    if (include_sections?.class_strength) {
      const strengthMap = {};
      for (const s of students) {
        const key = `${s.classDetail?.class_name || "Unknown"}_${s.sectionDetail?.sectionName || "Unknown"}`;
        if (!strengthMap[key]) {
          strengthMap[key] = {
            class_name: s.classDetail?.class_name || "Unknown",
            section_name: s.sectionDetail?.sectionName || "Unknown",
            total_students: 0,
          };
        }
        strengthMap[key].total_students++;
      }
      data.class_strength = Object.values(strengthMap);
    }

    // 5. student_attendance
    if (include_sections?.student_attendance) {
      const studentIds = students.map((s) => s.id);
      const attendanceWhere = {
        studentId: { [Op.in]: studentIds },
        date: { [Op.between]: [startDate, endDate] },
      };

      const attendanceRecords = await Attendance.findAll({ where: attendanceWhere });

      const attendanceMap = {};
      for (const rec of attendanceRecords) {
        const sid = rec.studentId;
        if (!attendanceMap[sid]) {
          attendanceMap[sid] = { total_present: 0, total_absent: 0, total_leave: 0 };
        }
        const status = rec.status.toLowerCase();
        if (status === "present") attendanceMap[sid].total_present++;
        else if (status === "absent") attendanceMap[sid].total_absent++;
        else if (status === "leave") attendanceMap[sid].total_leave++;
      }

      data.student_attendance = students.map((s) => {
        const att = attendanceMap[s.id] || { total_present: 0, total_absent: 0, total_leave: 0 };
        const total = att.total_present + att.total_absent + att.total_leave;
        const pct = total > 0 ? ((att.total_present / total) * 100).toFixed(2) : "0.00";
        return {
          student_id: s.id,
          student_name: `${s.first_name} ${s.last_name}`.trim(),
          total_present: att.total_present,
          total_absent: att.total_absent,
          total_leave: att.total_leave,
          attendance_percentage: pct,
        };
      });
    }

    // 6. student_attendance_by_id
    if (include_sections?.student_attendance_by_id && student_id) {
      const student = await Student.findByPk(student_id, {
        include: [
          { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
          { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
        ],
      });

      if (!student) {
        data.student_attendance_by_id = { message: "Student not found" };
      } else {
        const attRecords = await Attendance.findAll({
          where: {
            studentId: student_id,
            date: { [Op.between]: [startDate, endDate] },
          },
          order: [["date", "ASC"]],
        });

        let total_present = 0;
        let total_absent = 0;
        let total_leave = 0;

        const attendance_details = attRecords.map((rec) => {
          const status = rec.status.toLowerCase();
          if (status === "present") total_present++;
          else if (status === "absent") total_absent++;
          else if (status === "leave") total_leave++;
          return { date: rec.date, status: rec.status };
        });

        const total = total_present + total_absent + total_leave;
        const pct = total > 0 ? ((total_present / total) * 100).toFixed(2) : "0.00";

        data.student_attendance_by_id = {
          student_id: student.id,
          admission_number: student.admission_number,
          roll_number: student.roll_number,
          student_name: `${student.first_name} ${student.last_name}`.trim(),
          class_name: student.classDetail?.class_name || null,
          section_name: student.sectionDetail?.sectionName || null,
          total_present,
          total_absent,
          total_leave,
          attendance_percentage: pct,
          attendance_details,
        };
      }
    }

    const reportRecord = await Report.create({
      reportype: "student_report",
      from: startDate,
      to: endDate,
      class_id: class_id || null,
      section_id: section_id || null,
      academic_year_id,
      format: "json",
      emailreport: false,
      school_code: school_id,
    });

    return res.status(200).json({
      status: true,
      message: "Student report generated successfully",
      report_id: reportRecord.id,
      report_period: { from: startDate, to: endDate },
      data,
    });
  } catch (err) {
    console.error("Generate Student Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.generateStaffReport = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { academic_year_id, staff_id, report_range, from_date, to_date, include_sections } = req.body;

    if (!academic_year_id) {
      return res.status(400).json({ status: false, message: "academic_year_id is required" });
    }

    if (report_range === "custom" && (!from_date || !to_date)) {
      return res.status(400).json({
        status: false,
        message: "from_date and to_date are required for custom range",
      });
    }

    let startDate, endDate;
    try {
      const range = getDateRange(report_range, from_date, to_date);
      startDate = range.startDate;
      endDate = range.endDate;
    } catch (err) {
      return res.status(400).json({ status: false, message: err.message });
    }

    const { Staff, StaffAttendance, Leave, Payslip, Department, Report } = req.tenantModels;

    const staffWhere = { school_id, academicYearId: academic_year_id, status: "active" };
    if (staff_id) staffWhere.id = staff_id;

    const staffList = await Staff.findAll({
      where: staffWhere,
      include: [
        { model: Department, as: "department", attributes: ["id", "departmentName"] },
      ],
      order: [["name", "ASC"]],
    });

    const data = {};

    // 1. staff_list
    if (include_sections?.staff_list) {
      data.staff_list = staffList.map((s) => ({
        staff_id: s.id,
        employee_id: s.emp_number,
        staff_name: s.name,
        email: s.email,
        phone: s.phone,
        department: s.department?.departmentName || null,
        designation: null,
        date_of_join: s.date_of_join,
        monthly_salary: s.salary,
        status: s.status,
      }));
    }

    // 2. staff_attendance
    if (include_sections?.staff_attendance) {
      const staffIds = staffList.map((s) => s.id);
      const attendanceRecords = await StaffAttendance.findAll({
        where: {
          staff_id: { [Op.in]: staffIds },
          date: { [Op.between]: [startDate, endDate] },
        },
      });

      const attendanceMap = {};
      for (const rec of attendanceRecords) {
        const sid = rec.staff_id;
        if (!attendanceMap[sid]) {
          attendanceMap[sid] = { total_present: 0, total_absent: 0, total_leave: 0, total_halfday: 0 };
        }
        const status = rec.status.toLowerCase();
        if (status === "present") attendanceMap[sid].total_present++;
        else if (status === "absent") attendanceMap[sid].total_absent++;
        else if (status === "leave") attendanceMap[sid].total_leave++;
        else if (status === "halfday") attendanceMap[sid].total_halfday++;
      }

      data.staff_attendance = staffList.map((s) => {
        const att = attendanceMap[s.id] || { total_present: 0, total_absent: 0, total_leave: 0, total_halfday: 0 };
        const totalDays = att.total_present + att.total_absent + att.total_leave + att.total_halfday;
        const pct = totalDays > 0 ? ((att.total_present / totalDays) * 100).toFixed(2) : "0.00";
        return {
          staff_id: s.id,
          staff_name: s.name,
          total_present: att.total_present,
          total_absent: att.total_absent,
          total_leave: att.total_leave,
          attendance_percentage: pct,
        };
      });
    }

    // 3. leave_utilization
    if (include_sections?.leave_utilization) {
      const staffIds = staffList.map((s) => s.id);
      const leaveRecords = await Leave.findAll({
        where: {
          staff_id: { [Op.in]: staffIds },
          start_date: { [Op.between]: [startDate, endDate] },
        },
      });

      const leaveMap = {};
      for (const rec of leaveRecords) {
        const sid = rec.staff_id;
        if (!leaveMap[sid]) {
          leaveMap[sid] = { total_leave_requests: 0, approved_leaves: 0, pending_leaves: 0, rejected_leaves: 0, total_leave_days: 0 };
        }
        leaveMap[sid].total_leave_requests++;
        leaveMap[sid].total_leave_days += rec.total_days;
        const status = rec.status.toLowerCase();
        if (status === "approved") leaveMap[sid].approved_leaves++;
        else if (status === "pending") leaveMap[sid].pending_leaves++;
        else if (status === "rejected") leaveMap[sid].rejected_leaves++;
      }

      data.leave_utilization = staffList.map((s) => {
        const lv = leaveMap[s.id] || { total_leave_requests: 0, approved_leaves: 0, pending_leaves: 0, rejected_leaves: 0, total_leave_days: 0 };
        return {
          staff_id: s.id,
          staff_name: s.name,
          total_leave_requests: lv.total_leave_requests,
          approved_leaves: lv.approved_leaves,
          pending_leaves: lv.pending_leaves,
          rejected_leaves: lv.rejected_leaves,
          total_leave_days: lv.total_leave_days,
        };
      });
    }

    // 4. payroll_report
    if (include_sections?.payroll_report) {
      const staffIds = staffList.map((s) => s.id);
      const payslipRecords = await Payslip.findAll({
        where: {
          staff_id: { [Op.in]: staffIds },
          payment_date: { [Op.between]: [startDate, endDate] },
        },
      });

      const payslipMap = {};
      for (const rec of payslipRecords) {
        const sid = rec.staff_id;
        if (!payslipMap[sid]) payslipMap[sid] = [];
        payslipMap[sid].push(rec);
      }

      data.payroll_report = staffList.flatMap((s) => {
        const records = payslipMap[s.id] || [];
        if (!records.length) {
          return [{
            staff_id: s.id,
            employee_id: s.emp_number,
            staff_name: s.name,
            monthly_salary: s.salary,
            total_paid: null,
            payment_date: null,
            payment_status: null,
          }];
        }
        return records.map((r) => ({
          staff_id: s.id,
          employee_id: s.emp_number,
          staff_name: s.name,
          monthly_salary: r.base_gross_salary,
          total_paid: r.net_salary,
          payment_date: r.payment_date,
          payment_status: r.payment_status,
        }));
      });
    }

    // 5. staff_attendance_by_id
    if (include_sections?.staff_attendance_by_id && staff_id) {
      const staff = await Staff.findByPk(staff_id, {
        include: [
          { model: Department, as: "department", attributes: ["id", "departmentName"] },
        ],
      });

      if (!staff) {
        data.staff_attendance_by_id = { message: "Staff not found" };
      } else {
        const attRecords = await StaffAttendance.findAll({
          where: {
            staff_id,
            date: { [Op.between]: [startDate, endDate] },
          },
          order: [["date", "ASC"]],
        });

        let total_present = 0;
        let total_absent = 0;
        let total_leave = 0;
        let total_halfday = 0;

        const attendance_details = attRecords.map((rec) => {
          const status = rec.status.toLowerCase();
          if (status === "present") total_present++;
          else if (status === "absent") total_absent++;
          else if (status === "leave") total_leave++;
          else if (status === "halfday") total_halfday++;
          return { date: rec.date, status: rec.status };
        });

        const totalDays = total_present + total_absent + total_leave + total_halfday;
        const pct = totalDays > 0 ? ((total_present / totalDays) * 100).toFixed(2) : "0.00";

        data.staff_attendance_by_id = {
          staff_id: staff.id,
          employee_id: staff.emp_number,
          staff_name: staff.name,
          department: staff.department?.departmentName || null,
          designation: null,
          total_present,
          total_absent,
          total_leave,
          attendance_percentage: pct,
          attendance_details,
        };
      }
    }

    const reportRecord = await Report.create({
      reportype: "staff_report",
      from: startDate,
      to: endDate,
      class_id: null,
      section_id: null,
      academic_year_id,
      format: "json",
      emailreport: false,
      school_code: school_id,
    });

    return res.status(200).json({
      status: true,
      message: "Staff report generated successfully",
      report_id: reportRecord.id,
      report_period: { from: startDate, to: endDate },
      data,
    });
  } catch (err) {
    console.error("Generate Staff Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.generateMonthlyFeeCollectionReport = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { academic_year_id, class_id, section_id, student_id, report_range, from_date, to_date, include_sections } = req.body;

    if (!academic_year_id) {
      return res.status(400).json({ status: false, message: "academic_year_id is required" });
    }

    let startDate, endDate;
    try {
      const range = getDateRange(report_range, from_date, to_date);
      startDate = range.startDate;
      endDate = range.endDate;
    } catch (err) {
      return res.status(400).json({ status: false, message: err.message });
    }

    if (!academic_year_id || !uuidRegex.test(academic_year_id)) {
      return res.status(400).json({ status: false, message: "Valid academic_year_id is required" });
    }
    if (class_id && !uuidRegex.test(class_id)) {
      return res.status(400).json({ status: false, message: "Invalid class_id format" });
    }
    if (section_id && !uuidRegex.test(section_id)) {
      return res.status(400).json({ status: false, message: "Invalid section_id format" });
    }
    if (student_id && !uuidRegex.test(student_id)) {
      return res.status(400).json({ status: false, message: "Invalid student_id format" });
    }

    const { Student, Class, Section, Parent, Payment, StudentFeeAssignment, FeeStructure, FeeHeadMaster, Report, TransportFee } = req.tenantModels;

    const studentWhere = { school_id, academicYearId: academic_year_id, status: "active" };
    if (class_id) studentWhere.class_id = class_id;
    if (section_id) studentWhere.sectionId = section_id;
    if (student_id) studentWhere.id = student_id;

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "first_name", "last_name", "class_id", "sectionId", "parentId"],
      include: [
        { model: Class, as: "classDetail", attributes: ["id", "class_name"] },
        { model: Section, as: "sectionDetail", attributes: ["id", "sectionName"] },
      ],
      order: [["roll_number", "ASC"]],
    });

    if (!students.length) {
      return res.status(200).json({
        status: true,
        message: "No active students found for the selected filters",
        report_period: { from: startDate, to: endDate },
        data: {},
      });
    }

    const studentIds = students.map((s) => s.id);

    const parentIds = [...new Set(students.map((s) => s.parentId).filter(Boolean))];
    const parentsList = parentIds.length
      ? await Parent.findAll({ where: { id: { [Op.in]: parentIds } }, attributes: ["id", "father_name", "mother_name", "father_phone", "mother_phone"] })
      : [];
    const parentsMap = {};
    for (const p of parentsList) {
      parentsMap[p.id] = p;
    }

    const feeAssignments = await StudentFeeAssignment.findAll({
      where: { studentId: { [Op.in]: studentIds } },
    });

    const feeStructureIds = [...new Set(feeAssignments.map((a) => a.feeStructureId).filter(Boolean))];
    const feeStructures = feeStructureIds.length
      ? await FeeStructure.findAll({ where: { id: { [Op.in]: feeStructureIds } } })
      : [];
    const feeStructuresMap = {};
    for (const fs of feeStructures) {
      feeStructuresMap[fs.id] = fs;
    }

    const feeHeadIds = [...new Set(feeStructures.map((fs) => fs.feeHeadId).filter(Boolean))];
    const feeHeads = feeHeadIds.length
      ? await FeeHeadMaster.findAll({ where: { id: { [Op.in]: feeHeadIds } } })
      : [];
    const feeHeadsMap = {};
    for (const fh of feeHeads) {
      feeHeadsMap[fh.id] = fh;
    }

    const allPayments = await Payment.findAll({
      where: {
        student_id: { [Op.in]: studentIds },
      },
      order: [["payment_date", "ASC"]],
    });

    const periodPayments = allPayments.filter(
      (p) => p.payment_date >= startDate && p.payment_date <= endDate
    );

    const paidByAssignment = {};
    for (const p of allPayments) {
      if (p.fee_reference_id) {
        paidByAssignment[p.fee_reference_id] = (paidByAssignment[p.fee_reference_id] || 0) + (p.amount_received || 0);
      }
    }

    const paymentsByStudent = {};
    for (const p of allPayments) {
      const sid = p.student_id;
      if (!paymentsByStudent[sid]) paymentsByStudent[sid] = [];
      paymentsByStudent[sid].push(p);
    }

    const studentsMap = {};
    for (const s of students) {
      studentsMap[s.id] = s;
    }

    if (student_id && students.length === 1) {
      const student = students[0];
      const details = [];

      for (const a of feeAssignments) {
        const feeStructure = feeStructuresMap[a.feeStructureId];
        const feeHead = feeHeadsMap[feeStructure?.feeHeadId];
        const actualPaid = paidByAssignment[a.id] || 0;
        const actualDue = Math.max((a.finalAmount || 0) - actualPaid, 0);
        const status = actualDue <= 0 ? "PAID" : actualPaid > 0 ? "PARTIAL" : "PENDING";
        details.push({
          id: a.id,
          feeHeadName: feeHead?.feeName || null,
          originalAmount: a.originalAmount || 0,
          discountAmount: a.discountAmount || 0,
          finalAmount: a.finalAmount || 0,
          paidAmount: actualPaid,
          dueAmount: actualDue,
          status,
          dueDate: feeStructure?.dueDate || null,
        });
      }

      const transportFees = await TransportFee.findAll({ where: { student_id: student.id } });
      const transportFeeHeadIds = [...new Set(transportFees.map((tf) => tf.feehead_id).filter(Boolean))];
      const transportFeeHeads = transportFeeHeadIds.length
        ? await FeeHeadMaster.findAll({ where: { id: { [Op.in]: transportFeeHeadIds } } })
        : [];
      const transportFeeHeadMap = {};
      for (const fh of transportFeeHeads) {
        transportFeeHeadMap[fh.id] = fh;
      }

      for (const tf of transportFees) {
        const totalFee = tf.annual_fee || tf.monthly_fee || 0;
        const actualPaid = paidByAssignment[tf.id] || 0;
        const actualDue = Math.max(totalFee - actualPaid, 0);
        const status = actualDue <= 0 ? "PAID" : actualPaid > 0 ? "PARTIAL" : "PENDING";
        details.push({
          id: tf.id,
          fee_type: "transport",
          feeHeadName: transportFeeHeadMap[tf.feehead_id]?.feeName || tf.slab_name || "Transport Fee",
          originalAmount: totalFee,
          discountAmount: 0,
          finalAmount: totalFee,
          paidAmount: actualPaid,
          dueAmount: actualDue,
          status,
          dueDate: null,
        });
      }

      let totalOriginal = 0, totalDiscount = 0, totalFinal = 0, totalPaid = 0, totalDue = 0;
      for (const d of details) {
        totalOriginal += d.originalAmount;
        totalDiscount += d.discountAmount;
        totalFinal += d.finalAmount;
        totalPaid += d.paidAmount;
        totalDue += d.dueAmount;
      }

      const statuses = details.map((d) => d.status);
      const overallStatus = statuses.every((s) => s === "PAID") ? "PAID"
        : statuses.some((s) => s === "PARTIAL" || s === "PAID") ? "PARTIAL"
        : "PENDING";

      return res.status(200).json({
        status: true,
        data: {
          student: {
            id: student.id,
            name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
          },
          summary: { totalOriginal, totalDiscount, totalFinal, totalPaid, totalDue, overallStatus },
          details,
        },
      });
    }

    const sections = include_sections || {};
    const data = {};

    // A. monthly_collection_summary
    if (sections.monthly_collection_summary) {
      let total_collected = 0;
      for (const p of periodPayments) {
        total_collected += p.amount_received || 0;
      }
      let total_pending = 0;
      for (const a of feeAssignments) {
        const actualPaid = paidByAssignment[a.id] || 0;
        const actualDue = Math.max((a.finalAmount || 0) - actualPaid, 0);
        if (actualDue > 0) {
          total_pending += actualDue;
        }
      }
      data.monthly_collection_summary = {
        total_transactions: periodPayments.length,
        total_collected,
        total_pending,
        total_late_fees: 0,
      };
    }

    // B. student_overdue_list
    if (sections.student_overdue_list) {
      const now = new Date();
      const overdueList = [];
      for (const a of feeAssignments) {
        const actualPaid = paidByAssignment[a.id] || 0;
        const actualDue = Math.max((a.finalAmount || 0) - actualPaid, 0);
        if (!actualDue) continue;
        const student = studentsMap[a.studentId];
        if (!student) continue;
        const feeStructure = feeStructuresMap[a.feeStructureId];
        const dueDate = feeStructure?.dueDate || null;
        const daysOverdue = dueDate
          ? Math.max(0, Math.floor((now - new Date(dueDate)) / (1000 * 60 * 60 * 24)))
          : 0;
        overdueList.push({
          student_id: a.studentId,
          student_name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
          parent_contact: parentsMap[student.parentId]?.father_phone || parentsMap[student.parentId]?.mother_phone || null,
          class_name: student.classDetail?.class_name || null,
          section_name: student.sectionDetail?.sectionName || null,
          overdue_amount: actualDue,
          due_date: dueDate,
          days_overdue: daysOverdue,
        });
      }
      data.student_overdue_list = overdueList;
    }

    // C. fee_breakdown
    if (sections.fee_breakdown) {
      const breakdown = [];
      for (const a of feeAssignments) {
        const student = studentsMap[a.studentId];
        if (!student) continue;
        const feeStructure = feeStructuresMap[a.feeStructureId];
        const feeHead = feeHeadsMap[feeStructure?.feeHeadId];
        const actualPaid = paidByAssignment[a.id] || 0;
        const actualDue = Math.max((a.finalAmount || 0) - actualPaid, 0);
        breakdown.push({
          student_id: a.studentId,
          student_name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
          fee_head_name: feeHead?.feeName || null,
          total_fee: a.finalAmount || 0,
          paid_amount: actualPaid,
          balance_amount: actualDue,
          discount_amount: a.discountAmount || 0,
          late_fee: 0,
        });
      }
      data.fee_breakdown = breakdown;
    }

    // D. partial_payments
    if (sections.partial_payments) {
      const partialList = [];
      for (const a of feeAssignments) {
        const actualPaid = paidByAssignment[a.id] || 0;
        const actualDue = Math.max((a.finalAmount || 0) - actualPaid, 0);
        if (!(actualPaid > 0 && actualDue > 0)) continue;
        const student = studentsMap[a.studentId];
        if (!student) continue;
        const studentPayments = paymentsByStudent[a.studentId] || [];
        partialList.push({
          student_id: a.studentId,
          student_name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
          total_fee: a.finalAmount || 0,
          paid_amount: actualPaid,
          pending_amount: actualDue,
          payment_dates: studentPayments.map((p) => p.payment_date).filter(Boolean),
          payment_count: studentPayments.length,
        });
      }
      data.partial_payments = partialList;
    }

    // E. late_fee_report
    if (sections.late_fee_report) {
      data.late_fee_report = [];
    }

    const reportRecord = await Report.create({
      reportype: "monthly_fee_collection_report",
      from: startDate,
      to: endDate,
      class_id: class_id || null,
      section_id: section_id || null,
      academic_year_id,
      format: "json",
      emailreport: false,
      school_code: school_id,
    });

    return res.status(200).json({
      status: true,
      message: "Monthly Fee Collection Report generated successfully",
      report_id: reportRecord.id,
      report_period: { from: startDate, to: endDate },
      data,
    });
  } catch (err) {
    console.error("Generate Monthly Fee Collection Report Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

exports.getRecentlyGeneratedReports = async (req, res) => {
  try {
    const { Report } = req.tenantModels;
    const { school_code, reportype, limit: queryLimit, page } = req.query;
    const academic_year_id = req.query.academic_year_id || req.context.academicYearId;

    const where = {};
    if (school_code) where.school_code = school_code;
    if (reportype) where.reportype = reportype;
    if (academic_year_id) where.academic_year_id = academic_year_id;

    const pageSize = parseInt(queryLimit, 10) || 10;
    const pageNumber = parseInt(page, 10) || 1;
    const offset = (pageNumber - 1) * pageSize;

    const { rows: reports, count: total } = await Report.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit: pageSize,
      offset,
    });

    const data = reports.map((r) => ({
      report_id: r.id,
      report_type: r.reportype,
      report_period: {
        from: r.from,
        to: r.to,
      },
      format: r.format,
      email_report: r.emailreport,
      generated_on: r.createdAt,
    }));

    return res.status(200).json({
      status: true,
      message: "Recently generated reports fetched successfully",
      count: data.length,
      total,
      page: pageNumber,
      total_pages: Math.ceil(total / pageSize),
      data,
    });
  } catch (err) {
    console.error("Get Recently Generated Reports Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
      error: err.message,
    });
  }
};

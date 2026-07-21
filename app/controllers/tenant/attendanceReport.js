const { Op, Sequelize } = require("sequelize");
const XLSX = require("xlsx");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const { sendEmail } = require("../../utils/mailer");
const { createHeaderDrawer } = require("../../utils/pdfSchoolHeader");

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
    const { class_id, section_id, academic_year_id, report_range, from_date, to_date, format, emailreport, email } = req.body;

    if (!class_id) {
      return res.status(400).json({ status: false, message: "class_id is required" });
    }
    if (!section_id) {
      return res.status(400).json({ status: false, message: "section_id is required" });
    }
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

    const { Student, Attendance, Class, Section, Staff, Subject } = req.tenantModels;

    const classData = await Class.findByPk(class_id, { attributes: ["id", "class_name"], raw: true });
    const sectionData = await Section.findByPk(section_id, { attributes: ["id", "sectionName"], raw: true });

    if (!classData) {
      return res.status(404).json({ status: false, message: "Class not found" });
    }
    if (!sectionData) {
      return res.status(404).json({ status: false, message: "Section not found" });
    }

    const students = await Student.findAll({
      where: { school_id, class_id, sectionId: section_id, academicYearId: academic_year_id, status: "active" },
      attributes: ["id", "first_name", "last_name", "roll_number", "admission_number"],
      order: [["roll_number", "ASC"]],
      raw: true,
    });

    if (!students.length) {
      return res.status(200).json({
        status: true,
        message: "No active students found for this class and section",
        data: null,
      });
    }

    const studentIds = students.map((s) => s.id);

    const attendanceRecords = await Attendance.findAll({
      where: {
        class_id,
        section_id,
        academicYearId: academic_year_id,
        date: { [Op.between]: [startDate, endDate] },
      },
      attributes: ["studentId", "date", "status"],
      raw: true,
    });

    const uniqueDates = [...new Set(attendanceRecords.map((r) => r.date))].sort();
    const workingDays = uniqueDates.length;

    // Build per-student attendance map
    const studentAttMap = {};
    for (const sid of studentIds) {
      studentAttMap[sid] = { present: 0, absent: 0, leave: 0 };
    }

    const dateWiseMap = {};
    for (const date of uniqueDates) {
      dateWiseMap[date] = { present: 0, absent: 0 };
    }

    for (const rec of attendanceRecords) {
      if (studentAttMap[rec.studentId]) {
        const status = rec.status.toLowerCase();
        if (status === "present") {
          studentAttMap[rec.studentId].present++;
          if (dateWiseMap[rec.date]) dateWiseMap[rec.date].present++;
        } else if (status === "absent") {
          studentAttMap[rec.studentId].absent++;
          if (dateWiseMap[rec.date]) dateWiseMap[rec.date].absent++;
        } else if (status === "leave") {
          studentAttMap[rec.studentId].leave++;
        }
      }
    }

    // A. Class Wise Attendance Summary
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLeave = 0;
    for (const sid of studentIds) {
      totalPresent += studentAttMap[sid].present;
      totalAbsent += studentAttMap[sid].absent;
      totalLeave += studentAttMap[sid].leave;
    }

    const totalAttendanceRecords = totalPresent + totalAbsent + totalLeave;
    const attendancePercentage =
      totalAttendanceRecords > 0
        ? Number(((totalPresent / totalAttendanceRecords) * 100).toFixed(2))
        : 0;

    const classWiseSummary = {
      class_name: classData.class_name,
      section_name: sectionData.sectionName,
      total_students: students.length,
      working_days: workingDays,
      present: totalPresent,
      absent: totalAbsent,
      leave: totalLeave,
      attendance_percentage: attendancePercentage,
    };

    // B. Daily Attendance Grid
    const dailyAttendance = uniqueDates.map((date) => {
      const day = dateWiseMap[date];
      const total = day.present + day.absent;
      return {
        date,
        present: day.present,
        absent: day.absent,
        attendance_percentage: total > 0 ? Number(((day.present / total) * 100).toFixed(2)) : 0,
      };
    });

    // C. Student Attendance Details
    const studentAttendanceDetails = students.map((student) => {
      const att = studentAttMap[student.id] || { present: 0, absent: 0, leave: 0 };
      const total = att.present + att.absent + att.leave;
      return {
        student_id: student.id,
        student_name: `${student.first_name} ${student.last_name}`.trim(),
        roll_number: student.roll_number,
        total_present: att.present,
        total_absent: att.absent,
        total_leave: att.leave,
        attendance_percentage: total > 0 ? Number(((att.present / total) * 100).toFixed(2)) : 0,
      };
    });

    // D. Chronic Absentee List (below 75%)
    const chronicAbsentees = studentAttendanceDetails
      .filter((s) => s.attendance_percentage < 75)
      .map((s) => ({
        student_name: s.student_name,
        roll_number: s.roll_number,
        present_days: s.total_present,
        absent_days: s.total_absent,
        attendance_percentage: s.attendance_percentage,
      }))
      .sort((a, b) => a.attendance_percentage - b.attendance_percentage);

    // E. Teacher Wise Attendance Marking Status
    const subjectTeachers = await Subject.findAll({
      where: { class_id, sectionid: section_id },
      attributes: ["teacher_id"],
      raw: true,
    });

    const teacherIds = [...new Set(subjectTeachers.map((t) => t.teacher_id).filter(Boolean))];
    const teachers = await Staff.findAll({
      where: { id: teacherIds },
      attributes: ["id", "name"],
      raw: true,
    });

    const teacherAttendanceMap = {};
    for (const tid of teacherIds) {
      const marked = await Attendance.count({
        where: { teacher_id: tid, class_id, section_id, date: { [Op.between]: [startDate, endDate] } },
        distinct: true,
        col: "date",
      });
      teacherAttendanceMap[tid] = marked;
    }

    const teacherWiseStatus = teachers.map((teacher) => {
      const marked = teacherAttendanceMap[teacher.id] || 0;
      const pending = Math.max(0, workingDays - marked);
      return {
        teacher_id: teacher.id,
        teacher_name: teacher.name,
        total_classes_assigned: workingDays,
        attendance_marked: marked,
        attendance_pending: pending,
        marking_percentage: workingDays > 0 ? Number(((marked / workingDays) * 100).toFixed(2)) : 0,
      };
    });

    // Dashboard Statistics
    const chronicCount = chronicAbsentees.length;
    const teachersWithPending = teacherWiseStatus.filter((t) => t.attendance_pending > 0).length;
    const teachersMarked = teacherWiseStatus.length - teachersWithPending;

    const dashboardStats = {
      total_students: students.length,
      average_attendance: attendancePercentage,
      chronic_absentees: chronicCount,
      teachers_marked: teachersMarked,
      teachers_pending: teachersWithPending,
    };

    const reportData = {
      report_type: "Attendance Report",
      generated_at: new Date().toISOString(),
      filters: { class_id, section_id, academic_year_id, report_range, from_date: startDate, to_date: endDate },
      class_wise_summary: classWiseSummary,
      daily_attendance: dailyAttendance,
      student_attendance_details: studentAttendanceDetails,
      chronic_absentees: chronicAbsentees,
      teacher_wise_status: teacherWiseStatus,
      dashboard_stats: dashboardStats,
    };

    let downloadUrl = null;

    if (format === "excel") {
      downloadUrl = await generateExcelReport(reportData, classData, sectionData);
    } else if (format === "pdf") {
      downloadUrl = await generatePDFReport(reportData, classData, sectionData, school_id);
    }

    let emailSent = false;
    if (emailreport && email) {
      try {
        const subject = `Attendance Report - ${classData.class_name} ${sectionData.sectionName}`;
        const html = `
          <h2>Attendance Report</h2>
          <p><strong>Class:</strong> ${classData.class_name} - ${sectionData.sectionName}</p>
          <p><strong>Period:</strong> ${startDate} to ${endDate}</p>
          <p><strong>Total Students:</strong> ${students.length}</p>
          <p><strong>Attendance Percentage:</strong> ${attendancePercentage}%</p>
          <p><strong>Chronic Absentees:</strong> ${chronicCount}</p>
          ${downloadUrl ? `<p><a href="${downloadUrl}">Download Report</a></p>` : ""}
        `;
        await sendEmail({ to: email, subject, html });
        emailSent = true;
      } catch (err) {
        console.error("Email send error:", err.message);
      }
    }

    // Store report metadata
    const { Report } = req.tenantModels;
    let reportRecord = null;
    try {
      reportRecord = await Report.create({
        reportype: "Attendance Report",
        from: startDate,
        to: endDate,
        class_id,
        section_id,
        academic_year_id,
        format: format || "json",
        emailreport: emailreport || false,
        school_code: req.user.school_code || "",
        data: reportData,
      });
    } catch (err) {
      console.error("Report store error:", err.message, err.stack);
    }

    const reportId = reportRecord?.id || uuidv4();

    if (format === "excel" || format === "pdf") {
      return res.status(200).json({
        status: true,
        message: "Attendance Report Generated Successfully",
        report_id: reportId,
        report_type: "Attendance Report",
        generated_at: reportData.generated_at,
        download_url: downloadUrl,
        email_sent: emailSent,
        ...reportData,
      });
    }

    return res.status(200).json({
      status: true,
      message: "Attendance Report Generated Successfully",
      report_id: reportId,
      report_type: "Attendance Report",
      generated_at: reportData.generated_at,
      email_sent: emailSent,
      ...reportData,
    });
  } catch (err) {
    console.error("Generate Attendance Report Error:", err);
    return res.status(500).json({ status: false, message: "Internal Server Error" });
  }
};

async function generateExcelReport(reportData, classData, sectionData) {
  const reportsDir = path.join(__dirname, "../../uploads/reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const filename = `attendance_report_${classData.class_name}_${sectionData.sectionName}_${Date.now()}.xlsx`;
  const filepath = path.join(reportsDir, filename);

  const workbook = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summarySheet = XLSX.utils.json_to_sheet([reportData.class_wise_summary]);
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

  // Sheet 2: Daily Attendance
  const dailySheet = XLSX.utils.json_to_sheet(reportData.daily_attendance);
  XLSX.utils.book_append_sheet(workbook, dailySheet, "Daily Attendance");

  // Sheet 3: Student Attendance
  const studentSheet = XLSX.utils.json_to_sheet(reportData.student_attendance_details);
  XLSX.utils.book_append_sheet(workbook, studentSheet, "Student Attendance");

  // Sheet 4: Chronic Absentees
  const chronicSheet = XLSX.utils.json_to_sheet(reportData.chronic_absentees);
  XLSX.utils.book_append_sheet(workbook, chronicSheet, "Chronic Absentees");

  // Sheet 5: Teacher Status
  const teacherSheet = XLSX.utils.json_to_sheet(reportData.teacher_wise_status);
  XLSX.utils.book_append_sheet(workbook, teacherSheet, "Teacher Status");

  XLSX.writeFile(workbook, filepath);

  return `/uploads/reports/${filename}`;
}

async function generatePDFReport(reportData, classData, sectionData, schoolId) {
  const reportsDir = path.join(__dirname, "../../uploads/reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const filename = `attendance_report_${classData.class_name}_${sectionData.sectionName}_${Date.now()}.pdf`;
  const filepath = path.join(reportsDir, filename);

  const doc = new PDFDocument({ margin: 30, size: "A4", bufferPages: true });
  const stream = fs.createWriteStream(filepath);
  doc.pipe(stream);

  // School header
  const { drawHeader } = await createHeaderDrawer(schoolId);
  drawHeader(doc);
  doc.on("pageAdded", () => drawHeader(doc));

  // Report title below header
  doc.fontSize(14).font("Helvetica-Bold").text("Attendance Report", { align: "center" });
  doc.moveDown(0.3);
  doc.fontSize(10).font("Helvetica").text(`Class: ${classData.class_name} - ${sectionData.sectionName}`, { align: "center" });
  doc.text(`Period: ${reportData.filters.from_date} to ${reportData.filters.to_date}`, { align: "center" });
  doc.text(`Generated: ${new Date(reportData.generated_at).toLocaleString()}`, { align: "center" });
  doc.moveDown(0.8);

  // Dashboard Stats Cards
  const stats = reportData.dashboard_stats;
  doc.fontSize(10).font("Helvetica-Bold");
  doc.text(`Total Students: ${stats.total_students}    |    Avg Attendance: ${stats.average_attendance}%    |    Chronic Absentees: ${stats.chronic_absentees}    |    Teachers Marked: ${stats.teachers_marked}    |    Pending: ${stats.teachers_pending}`);
  doc.moveDown(1);

  // Class Wise Summary
  doc.fontSize(14).font("Helvetica-Bold").text("Class Wise Summary");
  doc.moveDown(0.3);
  const summary = reportData.class_wise_summary;
  doc.fontSize(10).font("Helvetica");
  doc.text(`Class: ${summary.class_name} ${summary.section_name}`);
  doc.text(`Total Students: ${summary.total_students}`);
  doc.text(`Working Days: ${summary.working_days}`);
  doc.text(`Present: ${summary.present}    Absent: ${summary.absent}    Leave: ${summary.leave}`);
  doc.text(`Attendance Percentage: ${summary.attendance_percentage}%`);
  doc.moveDown(1);

  // Daily Attendance Table
  doc.fontSize(14).font("Helvetica-Bold").text("Daily Attendance");
  doc.moveDown(0.3);
  drawTable(doc, ["Date", "Present", "Absent", "%"], reportData.daily_attendance.map((d) => [d.date, String(d.present), String(d.absent), `${d.attendance_percentage}%`]));
  doc.moveDown(1);

  // Chronic Absentees
  if (reportData.chronic_absentees.length > 0) {
    doc.fontSize(14).font("Helvetica-Bold").text("Chronic Absentees (Below 75%)");
    doc.moveDown(0.3);
    drawTable(doc, ["Student Name", "Roll No", "Present", "Absent", "%"], reportData.chronic_absentees.map((c) => [c.student_name, c.roll_number, String(c.present_days), String(c.absent_days), `${c.attendance_percentage}%`]));
    doc.moveDown(1);
  }

  // Teacher Status
  doc.fontSize(14).font("Helvetica-Bold").text("Teacher Wise Attendance Marking Status");
  doc.moveDown(0.3);
  drawTable(doc, ["Teacher Name", "Classes", "Marked", "Pending", "%"], reportData.teacher_wise_status.map((t) => [t.teacher_name, String(t.total_classes_assigned), String(t.attendance_marked), String(t.attendance_pending), `${t.marking_percentage}%`]));

  // Page footer
  const totalPages = doc.bufferedPageRange().count;
  for (let i = 0; i < totalPages; i++) {
    doc.switchToPage(i);
    const footerY = doc.page.height - 25;
    doc.fontSize(7).font("Helvetica-Oblique").fillColor("#999999");
    doc.text(`Page ${i + 1} of ${totalPages}  |  Generated by School ERP`, 30, footerY, { align: "center", width: doc.page.width - 60 });
  }
  doc.fillColor("#000000");

  doc.end();

  return new Promise((resolve) => {
    stream.on("finish", () => {
      resolve(`/uploads/reports/${filename}`);
    });
  });
}

function drawTable(doc, headers, rows) {
  const fontSize = 8;
  const cellPadding = 4;
  const colWidth = doc.page.width - 60;
  const colCount = headers.length;
  const colW = colWidth / colCount;

  doc.fontSize(fontSize).font("Helvetica-Bold");
  let y = doc.y;
  let x = 30;

  // Draw header
  doc.rect(x, y, colWidth, 16).fill("#2563EB");
  doc.fill("#FFFFFF");
  for (let i = 0; i < headers.length; i++) {
    doc.text(headers[i], x + cellPadding, y + cellPadding, { width: colW - cellPadding * 2, align: "left" });
    x += colW;
  }
  doc.fill("#000000");
  y += 16;

  // Draw rows
  doc.font("Helvetica");
  for (const row of rows) {
    x = 30;
    if (y > doc.page.height - 40) {
      doc.addPage();
      y = doc.y;
    }

    let maxH = 16;
    for (let i = 0; i < row.length; i++) {
      const textH = doc.heightOfString(row[i], { width: colW - cellPadding * 2 });
      maxH = Math.max(maxH, textH + cellPadding * 2);
    }

    doc.rect(x, y, colWidth, maxH).stroke("#CCCCCC");
    for (let i = 0; i < row.length; i++) {
      doc.text(row[i], x + cellPadding, y + cellPadding, { width: colW - cellPadding * 2, align: "left" });
      x += colW;
    }
    y += maxH;
  }

  doc.y = y + 10;
}

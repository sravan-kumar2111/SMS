const { Op } = require("sequelize");


exports.addResult = async (req, res) => {
  try {
    const {
      student_id,
      exam_type,
      examName,
      class_id,
      className,
      subject_id,
      subjectName,
      academic_year,
      marks,
      grade,
      remarks,
      absent,
      school_code,
    } = req.body;

    if (!student_id) {
      return res.status(400).json({ status: false, message: "student_id is required" });
    }
    if (!exam_type) {
      return res.status(400).json({ status: false, message: "exam_type is required" });
    }
    if (!academic_year) {
      return res.status(400).json({ status: false, message: "academic_year is required" });
    }
    if (marks === undefined || marks === null) {
      return res.status(400).json({ status: false, message: "marks is required" });
    }
    if (!school_code) {
      return res.status(400).json({ status: false, message: "school_code is required" });
    }

    const { Result } = req.tenantModels;

    const dupWhere = { student_id, exam_type, academic_year };
    if (class_id) dupWhere.class_id = class_id;
    else dupWhere.className = className || null;
    if (subject_id) dupWhere.subject_id = subject_id;
    else dupWhere.subjectName = subjectName || null;

    const existing = await Result.findOne({ where: dupWhere });

    if (existing) {
      return res.status(400).json({
        status: false,
        message: "Result already exists for this student, exam type, class, subject, and academic year",
      });
    }

    const newResult = await Result.create({
      student_id,
      exam_type,
      examName,
      class_id,
      className,
      subject_id,
      subjectName,
      academic_year,
      marks,
      grade,
      remarks,
      absent: absent || false,
      school_code,
    });

    return res.status(201).json({
      status: true,
      message: "Result added successfully",
      data: newResult,
    });
  } catch (err) {
    console.error("Add Result Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getResults = async (req, res) => {
  try {
    const { student_id, exam_type, class_id, subject_id, academic_year, school_code } = req.query;

    const { Result } = req.tenantModels;

    const where = {};
    if (student_id) where.student_id = student_id;
    if (exam_type) where.exam_type = exam_type;
    if (class_id) where.class_id = class_id;
    if (subject_id) where.subject_id = subject_id;
    if (academic_year) where.academic_year = academic_year;

    const results = await Result.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: results.length,
      data: results,
    });
  } catch (err) {
    console.error("Get Results Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudentResultsByExamType = async (req, res) => {
  try {
    const { student_id, exam_type, academic_year } = req.query;

    if (!student_id || !exam_type) {
      return res.status(400).json({
        status: false,
        message: "student_id and exam_type are required",
      });
    }

    const { Result } = req.tenantModels;

    const where = { student_id, exam_type };
    if (academic_year) where.academic_year = academic_year;

    const results = await Result.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: results.length,
      data: results,
    });
  } catch (err) {
    console.error("Get Student Results By ExamType Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getResultById = async (req, res) => {
  try {
    const { id } = req.params;

    const { Result } = req.tenantModels;

    const result = await Result.findByPk(id);

    if (!result) {
      return res.status(404).json({
        status: false,
        message: "Result not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: result,
    });
  } catch (err) {
    console.error("Get Result Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateResult = async (req, res) => {
  try {
    const { id } = req.params;

    const { Result } = req.tenantModels;

    const result = await Result.findByPk(id);

    if (!result) {
      return res.status(404).json({
        status: false,
        message: "Result not found",
      });
    }

    await result.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Result updated successfully",
      data: result,
    });
  } catch (err) {
    console.error("Update Result Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteResult = async (req, res) => {
  try {
    const { id } = req.params;

    const { Result } = req.tenantModels;

    const result = await Result.findByPk(id);

    if (!result) {
      return res.status(404).json({
        status: false,
        message: "Result not found",
      });
    }

    await result.destroy();

    return res.status(200).json({
      status: true,
      message: "Result deleted successfully",
    });
  } catch (err) {
    console.error("Delete Result Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPassRate = async (req, res) => {
  try {
    const { class_id, exam_type, academic_year, passing_marks } = req.query;
    const { Result } = req.tenantModels;

    if (!class_id || !exam_type) {
      return res.status(400).json({ status: false, message: "class_id and exam_type are required" });
    }

    const passMark = parseFloat(passing_marks) || 35;
    const where = { class_id, exam_type };
    if (academic_year) where.academic_year = academic_year;

    const results = await Result.findAll({ where });

    if (results.length === 0) {
      return res.json({ status: true, total_students: 0, passed_students: 0, failed_students: 0, pass_rate: 0, subject_breakdown: [] });
    }

    const studentSet = new Set();
    const subjectMap = {};
    const studentFailMap = {};

    results.forEach((r) => {
      studentSet.add(r.student_id);
      if (!subjectMap[r.subject_id]) {
        subjectMap[r.subject_id] = { subjectName: r.subjectName, total: 0, passed: 0 };
      }
      subjectMap[r.subject_id].total++;
      if (r.marks >= passMark && !r.absent) subjectMap[r.subject_id].passed++;
      if (r.marks < passMark && !r.absent) studentFailMap[r.student_id] = true;
    });

    const totalStudents = studentSet.size;
    const passedStudents = totalStudents - Object.keys(studentFailMap).length;

    const subjectBreakdown = Object.entries(subjectMap).map(([id, data]) => ({
      subject_id: id,
      subject_name: data.subjectName,
      passed: data.passed,
      total: data.total,
      pass_rate: data.total > 0 ? Math.round((data.passed / data.total) * 10000) / 100 : 0,
    }));

    return res.json({
      status: true,
      total_students: totalStudents,
      passed_students: passedStudents,
      failed_students: totalStudents - passedStudents,
      pass_rate: totalStudents > 0 ? Math.round((passedStudents / totalStudents) * 10000) / 100 : 0,
      subject_breakdown: subjectBreakdown,
    });
  } catch (error) {
    console.error("Pass rate error:", error);
    return res.status(500).json({ status: false, message: "Error calculating pass rate", error: error.message });
  }
};

exports.getClassAvg = async (req, res) => {
  try {
    const { class_id, exam_type, academic_year } = req.query;
    const { Result } = req.tenantModels;

    if (!class_id || !exam_type) {
      return res.status(400).json({ status: false, message: "class_id and exam_type are required" });
    }

    const where = { class_id, exam_type };
    if (academic_year) where.academic_year = academic_year;

    const results = await Result.findAll({ where });

    if (results.length === 0) {
      return res.json({ status: true, overall_average: 0, total_entries: 0, subject_breakdown: [] });
    }

    const totalMarks = results.reduce((sum, r) => sum + r.marks, 0);
    const overallAvg = totalMarks / results.length;

    const subjectMap = {};
    results.forEach((r) => {
      if (!subjectMap[r.subject_id]) {
        subjectMap[r.subject_id] = { subjectName: r.subjectName, totalMarks: 0, count: 0 };
      }
      subjectMap[r.subject_id].totalMarks += r.marks;
      subjectMap[r.subject_id].count++;
    });

    const subjectBreakdown = Object.entries(subjectMap).map(([id, data]) => ({
      subject_id: id,
      subject_name: data.subjectName,
      average: Math.round((data.totalMarks / data.count) * 100) / 100,
      entries: data.count,
    }));

    return res.json({
      status: true,
      overall_average: Math.round(overallAvg * 100) / 100,
      total_entries: results.length,
      subject_breakdown: subjectBreakdown,
    });
  } catch (error) {
    console.error("Class avg error:", error);
    return res.status(500).json({ status: false, message: "Error calculating class average", error: error.message });
  }
};

exports.getClassStudentResults = async (req, res) => {
  try {
    const { className, sectionName, subjectName, academicYear, exam_type } = req.query;

    if (!className || !sectionName || !subjectName || !academicYear || !exam_type) {
      return res.status(400).json({
        status: false,
        message: "className, sectionName, subjectName, academicYear, and exam_type are all required",
      });
    }

    const { Result, Student } = req.tenantModels;

    const students = await Student.findAll({
      where: { class: className, section: sectionName },
      attributes: ["id", "first_name", "last_name", "roll_number", "section", "class", "photo"],
    });

    if (students.length === 0) {
      return res.status(200).json({
        status: true,
        count: 0,
        data: [],
      });
    }

    const studentIds = students.map((s) => s.id);

    const results = await Result.findAll({
      where: {
        student_id: { [Op.in]: studentIds },
        subjectName,
        exam_type,
        academic_year: academicYear,
      },
    });

    const resultMap = {};
    results.forEach((r) => {
      resultMap[r.student_id] = r;
    });

    const data = students.map((s) => {
      const r = resultMap[s.id] || null;
      return {
        student_id: s.id,
        first_name: s.first_name,
        last_name: s.last_name,
        roll_number: s.roll_number,
        section: s.section,
        photo: s.photo,
        class: s.class,
        result_id: r ? r.id : null,
        exam_type: r ? r.exam_type : exam_type,
        examName: r ? r.examName : null,
        subjectName: r ? r.subjectName : subjectName,
        academic_year: r ? r.academic_year : academicYear,
        marks: r ? r.marks : null,
        grade: r ? r.grade : null,
        remarks: r ? r.remarks : null,
        absent: r ? r.absent : false,
      };
    });

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Class Student Results Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.addBulkResults = async (req, res) => {
  try {
    const { results, school_code } = req.body;

    if (!results || !Array.isArray(results) || results.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Results array is required",
      });
    }

    const { Result } = req.tenantModels;

    const created = [];
    const errors = [];

    for (const data of results) {
      try {
        const { student_id, exam_type, examName, class_id, className, subject_id, subjectName, academic_year, marks, grade, remarks, absent } = data;

        if (!student_id || !exam_type || !class_id || !subject_id || !academic_year || marks === undefined) {
          errors.push({ data, error: "Missing required fields" });
          continue;
        }

        const bulkDupWhere = { student_id, exam_type, academic_year };
        if (class_id) bulkDupWhere.class_id = class_id;
        else bulkDupWhere.className = className || null;
        if (subject_id) bulkDupWhere.subject_id = subject_id;
        else bulkDupWhere.subjectName = subjectName || null;

        const existing = await Result.findOne({ where: bulkDupWhere });

        if (existing) {
          errors.push({ data, error: "Result already exists" });
          continue;
        }

        const newResult = await Result.create({
          student_id,
          exam_type,
          examName,
          class_id,
          className,
          subject_id,
          subjectName,
          academic_year,
          marks,
          grade,
          remarks,
          absent: absent || false,
          school_code,
        });

        created.push(newResult);
      } catch (err) {
        errors.push({ data, error: err.message });
      }
    }

    return res.status(201).json({
      status: true,
      message: `Successfully added ${created.length} results`,
      data: created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Add Bulk Results Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

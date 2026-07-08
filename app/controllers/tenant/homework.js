const { Op } = require("sequelize");

exports.addHomework = async (req, res) => {
  try {
    const {
      class_id,
      section_id,
      subject_id,
      teacher_id,
      title,
      description,
      submission_date,
      is_published,
      academicYearId: bodyAcademicYearId,
    } = req.body;

    if (!teacher_id || !title || !description || !submission_date) {
      return res.status(400).json({ status: false, message: "All required fields must be provided" });
    }

    const { Homework } = req.tenantModels;

    const attachments = req.files && req.files.length > 0
      ? req.files.map(f => f.path)
      : [];

    const newHomework = await Homework.create({
      class_id,
      section_id,
      subject_id,
      teacher_id,
      title,
      description,
      submission_date,
      academicYearId: bodyAcademicYearId || req.context.academicYearId || null,
      attachments,
      is_published: is_published || false,
    });

    return res.status(201).json({
      status: true,
      message: "Homework added successfully",
      data: newHomework,
    });
  } catch (err) {
    console.error("Add Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// exports.getHomeworkByClass = async (req, res) => {
//   try {
//     let { class_id, section_id } = req.query;

//     class_id = class_id?.trim();
//     section_id = section_id?.trim();

//     if (!class_id) {
//       return res.status(400).json({
//         status: false,
//         message: "class_id is required",
//       });
//     }

//     const { Homework, Class, Section, Subject, Staff } = req.tenantModels;

//     const where = { class_id };
//     if (section_id) where.section_id = section_id;

//     const homeworks = await Homework.findAll({
//       where,
//       order: [["createdAt", "DESC"]],
//     });

//     if (!homeworks.length) {
//       return res.status(200).json({ status: true, count: 0, data: [] });
//     }

//     const classIds = [...new Set(homeworks.map((h) => h.class_id).filter(Boolean))];
//     const sectionIds = [...new Set(homeworks.map((h) => h.section_id).filter(Boolean))];
//     const subjectIds = [...new Set(homeworks.map((h) => h.subject_id).filter(Boolean))];
//     const teacherIds = [...new Set(homeworks.map((h) => h.teacher_id).filter(Boolean))];

//     const [classes, sections, subjects, teachers] = await Promise.all([
//       Class.findAll({ where: { id: classIds }, attributes: ["id", "class_name"], raw: true }),
//       Section.findAll({ where: { id: sectionIds }, attributes: ["id", "sectionName"], raw: true }),
//       Subject.findAll({ where: { id: subjectIds }, attributes: ["id", "subject_name"], raw: true }),
//       Staff.findAll({ where: { id: teacherIds }, attributes: ["id", "name"], raw: true }),
//     ]);

//     const classMap = Object.fromEntries(classes.map((c) => [c.id, c]));
//     const sectionMap = Object.fromEntries(sections.map((s) => [s.id, s]));
//     const subjectMap = Object.fromEntries(subjects.map((s) => [s.id, s]));
//     const teacherMap = Object.fromEntries(teachers.map((t) => [t.id, t]));

//     const data = homeworks.map((h) => ({
//       id: h.id,
//       title: h.title,
//       description: h.description,
//       submission_date: h.submission_date,
//       attachments: h.attachments,
//       is_published: h.is_published,
//       class: classMap[h.class_id]
//         ? { id: h.class_id, name: classMap[h.class_id].class_name }
//         : null,
//       section: sectionMap[h.section_id]
//         ? { id: h.section_id, name: sectionMap[h.section_id].sectionName }
//         : null,
//       subject: subjectMap[h.subject_id]
//         ? { id: h.subject_id, name: subjectMap[h.subject_id].subject_name }
//         : null,
//       teacher: teacherMap[h.teacher_id]
//         ? { id: h.teacher_id, name: teacherMap[h.teacher_id].name }
//         : null,
//       createdAt: h.createdAt,
//       updatedAt: h.updatedAt,
//     }));

//     return res.status(200).json({
//       status: true,
//       count: data.length,
//       data,
//     });
//   } catch (err) {
//     console.error("Get Homework By Class Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };


exports.getHomeworkByClass = async (req, res) => {
  try {
    let { class_id, section_id, subject_id, start_date, end_date } = req.query;

    class_id = class_id?.trim();
    section_id = section_id?.trim();
    subject_id = subject_id?.trim();
    start_date = start_date?.trim();
    end_date = end_date?.trim();

    if (!class_id) {
      return res.status(400).json({
        status: false,
        message: "class_id is required",
      });
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(class_id)) {
      return res.status(400).json({ status: false, message: "Invalid class_id format" });
    }
    if (section_id && !uuidRegex.test(section_id)) {
      return res.status(400).json({ status: false, message: "Invalid section_id format" });
    }
    if (subject_id && !uuidRegex.test(subject_id)) {
      return res.status(400).json({ status: false, message: "Invalid subject_id format" });
    }

    const { Homework, Class, Section, Subject, Staff } = req.tenantModels;

    const where = { class_id };

    if (section_id) where.section_id = section_id;
    if (subject_id) where.subject_id = subject_id;
    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;

    if (start_date && end_date) {
      where.submission_date = { [Op.between]: [start_date, end_date] };
    } else if (start_date) {
      where.submission_date = start_date;
    } else if (end_date) {
      where.submission_date = end_date;
    }

    const homeworks = await Homework.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    if (!homeworks.length) {
      return res.status(200).json({
        status: true,
        count: 0,
        data: [],
      });
    }

    const classIds = [...new Set(homeworks.map(h => h.class_id).filter(Boolean))];
    const sectionIds = [...new Set(homeworks.map(h => h.section_id).filter(Boolean))];
    const subjectIds = [...new Set(homeworks.map(h => h.subject_id).filter(Boolean))];
    const teacherIds = [...new Set(homeworks.map(h => h.teacher_id).filter(Boolean))];

    const [classes, sections, subjects, teachers] = await Promise.all([
      Class.findAll({
        where: { id: classIds },
        attributes: ["id", "class_name"],
        raw: true,
      }),
      Section.findAll({
        where: { id: sectionIds },
        attributes: ["id", "sectionName"],
        raw: true,
      }),
      Subject.findAll({
        where: { id: subjectIds },
        attributes: ["id", "subject_name"],
        raw: true,
      }),
      Staff.findAll({
        where: { id: teacherIds },
        attributes: ["id", "name"],
        raw: true,
      }),
    ]);

    const classMap = Object.fromEntries(classes.map(c => [c.id, c]));
    const sectionMap = Object.fromEntries(sections.map(s => [s.id, s]));
    const subjectMap = Object.fromEntries(subjects.map(s => [s.id, s]));
    const teacherMap = Object.fromEntries(teachers.map(t => [t.id, t]));

    const data = homeworks.map(h => ({
      id: h.id,
      title: h.title,
      description: h.description,
      submission_date: h.submission_date,
      attachments: h.attachments,
      is_published: h.is_published,
      class: classMap[h.class_id]
        ? { id: h.class_id, name: classMap[h.class_id].class_name }
        : null,
      section: sectionMap[h.section_id]
        ? { id: h.section_id, name: sectionMap[h.section_id].sectionName }
        : null,
      subject: subjectMap[h.subject_id]
        ? { id: h.subject_id, name: subjectMap[h.subject_id].subject_name }
        : null,
      teacher: teacherMap[h.teacher_id]
        ? { id: h.teacher_id, name: teacherMap[h.teacher_id].name }
        : null,
      createdAt: h.createdAt,
      updatedAt: h.updatedAt,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Homework By Class Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
exports.getHomeworks = async (req, res) => {
  try {
    const { class_id, subject_id, teacher_id, is_published } = req.query;

    const { Homework, Class, Subject, Staff, Section } = req.tenantModels;

    const where = {};

    if (class_id) where.class_id = class_id;
    if (subject_id) where.subject_id = subject_id;
    if (teacher_id) where.teacher_id = teacher_id;
    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;
    if (is_published !== undefined) {
      where.is_published = is_published === "true";
    }

    const homeworks = await Homework.findAll({
      where,
      include: [
        {
          model: Class,
          as: "class",
          attributes: ["id", "class_name"]
        },
        {
          model: Section,
          as: "section",
          attributes: ["id", "sectionName"]
        },
        {
          model: Subject,
          as: "subject",
          attributes: ["id", "subject_name"]
        },
        {
          model: Staff,
          as: "teacher",
          attributes: ["id", "name"]
        }
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: homeworks.length,
      data: homeworks,
    });
  } catch (err) {
    console.error("Get Homeworks Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
exports.getHomeworkById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Homework ID is required",
      });
    }

    const { Homework } = req.tenantModels;

    const homework = await Homework.findByPk(id);

    if (!homework) {
      return res.status(404).json({
        status: false,
        message: "Homework not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: homework,
    });
  } catch (err) {
    console.error("Get Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateHomework = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Homework ID is required",
      });
    }

    const { Homework } = req.tenantModels;

    const homework = await Homework.findByPk(id);

    if (!homework) {
      return res.status(404).json({
        status: false,
        message: "Homework not found",
      });
    }

    await homework.update(req.body);

    return res.status(200).json({
      status: true,
      message: "Homework updated successfully",
      data: homework,
    });
  } catch (err) {
    console.error("Update Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deleteHomework = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Homework ID is required",
      });
    }

    const { Homework } = req.tenantModels;

    const homework = await Homework.findByPk(id);

    if (!homework) {
      return res.status(404).json({
        status: false,
        message: "Homework not found",
      });
    }

    await homework.destroy();

    return res.status(200).json({
      status: true,
      message: "Homework deleted successfully",
    });
  } catch (err) {
    console.error("Delete Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.publishHomework = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        status: false,
        message: "Homework ID is required",
      });
    }

    const { Homework } = req.tenantModels;

    const homework = await Homework.findByPk(id);

    if (!homework) {
      return res.status(404).json({
        status: false,
        message: "Homework not found",
      });
    }

    await homework.update({ is_published: true });

    return res.status(200).json({
      status: true,
      message: "Homework published successfully",
      data: homework,
    });
  } catch (err) {
    console.error("Publish Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};



exports.getPendingHomeworkByTeacher = async (req, res) => {
  try {
    const { teacher_id } = req.query;

    if (!teacher_id) {
      return res.status(400).json({
        status: false,
        message: "teacher_id is required",
      });
    }

    const {
      Homework,
      HomeworkSubmission,
      Class,
      Section,
      Subject,
    } = req.tenantModels;

    // Get all homework assigned by teacher
    const homeworks = await Homework.findAll({
      where: { teacher_id },
      order: [["createdAt", "DESC"]],
    });

    if (!homeworks.length) {
      return res.status(200).json({
        status: true,
        count: 0,
        data: [],
      });
    }

    const homeworkIds = homeworks.map(h => h.id);

    // Find submitted homework ids
    const submissions = await HomeworkSubmission.findAll({
      where: {
        homework_id: {
          [Op.in]: homeworkIds,
        },
      },
      attributes: ["homework_id"],
      raw: true,
    });

    const submittedHomeworkIds = [
      ...new Set(submissions.map(s => s.homework_id)),
    ];

    // Pending homework = not submitted
    const pendingHomeworks = homeworks.filter(
      h => !submittedHomeworkIds.includes(h.id)
    );

    const classIds = [...new Set(pendingHomeworks.map(h => h.class_id).filter(Boolean))];
    const sectionIds = [...new Set(pendingHomeworks.map(h => h.section_id).filter(Boolean))];
    const subjectIds = [...new Set(pendingHomeworks.map(h => h.subject_id).filter(Boolean))];

    const [classes, sections, subjects] = await Promise.all([
      Class.findAll({
        where: { id: classIds },
        attributes: ["id", "class_name"],
        raw: true,
      }),
      Section.findAll({
        where: { id: sectionIds },
        attributes: ["id", "sectionName"],
        raw: true,
      }),
      Subject.findAll({
        where: { id: subjectIds },
        attributes: ["id", "subject_name"],
        raw: true,
      }),
    ]);

    const classMap = Object.fromEntries(classes.map(c => [c.id, c]));
    const sectionMap = Object.fromEntries(sections.map(s => [s.id, s]));
    const subjectMap = Object.fromEntries(subjects.map(s => [s.id, s]));

    const data = pendingHomeworks.map(h => ({
      id: h.id,
      title: h.title,
      description: h.description,
      submission_date: h.submission_date,
      is_published: h.is_published,
      class: classMap[h.class_id]
        ? {
            id: h.class_id,
            name: classMap[h.class_id].class_name,
          }
        : null,
      section: sectionMap[h.section_id]
        ? {
            id: h.section_id,
            name: sectionMap[h.section_id].sectionName,
          }
        : null,
      subject: subjectMap[h.subject_id]
        ? {
            id: h.subject_id,
            name: subjectMap[h.subject_id].subject_name,
          }
        : null,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });

  } catch (err) {
    console.error("Get Pending Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getThisWeekHomework = async (req, res) => {
  try {
    const { class_id, section_id, subject_id } = req.query;

    if (!class_id) {
      return res.status(400).json({
        status: false,
        message: "class_id is required",
      });
    }

    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const startStr = startOfWeek.toISOString().split("T")[0];
    const endStr = endOfWeek.toISOString().split("T")[0];

    const { Homework, Class, Section, Subject, Staff } = req.tenantModels;

    const where = {
      class_id: class_id.trim(),
      submission_date: { [Op.between]: [startStr, endStr] },
    };

    if (req.context.academicYearId) where.academicYearId = req.context.academicYearId;

    if (section_id) where.section_id = section_id.trim();
    if (subject_id) where.subject_id = subject_id.trim();

    const homeworks = await Homework.findAll({
      where,
      order: [["submission_date", "ASC"]],
    });

    if (!homeworks.length) {
      return res.status(200).json({
        status: true,
        message: "No homework found for this week",
        count: 0,
        data: [],
      });
    }

    const classIds = [...new Set(homeworks.map(h => h.class_id).filter(Boolean))];
    const sectionIds = [...new Set(homeworks.map(h => h.section_id).filter(Boolean))];
    const subjectIds = [...new Set(homeworks.map(h => h.subject_id).filter(Boolean))];
    const teacherIds = [...new Set(homeworks.map(h => h.teacher_id).filter(Boolean))];

    const [classes, sections, subjects, teachers] = await Promise.all([
      Class.findAll({ where: { id: classIds }, attributes: ["id", "class_name"], raw: true }),
      Section.findAll({ where: { id: sectionIds }, attributes: ["id", "sectionName"], raw: true }),
      Subject.findAll({ where: { id: subjectIds }, attributes: ["id", "subject_name"], raw: true }),
      Staff.findAll({ where: { id: teacherIds }, attributes: ["id", "name"], raw: true }),
    ]);

    const classMap = Object.fromEntries(classes.map(c => [c.id, c]));
    const sectionMap = Object.fromEntries(sections.map(s => [s.id, s]));
    const subjectMap = Object.fromEntries(subjects.map(s => [s.id, s]));
    const teacherMap = Object.fromEntries(teachers.map(t => [t.id, t]));

    const data = homeworks.map(h => ({
      id: h.id,
      title: h.title,
      description: h.description,
      submission_date: h.submission_date,
      attachments: h.attachments,
      is_published: h.is_published,
      class: classMap[h.class_id]
        ? { id: h.class_id, name: classMap[h.class_id].class_name }
        : null,
      section: sectionMap[h.section_id]
        ? { id: h.section_id, name: sectionMap[h.section_id].sectionName }
        : null,
      subject: subjectMap[h.subject_id]
        ? { id: h.subject_id, name: subjectMap[h.subject_id].subject_name }
        : null,
      teacher: teacherMap[h.teacher_id]
        ? { id: h.teacher_id, name: teacherMap[h.teacher_id].name }
        : null,
      createdAt: h.createdAt,
      updatedAt: h.updatedAt,
    }));

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get This Week Homework Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
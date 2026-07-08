const { Op } = require("sequelize");
const fs = require("fs");
const path = require("path");
const { getFileStream, extractKeyFromUrl } = require("../../../services/s3Service");

async function attachRelated(materials, models) {
  const { Class, Section, Subject, Staff } = models;
  const classIds = [...new Set(materials.map((m) => m.class_id).filter(Boolean))];
  const sectionIds = [...new Set(materials.map((m) => m.section_id).filter(Boolean))];
  const subjectIds = [...new Set(materials.map((m) => m.subject_id).filter(Boolean))];
  const teacherIds = [...new Set(materials.map((m) => m.teacher_id).filter(Boolean))];

  const [classes, sections, subjects, teachers] = await Promise.all([
    classIds.length ? Class.findAll({ where: { id: classIds }, attributes: ["id", "class_name"], raw: true }) : [],
    sectionIds.length ? Section.findAll({ where: { id: sectionIds }, attributes: ["id", "sectionName"], raw: true }) : [],
    subjectIds.length ? Subject.findAll({ where: { id: subjectIds }, attributes: ["id", "subject_name"], raw: true }) : [],
    teacherIds.length ? Staff.findAll({ where: { id: teacherIds }, attributes: ["id", "name"], raw: true }) : [],
  ]);

  const classMap = Object.fromEntries(classes.map((c) => [c.id, c]));
  const sectionMap = Object.fromEntries(sections.map((s) => [s.id, s]));
  const subjectMap = Object.fromEntries(subjects.map((s) => [s.id, s]));
  const teacherMap = Object.fromEntries(teachers.map((t) => [t.id, t]));

  return materials.map((m) => {
    const plain = m.get ? m.get({ plain: true }) : m;
    const cls = classMap[plain.class_id];
    const sec = sectionMap[plain.section_id];
    const sub = subjectMap[plain.subject_id];
    const tea = teacherMap[plain.teacher_id];
    return {
      id: plain.id,
      class: cls ? { id: cls.id, name: cls.class_name } : null,
      section: sec ? { id: sec.id, name: sec.sectionName } : null,
      subject: sub ? { id: sub.id, name: sub.subject_name } : null,
      teacher: tea ? { id: tea.id, name: tea.name } : null,
      title: plain.title,
      description: plain.description,
      upload_date: plain.upload_date,
      upload_type: plain.upload_type,
      pdf: plain.pdf,
      createdAt: plain.createdAt,
    };
  });
}


exports.addStudyMaterial = async (req, res) => {
  try {
    const {
      class_id,
      section_id,
      subject_id,
      teacher_id,
      title,
      description,
      upload_date,
      upload_type,
    } = req.body;

    const pdf = req.files && req.files.length > 0 ? req.files[0].path : null;

    const { StudyMaterial } = req.tenantModels;

    const newMaterial = await StudyMaterial.create({
      class_id,
      section_id,
      subject_id,
      teacher_id,
      title,
      description,
      upload_date,
      upload_type,
      pdf,
    });

    return res.status(201).json({
      status: true,
      message: "Study material added successfully",
      data: newMaterial,
    });
  } catch (err) {
    console.error("Add Study Material Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudyMaterials = async (req, res) => {
  try {
    let { class_id, section_id, subject_id } = req.query;

    const { StudyMaterial } = req.tenantModels;

    const where = {};
    if (class_id) { class_id = class_id.trim(); if (class_id) where.class_id = class_id; }
    if (section_id) { section_id = section_id.trim(); if (section_id) where.section_id = section_id; }
    if (subject_id) { subject_id = subject_id.trim(); if (subject_id) where.subject_id = subject_id; }

    const materials = await StudyMaterial.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const data = await attachRelated(materials, req.tenantModels);

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Study Materials Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudyMaterialsByFilter = async (req, res) => {
  try {
    let { class_id, section_id, teacher_id } = req.query;

    const { StudyMaterial } = req.tenantModels;

    const where = {};
    if (class_id) { class_id = class_id.trim(); if (class_id) where.class_id = class_id; }
    if (section_id) { section_id = section_id.trim(); if (section_id) where.section_id = section_id; }
    if (teacher_id) { teacher_id = teacher_id.trim(); if (teacher_id) where.teacher_id = teacher_id; }

    const materials = await StudyMaterial.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const data = await attachRelated(materials, req.tenantModels);

    return res.status(200).json({
      status: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Get Study Materials By Filter Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getStudyMaterialById = async (req, res) => {
  try {
    const id = req.params.id.trim();

    const { StudyMaterial } = req.tenantModels;

    const material = await StudyMaterial.findByPk(id);

    if (!material) {
      return res.status(404).json({
        status: false,
        message: "Study material not found",
      });
    }

    const data = (await attachRelated([material], req.tenantModels))[0];

    return res.status(200).json({
      status: true,
      data,
    });
  } catch (err) {
    console.error("Get Study Material Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updateStudyMaterial = async (req, res) => {
  try {
    const id = req.params.id.trim();

    const { StudyMaterial } = req.tenantModels;

    const material = await StudyMaterial.findByPk(id);

    if (!material) {
      return res.status(404).json({
        status: false,
        message: "Study material not found",
      });
    }

    const updateData = { ...req.body };
    if (req.files && req.files.length > 0) {
      updateData.pdf = req.files[0].path;
    }

    await material.update(updateData);

    return res.status(200).json({
      status: true,
      message: "Study material updated successfully",
      data: material,
    });
  } catch (err) {
    console.error("Update Study Material Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// exports.downloadStudyMaterial = async (req, res) => {
//   try {
//     const id = req.params.id.trim();

//     const { StudyMaterial } = req.tenantModels;

//     const material = await StudyMaterial.findByPk(id);

//     if (!material) {
//       return res.status(404).json({
//         status: false,
//         message: "Study material not found",
//       });
//     }

//     if (!material.pdf) {
//       return res.status(404).json({
//         status: false,
//         message: "No file attached to this study material",
//       });
//     }

//     if (!fs.existsSync(material.pdf)) {
//       return res.status(404).json({
//         status: false,
//         message: "File not found on server",
//       });
//     }

//     const filename = material.title
//       ? material.title.replace(/[^a-zA-Z0-9_-]/g, "_") + path.extname(material.pdf)
//       : path.basename(material.pdf);

//     res.download(material.pdf, filename, (err) => {
//       if (err && !res.headersSent) {
//         return res.status(500).json({ status: false, message: "File download failed" });
//       }
//     });
//   } catch (err) {
//     console.error("Download Study Material Error:", err);
//     return res.status(500).json({
//       status: false,
//       message: "Internal Server Error",
//     });
//   }
// };
exports.downloadStudyMaterial = async (req, res) => {
  try {
    const id = req.params.id?.trim();

    const { StudyMaterial } = req.tenantModels;

    const material = await StudyMaterial.findByPk(id);

    if (!material) {
      return res.status(404).json({
        status: false,
        message: "Study material not found",
      });
    }

    if (!material.pdf) {
      return res.status(404).json({
        status: false,
        message: "No file attached to this study material",
      });
    }

    const key = extractKeyFromUrl(material.pdf);
    if (!key) {
      return res.status(404).json({
        status: false,
        message: "File not found on server",
      });
    }

    const s3Object = await getFileStream(key);
    const filename = material.title
      ? material.title.replace(/[^a-zA-Z0-9_-]/g, "_") + path.extname(key)
      : path.basename(key);

    res.setHeader("Content-Type", s3Object.ContentType);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    s3Object.Body.pipe(res).on("error", (err) => {
      console.error("Download Error:", err);
      if (!res.headersSent) {
        return res.status(500).json({
          status: false,
          message: "Error downloading file",
        });
      }
    });
  } catch (err) {
    console.error("Download Study Material Error:", err);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
exports.deleteStudyMaterial = async (req, res) => {
  try {
    const id = req.params.id.trim();

    const { StudyMaterial } = req.tenantModels;

    const material = await StudyMaterial.findByPk(id);

    if (!material) {
      return res.status(404).json({
        status: false,
        message: "Study material not found",
      });
    }

    await material.destroy();

    return res.status(200).json({
      status: true,
      message: "Study material deleted successfully",
    });
  } catch (err) {
    console.error("Delete Study Material Error:", err);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};


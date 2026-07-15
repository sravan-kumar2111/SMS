const { Op } = require("sequelize");
const crypto = require("crypto");

const EXCLUDED_STUDENT_STATUSES = ["dropped", "graduated", "inactive", "transferred", "left"];

async function carryForward(tenantModels, sourceId, destId, modules, classProgressionMap, userId) {
  const {
    CarryForwardLog, AcademicYear, Department, Staff, Class, Section, Subject, Student,
  } = tenantModels;

  const sourceAY = await AcademicYear.findByPk(sourceId);
  if (!sourceAY) throw new Error("Source academic year not found");

  const destAY = await AcademicYear.findByPk(destId);
  if (!destAY) throw new Error("Destination academic year not found");

  const existingLog = await CarryForwardLog.findOne({
    where: { sourceAcademicYearId: sourceId, destinationAcademicYearId: destId },
  });
  if (existingLog) {
    throw new Error("Carry forward already performed from this source to this destination");
  }

  const sequelize = AcademicYear.sequelize;

  const summary = {
    departments: { copied: 0 },
    classes: { copied: 0 },
    sections: { copied: 0, skipped: 0 },
    staff: { copied: 0 },
    subjects: { copied: 0 },
    students: { promoted: 0, skipped: 0 },
  };

  return await sequelize.transaction(async (t) => {
    const deptMap = {};
    const staffMap = {};
    const classMap = {};
    const sectionMap = {};

    if (modules.departments) {
      const depts = await Department.findAll({ where: { academicYearId: sourceId }, transaction: t });
      for (const d of depts) {
        const data = d.toJSON();
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;
        data.academicYearId = destId;
        const created = await Department.create(data, { transaction: t });
        deptMap[d.id] = created.id;
        summary.departments.copied++;
      }
    }

    if (modules.classes) {
      const classes = await Class.findAll({ where: { academicYearId: sourceId }, transaction: t });
      for (const c of classes) {
        const data = c.toJSON();
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;
        data.total_strength = 0;
        data.academicYearId = destId;
        const created = await Class.create(data, { transaction: t });
        classMap[c.id] = created.id;
        summary.classes.copied++;
      }
    }

    if (modules.sections) {
      const sections = await Section.findAll({ where: { academicYearId: sourceId }, transaction: t });
      for (const s of sections) {
        const data = s.toJSON();
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;
        data.academicYearId = destId;
        if (classMap[data.classId]) {
          data.classId = classMap[data.classId];
        }
        if (data.classTeacherId && staffMap[data.classTeacherId]) {
          data.classTeacherId = staffMap[data.classTeacherId];
        }
        const existing = await Section.findOne({
          where: { sectionName: data.sectionName, classId: data.classId, academicYearId: destId },
          transaction: t,
        });
        if (existing) {
          sectionMap[s.id] = existing.id;
          summary.sections.skipped++;
          continue;
        }
        const created = await Section.create(data, { transaction: t });
        sectionMap[s.id] = created.id;
        summary.sections.copied++;
      }
    }

    if (modules.staff) {
      const staffs = await Staff.findAll({ where: { academicYearId: sourceId }, transaction: t });
      for (const s of staffs) {
        const data = s.toJSON();
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;
        delete data.last_login;
        delete data.otp;
        delete data.otp_expiry;
        delete data.is_logged_in;
        delete data.is_verified;
        data.academicYearId = destId;
        if (data.department_id && deptMap[data.department_id]) {
          data.department_id = deptMap[data.department_id];
        }
        data.status = "active";
        const created = await Staff.create(data, { transaction: t });
        staffMap[s.id] = created.id;
        summary.staff.copied++;
      }
    }

    if (modules.subjects) {
      const subjects = await Subject.findAll({ where: { academicYearId: sourceId }, transaction: t });
      for (const s of subjects) {
        const data = s.toJSON();
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;
        data.academicYearId = destId;
        if (classMap[data.class_id]) {
          data.class_id = classMap[data.class_id];
        }
        if (data.sectionid && sectionMap[data.sectionid]) {
          data.sectionid = sectionMap[data.sectionid];
        }
        if (data.teacher_id && staffMap[data.teacher_id]) {
          data.teacher_id = staffMap[data.teacher_id];
        }
        await Subject.create(data, { transaction: t });
        summary.subjects.copied++;
      }
    }

    if (modules.students) {
      const students = await Student.findAll({
        where: { academicYearId: sourceId, status: { [Op.notIn]: EXCLUDED_STUDENT_STATUSES } },
        transaction: t,
      });
      for (const s of students) {
        const data = s.toJSON();
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;
        data.academicYearId = destId;
        if (classProgressionMap && classProgressionMap[data.class_id]) {
          data.class_id = classProgressionMap[data.class_id];
        } else if (classMap[data.class_id]) {
          data.class_id = classMap[data.class_id];
        }
        if (data.sectionId && sectionMap[data.sectionId]) {
          data.sectionId = sectionMap[data.sectionId];
        }
        delete data.admission_number;
        data.status = "active";
        try {
          await Student.create(data, { transaction: t });
        } catch (err) {
          if (err.name === "SequelizeUniqueConstraintError") {
            data.roll_number = `${data.roll_number}-${crypto.randomUUID().slice(0, 4)}`;
            await Student.create(data, { transaction: t });
          } else {
            throw err;
          }
        }
        summary.students.promoted++;
      }
      const skippedCount = await Student.count({
        where: { academicYearId: sourceId, status: { [Op.in]: EXCLUDED_STUDENT_STATUSES } },
        transaction: t,
      });
      summary.students.skipped = skippedCount;
    }

    await CarryForwardLog.create({
      sourceAcademicYearId: sourceId,
      destinationAcademicYearId: destId,
      modulesCarried: modules,
      summary,
      status: "success",
      carriedBy: userId || null,
    }, { transaction: t });

    return summary;
  });
}

module.exports = { carryForward };

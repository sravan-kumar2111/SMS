// const { Op } = require("sequelize");

// const CLASS_PROGRESSION = {
//   "Nursery": "LKG",
//   "LKG": "UKG",
//   "UKG": "Class 1",
//   "Class 1": "Class 2",
//   "Class 2": "Class 3",
//   "Class 3": "Class 4",
//   "Class 4": "Class 5",
//   "Class 5": "Class 6",
//   "Class 6": "Class 7",
//   "Class 7": "Class 8",
//   "Class 8": "Class 9",
//   "Class 9": "Class 10",
//   "Class 10": "Class 11",
//   "Class 11": "Class 12",
// };

// const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// exports.carryForward = async (req, res) => {
//   const { fromAcademicYearId, toAcademicYearId, classProgression } = req.body;
//   const { organization_id } = req.context;
//   const userId = req.user?.id;

//   if (!fromAcademicYearId || !uuidRegex.test(fromAcademicYearId)) {
//     return res.status(400).json({ status: false, message: "Valid fromAcademicYearId is required" });
//   }
//   if (!toAcademicYearId || !uuidRegex.test(toAcademicYearId)) {
//     return res.status(400).json({ status: false, message: "Valid toAcademicYearId is required" });
//   }
//   if (!userId) {
//     return res.status(401).json({ status: false, message: "Unauthorized" });
//   }

//   const models = req.tenantModels;
//   const sequelize = req.tenantConnection;
//   const t = await sequelize.transaction();

//   try {
//     const fromAY = await models.AcademicYear.findByPk(fromAcademicYearId, { transaction: t });
//     if (!fromAY) {
//       await t.rollback();
//       return res.status(404).json({ status: false, message: "Source academic year not found" });
//     }

//     const toAY = await models.AcademicYear.findByPk(toAcademicYearId, { transaction: t });
//     if (!toAY) {
//       await t.rollback();
//       return res.status(404).json({ status: false, message: "Destination academic year not found" });
//     }

//     if (fromAcademicYearId === toAcademicYearId) {
//       await t.rollback();
//       return res.status(400).json({ status: false, message: "Source and destination academic years must be different" });
//     }

//     const log = await models.CarryForwardLog.create({
//       organization_id,
//       fromAcademicYearId,
//       toAcademicYearId,
//       startedBy: userId,
//       startedAt: new Date(),
//       status: "in_progress",
//     }, { transaction: t });

//     const progression = { ...CLASS_PROGRESSION, ...(classProgression || {}) };

//     const summary = {
//       departmentsCopied: 0,
//       classesCreated: 0,
//       sectionsCreated: 0,
//       subjectsCopied: 0,
//       housesCopied: 0,
//       staffUpdated: 0,
//       studentsPromoted: 0,
//       studentsGraduated: 0,
//       feeHeadsFound: 0,
//       feeStructuresCopied: 0,
//       studentFeeAssignmentsCreated: 0,
//       parentsReused: 0,
//     };

//     // 1. Departments — copy (findOrCreate by departmentName + toAcademicYearId)
//     const srcDepartments = await models.Department.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       transaction: t,
//     });
//     const deptIdMap = new Map();
//     for (const dept of srcDepartments) {
//       const [newDept] = await models.Department.findOrCreate({
//         where: {
//           departmentName: dept.departmentName,
//           academicYearId: toAcademicYearId,
//         },
//         defaults: {
//           departmentName: dept.departmentName,
//           academicYearId: toAcademicYearId,
//         },
//         transaction: t,
//       });
//       deptIdMap.set(dept.id, newDept.id);
//       summary.departmentsCopied++;
//     }

//     // 2. Classes — copy (findOrCreate by class_name + toAcademicYearId)
//     const srcClasses = await models.Class.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       transaction: t,
//     });
//     const classIdMap = new Map();
//     for (const cls of srcClasses) {
//       const [newClass] = await models.Class.findOrCreate({
//         where: {
//           class_name: cls.class_name,
//           academicYearId: toAcademicYearId,
//         },
//         defaults: {
//           class_name: cls.class_name,
//           academicYearId: toAcademicYearId,
//           total_strength: 0,
//         },
//         transaction: t,
//       });
//       classIdMap.set(cls.id, newClass.id);
//       summary.classesCreated++;
//     }

//     // 3. Sections — copy (findOrCreate by sectionName + destClassId + toAcademicYearId)
//     const srcSections = await models.Section.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       transaction: t,
//     });
//     const sectionIdMap = new Map();
//     for (const sec of srcSections) {
//       const destClassId = classIdMap.get(sec.classId);
//       if (!destClassId) continue;
//       const [newSec] = await models.Section.findOrCreate({
//         where: {
//           sectionName: sec.sectionName,
//           classId: destClassId,
//           academicYearId: toAcademicYearId,
//         },
//         defaults: {
//           sectionName: sec.sectionName,
//           classId: destClassId,
//           classTeacherId: sec.classTeacherId,
//           academicYearId: toAcademicYearId,
//           totalStrength: 0,
//         },
//         transaction: t,
//       });
//       sectionIdMap.set(sec.id, newSec.id);
//       summary.sectionsCreated++;
//     }

//     // 4. Subjects — copy (findOrCreate with dest class_id, sectionid, academicYearId)
//     const srcSubjects = await models.Subject.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       transaction: t,
//     });
//     for (const subj of srcSubjects) {
//       const destClassId = classIdMap.get(subj.class_id);
//       if (!destClassId) continue;
//       const destSectionId = subj.sectionid ? sectionIdMap.get(subj.sectionid) : null;
//       await models.Subject.findOrCreate({
//         where: {
//           subject_name: subj.subject_name,
//           class_id: destClassId,
//           academicYearId: toAcademicYearId,
//         },
//         defaults: {
//           subject_name: subj.subject_name,
//           class_id: destClassId,
//           sectionid: destSectionId || null,
//           teacher_id: subj.teacher_id,
//           academicYearId: toAcademicYearId,
//         },
//         transaction: t,
//       });
//       summary.subjectsCopied++;
//     }

//     // 5. Houses — copy (findOrCreate by houseName + toAcademicYearId)
//     const srcHouses = await models.House.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       transaction: t,
//     });
//     for (const house of srcHouses) {
//       await models.House.findOrCreate({
//         where: {
//           houseName: house.houseName,
//           academicYearId: toAcademicYearId,
//         },
//         defaults: {
//           houseName: house.houseName,
//           color: house.color,
//           academicYearId: toAcademicYearId,
//         },
//         transaction: t,
//       });
//       summary.housesCopied++;
//     }

//     // 6. Fee Head Masters — shared, ensure they exist in dest (use findAll + findOrCreate across all)
//     const srcFeeHeads = await models.FeeHeadMaster.findAll({ transaction: t });
//     for (const fh of srcFeeHeads) {
//       await models.FeeHeadMaster.findOrCreate({
//         where: { feeName: fh.feeName },
//         defaults: {
//           feeName: fh.feeName,
//           displayOrder: fh.displayOrder,
//           description: fh.description,
//           status: fh.status,
//         },
//         transaction: t,
//       });
//       summary.feeHeadsFound++;
//     }

//     // 7. Fee Structures — copy with new academicYearId and mapped class/section IDs
//     const srcFeeStructures = await models.FeeStructure.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       transaction: t,
//     });
//     for (const fs of srcFeeStructures) {
//       const destClassId = classIdMap.get(fs.classId);
//       const destSectionId = sectionIdMap.get(fs.sectionId);
//       await models.FeeStructure.create({
//         feeHeadId: fs.feeHeadId,
//         academicYearId: toAcademicYearId,
//         classId: destClassId || fs.classId,
//         sectionId: destSectionId || fs.sectionId,
//         amount: fs.amount,
//         dueDate: fs.dueDate,
//         isMandatory: fs.isMandatory,
//         applicableTo: fs.applicableTo,
//         allowConcession: fs.allowConcession,
//         concessionTypes: fs.concessionTypes,
//         billingCycle: fs.billingCycle,
//         status: fs.status,
//       }, { transaction: t });
//       summary.feeStructuresCopied++;
//     }

//     // 8. Staff — update academicYearId for active staff
//     const srcStaff = await models.Staff.findAll({
//       where: {
//         academicYearId: fromAcademicYearId,
//         status: "active",
//       },
//       transaction: t,
//     });
//     for (const staff of srcStaff) {
//       const destDeptId = deptIdMap.get(staff.department_id);
//       await staff.update({
//         academicYearId: toAcademicYearId,
//         department_id: destDeptId || staff.department_id,
//       }, { transaction: t });
//       summary.staffUpdated++;
//     }

//     // 9. Students — promote
//     const srcStudents = await models.Student.findAll({
//       where: { academicYearId: fromAcademicYearId },
//       include: [
//         { model: models.Class, as: "classDetail", attributes: ["id", "class_name"] },
//       ],
//       transaction: t,
//     });

//     const parentIds = new Set();

//     for (const student of srcStudents) {
//       if (student.parentId) parentIds.add(student.parentId);
//       const currentClassName = student.classDetail?.class_name;
//       const destClassName = progression[currentClassName];

//       // Class 12 → graduated
//       if (currentClassName === "Class 12" || destClassName === "graduated") {
//         await student.update({ status: "graduated" }, { transaction: t });
//         summary.studentsGraduated++;
//         continue;
//       }

//       if (!destClassName) {
//         // No progression mapping found; keep in same class but update AY
//         const destClassId = classIdMap.get(student.class_id);
//         const destSectionId = student.sectionId ? sectionIdMap.get(student.sectionId) : null;
//         await student.update({
//           academicYearId: toAcademicYearId,
//           class_id: destClassId || student.class_id,
//           sectionId: destSectionId || student.sectionId,
//         }, { transaction: t });
//         summary.studentsPromoted++;
//         continue;
//       }

//       // Find destination class by destClassName + toAcademicYearId
//       let destClass = await models.Class.findOne({
//         where: {
//           class_name: destClassName,
//           academicYearId: toAcademicYearId,
//         },
//         transaction: t,
//       });

//       if (!destClass) {
//         destClass = await models.Class.create({
//           class_name: destClassName,
//           academicYearId: toAcademicYearId,
//           total_strength: 0,
//         }, { transaction: t });
//       }

//       // Find matching section in destination class
//       const currentSection = student.sectionId
//         ? srcSections.find(s => s.id === student.sectionId)
//         : null;
//       let destSectionId = null;

//       if (currentSection) {
//         let destSection = await models.Section.findOne({
//           where: {
//             sectionName: currentSection.sectionName,
//             classId: destClass.id,
//             academicYearId: toAcademicYearId,
//           },
//           transaction: t,
//         });

//         if (!destSection) {
//           destSection = await models.Section.create({
//             sectionName: currentSection.sectionName,
//             classId: destClass.id,
//             classTeacherId: currentSection.classTeacherId,
//             academicYearId: toAcademicYearId,
//             totalStrength: 0,
//           }, { transaction: t });
//         }

//         destSectionId = destSection.id;
//       }

//       await student.update({
//         academicYearId: toAcademicYearId,
//         class_id: destClass.id,
//         sectionId: destSectionId || student.sectionId,
//       }, { transaction: t });

//       summary.studentsPromoted++;
//     }

//     summary.parentsReused = parentIds.size;

//     // 10. Student Fee Assignments — re-create for promoted students (reset amounts)
//     const promotedStudents = await models.Student.findAll({
//       where: { academicYearId: toAcademicYearId },
//       transaction: t,
//     });

//     const destFeeStructures = await models.FeeStructure.findAll({
//       where: { academicYearId: toAcademicYearId },
//       transaction: t,
//     });

//     const existingAssignments = await models.StudentFeeAssignment.findAll({
//       include: [{
//         model: models.FeeStructure,
//         as: "feeStructure",
//         where: { academicYearId: fromAcademicYearId },
//         required: true,
//       }],
//       transaction: t,
//     });

//     const existingByStudentAndFee = new Map();
//     for (const assign of existingAssignments) {
//       const key = `${assign.studentId}_${assign.feeStructureId}`;
//       existingByStudentAndFee.set(key, assign);
//     }

//     for (const student of promotedStudents) {
//       for (const fs of destFeeStructures) {
//         const matchingFeeStructure = srcFeeStructures.find(
//           sfs => sfs.feeHeadId === fs.feeHeadId && sfs.classId === fs.classId
//         );
//         if (!matchingFeeStructure) continue;

//         const oldKey = `${student.id}_${matchingFeeStructure.id}`;
//         const oldAssignment = existingByStudentAndFee.get(oldKey);

//         await models.StudentFeeAssignment.create({
//           studentId: student.id,
//           feeStructureId: fs.id,
//           originalAmount: oldAssignment?.originalAmount || fs.amount || 0,
//           discountAmount: 0,
//           finalAmount: oldAssignment?.finalAmount || fs.amount || 0,
//           paidAmount: 0,
//           dueAmount: oldAssignment?.finalAmount || fs.amount || 0,
//           status: "PENDING",
//         }, { transaction: t });

//         summary.studentFeeAssignmentsCreated++;
//       }
//     }

//     // 11. Update log to completed
//     await log.update({
//       status: "completed",
//       completedAt: new Date(),
//       summary,
//     }, { transaction: t });

//     await t.commit();

//     return res.status(200).json({
//       status: true,
//       message: "Academic year carry forward completed successfully",
//       data: { logId: log.id, summary },
//     });
//   } catch (err) {
//     await t.rollback();
//     console.error("CarryForward Error:", err);

//     try {
//       await models.CarryForwardLog.create({
//         organization_id,
//         fromAcademicYearId,
//         toAcademicYearId,
//         startedBy: userId,
//         startedAt: new Date(),
//         completedAt: new Date(),
//         status: "failed",
//         errorMessage: err.message,
//       });
//     } catch (logErr) {
//       console.error("Failed to create CarryForwardLog:", logErr.message);
//     }

//     return res.status(500).json({
//       status: false,
//       message: "Carry forward failed",
//       error: err.message,
//     });
//   }
// };



const { Op } = require("sequelize");

const CLASS_PROGRESSION = {
  "Nursery": "LKG",
  "LKG": "UKG",
  "UKG": "Class 1",
  "Class 1": "Class 2",
  "Class 2": "Class 3",
  "Class 3": "Class 4",
  "Class 4": "Class 5",
  "Class 5": "Class 6",
  "Class 6": "Class 7",
  "Class 7": "Class 8",
  "Class 8": "Class 9",
  "Class 9": "Class 10",
  "Class 10": "Class 11",
  "Class 11": "Class 12",
};

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Must match the frontend's CarryForwardModule keys exactly:
// "classes" | "sections" | "subjects" | "subjectAssignments" | "staff" | "departments"
const ALL_MODULES = ["classes", "sections", "subjects", "subjectAssignments", "staff", "departments"];

exports.carryForward = async (req, res) => {
  // ── FIX 1: field names now match what the frontend actually sends ──────
  const { sourceAcademicYearId, targetAcademicYearId, modules, classProgression } = req.body;
  const { organization_id } = req.context;
  const userId = req.user?.id;

  if (!sourceAcademicYearId || !uuidRegex.test(sourceAcademicYearId)) {
    return res.status(400).json({ status: false, message: "Valid sourceAcademicYearId is required" });
  }
  if (!targetAcademicYearId || !uuidRegex.test(targetAcademicYearId)) {
    return res.status(400).json({ status: false, message: "Valid targetAcademicYearId is required" });
  }
  if (!userId) {
    return res.status(401).json({ status: false, message: "Unauthorized" });
  }

  // ── FIX 2: respect the modules the admin actually selected in the UI ───
  // If the caller omits `modules` entirely, fall back to copying everything
  // (keeps old behavior for any other caller that doesn't send it).
  const selectedModules = Array.isArray(modules) && modules.length > 0 ? modules : ALL_MODULES;
  const wants = (key) => selectedModules.includes(key);

  const models = req.tenantModels;
  const sequelize = req.tenantConnection;
  const t = await sequelize.transaction();

  try {
    const fromAY = await models.AcademicYear.findByPk(sourceAcademicYearId, { transaction: t });
    if (!fromAY) {
      await t.rollback();
      return res.status(404).json({ status: false, message: "Source academic year not found" });
    }

    const toAY = await models.AcademicYear.findByPk(targetAcademicYearId, { transaction: t });
    if (!toAY) {
      await t.rollback();
      return res.status(404).json({ status: false, message: "Destination academic year not found" });
    }

    if (sourceAcademicYearId === targetAcademicYearId) {
      await t.rollback();
      return res.status(400).json({ status: false, message: "Source and destination academic years must be different" });
    }

    const log = await models.CarryForwardLog.create({
      organization_id,
      fromAcademicYearId: sourceAcademicYearId,
      toAcademicYearId: targetAcademicYearId,
      startedBy: userId,
      startedAt: new Date(),
      status: "in_progress",
    }, { transaction: t });

    const progression = { ...CLASS_PROGRESSION, ...(classProgression || {}) };

    const summary = {
      departmentsCopied: 0,
      classesCreated: 0,
      sectionsCreated: 0,
      subjectsCopied: 0,
      housesCopied: 0,
      staffUpdated: 0,
      studentsPromoted: 0,
      studentsGraduated: 0,
      feeHeadsFound: 0,
      feeStructuresCopied: 0,
      studentFeeAssignmentsCreated: 0,
      parentsReused: 0,
    };

    // 1. Departments — only if "departments" module selected
    const deptIdMap = new Map();
    let srcDepartments = [];
    if (wants("departments")) {
      srcDepartments = await models.Department.findAll({
        where: { academicYearId: sourceAcademicYearId },
        transaction: t,
      });
      for (const dept of srcDepartments) {
        const [newDept] = await models.Department.findOrCreate({
          where: {
            departmentName: dept.departmentName,
            academicYearId: targetAcademicYearId,
          },
          defaults: {
            departmentName: dept.departmentName,
            academicYearId: targetAcademicYearId,
          },
          transaction: t,
        });
        deptIdMap.set(dept.id, newDept.id);
        summary.departmentsCopied++;
      }
    }

    // 2. Classes — only if "classes" module selected
    const classIdMap = new Map();
    let srcClasses = [];
    if (wants("classes")) {
      srcClasses = await models.Class.findAll({
        where: { academicYearId: sourceAcademicYearId },
        transaction: t,
      });
      for (const cls of srcClasses) {
        const [newClass] = await models.Class.findOrCreate({
          where: {
            class_name: cls.class_name,
            academicYearId: targetAcademicYearId,
          },
          defaults: {
            class_name: cls.class_name,
            academicYearId: targetAcademicYearId,
            total_strength: 0,
          },
          transaction: t,
        });
        classIdMap.set(cls.id, newClass.id);
        summary.classesCreated++;
      }
    }

    // 3. Sections — only if "sections" module selected (needs classIdMap from step 2)
    const sectionIdMap = new Map();
    let srcSections = [];
    if (wants("sections")) {
      srcSections = await models.Section.findAll({
        where: { academicYearId: sourceAcademicYearId },
        transaction: t,
      });
      for (const sec of srcSections) {
        const destClassId = classIdMap.get(sec.classId);
        if (!destClassId) continue;
        const [newSec] = await models.Section.findOrCreate({
          where: {
            sectionName: sec.sectionName,
            classId: destClassId,
            academicYearId: targetAcademicYearId,
          },
          defaults: {
            sectionName: sec.sectionName,
            classId: destClassId,
            classTeacherId: sec.classTeacherId,
            academicYearId: targetAcademicYearId,
            totalStrength: 0,
          },
          transaction: t,
        });
        sectionIdMap.set(sec.id, newSec.id);
        summary.sectionsCreated++;
      }
    }

    // 4. Subjects / Subject Assignments — only if "subjects" or "subjectAssignments" selected
    if (wants("subjects") || wants("subjectAssignments")) {
      const srcSubjects = await models.Subject.findAll({
        where: { academicYearId: sourceAcademicYearId },
        transaction: t,
      });
      for (const subj of srcSubjects) {
        const destClassId = classIdMap.get(subj.class_id);
        if (!destClassId) continue;
        const destSectionId = subj.sectionid ? sectionIdMap.get(subj.sectionid) : null;
        await models.Subject.findOrCreate({
          where: {
            subject_name: subj.subject_name,
            class_id: destClassId,
            academicYearId: targetAcademicYearId,
          },
          defaults: {
            subject_name: subj.subject_name,
            class_id: destClassId,
            sectionid: destSectionId || null,
            // subjectAssignments controls whether the teacher_id mapping comes along;
            // if only "subjects" was picked (not assignments), leave teacher unassigned.
            teacher_id: wants("subjectAssignments") ? subj.teacher_id : null,
            academicYearId: targetAcademicYearId,
          },
          transaction: t,
        });
        summary.subjectsCopied++;
      }
    }

    // 5. Houses — not a selectable module in the frontend UI; keep copying by default
    const srcHouses = await models.House.findAll({
      where: { academicYearId: sourceAcademicYearId },
      transaction: t,
    });
    for (const house of srcHouses) {
      await models.House.findOrCreate({
        where: {
          houseName: house.houseName,
          academicYearId: targetAcademicYearId,
        },
        defaults: {
          houseName: house.houseName,
          color: house.color,
          academicYearId: targetAcademicYearId,
        },
        transaction: t,
      });
      summary.housesCopied++;
    }

    // 6. Fee Head Masters — shared across years, always ensured
    const srcFeeHeads = await models.FeeHeadMaster.findAll({ transaction: t });
    for (const fh of srcFeeHeads) {
      await models.FeeHeadMaster.findOrCreate({
        where: { feeName: fh.feeName },
        defaults: {
          feeName: fh.feeName,
          displayOrder: fh.displayOrder,
          description: fh.description,
          status: fh.status,
        },
        transaction: t,
      });
      summary.feeHeadsFound++;
    }

    // 7. Fee Structures — needs classIdMap/sectionIdMap; only meaningful if classes/sections copied
    const srcFeeStructures = await models.FeeStructure.findAll({
      where: { academicYearId: sourceAcademicYearId },
      transaction: t,
    });
    for (const fs of srcFeeStructures) {
      const destClassId = classIdMap.get(fs.classId);
      const destSectionId = sectionIdMap.get(fs.sectionId);
      await models.FeeStructure.create({
        feeHeadId: fs.feeHeadId,
        academicYearId: targetAcademicYearId,
        classId: destClassId || fs.classId,
        sectionId: destSectionId || fs.sectionId,
        amount: fs.amount,
        dueDate: fs.dueDate,
        isMandatory: fs.isMandatory,
        applicableTo: fs.applicableTo,
        allowConcession: fs.allowConcession,
        concessionTypes: fs.concessionTypes,
        billingCycle: fs.billingCycle,
        status: fs.status,
      }, { transaction: t });
      summary.feeStructuresCopied++;
    }

    // 8. Staff — only if "staff" module selected
    if (wants("staff")) {
      const srcStaff = await models.Staff.findAll({
        where: {
          academicYearId: sourceAcademicYearId,
          status: "active",
        },
        transaction: t,
      });
      for (const staff of srcStaff) {
        const destDeptId = deptIdMap.get(staff.department_id);
        await staff.update({
          academicYearId: targetAcademicYearId,
          department_id: destDeptId || staff.department_id,
        }, { transaction: t });
        summary.staffUpdated++;
      }
    }

    // 9. Students — promotion isn't a selectable module; always runs
    const srcStudents = await models.Student.findAll({
      where: { academicYearId: sourceAcademicYearId },
      include: [
        { model: models.Class, as: "classDetail", attributes: ["id", "class_name"] },
      ],
      transaction: t,
    });

    const parentIds = new Set();

    for (const student of srcStudents) {
      if (student.parentId) parentIds.add(student.parentId);
      const currentClassName = student.classDetail?.class_name;
      const destClassName = progression[currentClassName];

      if (currentClassName === "Class 12" || destClassName === "graduated") {
        await student.update({ status: "graduated" }, { transaction: t });
        summary.studentsGraduated++;
        continue;
      }

      if (!destClassName) {
        const destClassId = classIdMap.get(student.class_id);
        const destSectionId = student.sectionId ? sectionIdMap.get(student.sectionId) : null;
        await student.update({
          academicYearId: targetAcademicYearId,
          class_id: destClassId || student.class_id,
          sectionId: destSectionId || student.sectionId,
        }, { transaction: t });
        summary.studentsPromoted++;
        continue;
      }

      let destClass = await models.Class.findOne({
        where: {
          class_name: destClassName,
          academicYearId: targetAcademicYearId,
        },
        transaction: t,
      });

      if (!destClass) {
        destClass = await models.Class.create({
          class_name: destClassName,
          academicYearId: targetAcademicYearId,
          total_strength: 0,
        }, { transaction: t });
      }

      const currentSection = student.sectionId
        ? srcSections.find(s => s.id === student.sectionId)
        : null;
      let destSectionId = null;

      if (currentSection) {
        let destSection = await models.Section.findOne({
          where: {
            sectionName: currentSection.sectionName,
            classId: destClass.id,
            academicYearId: targetAcademicYearId,
          },
          transaction: t,
        });

        if (!destSection) {
          destSection = await models.Section.create({
            sectionName: currentSection.sectionName,
            classId: destClass.id,
            classTeacherId: currentSection.classTeacherId,
            academicYearId: targetAcademicYearId,
            totalStrength: 0,
          }, { transaction: t });
        }

        destSectionId = destSection.id;
      }

      await student.update({
        academicYearId: targetAcademicYearId,
        class_id: destClass.id,
        sectionId: destSectionId || student.sectionId,
      }, { transaction: t });

      summary.studentsPromoted++;
    }

    summary.parentsReused = parentIds.size;

    // 10. Student Fee Assignments — re-create for promoted students
    const promotedStudents = await models.Student.findAll({
      where: { academicYearId: targetAcademicYearId },
      transaction: t,
    });

    const destFeeStructures = await models.FeeStructure.findAll({
      where: { academicYearId: targetAcademicYearId },
      transaction: t,
    });

    const existingAssignments = await models.StudentFeeAssignment.findAll({
      include: [{
        model: models.FeeStructure,
        as: "feeStructure",
        where: { academicYearId: sourceAcademicYearId },
        required: true,
      }],
      transaction: t,
    });

    const existingByStudentAndFee = new Map();
    for (const assign of existingAssignments) {
      const key = `${assign.studentId}_${assign.feeStructureId}`;
      existingByStudentAndFee.set(key, assign);
    }

    for (const student of promotedStudents) {
      for (const fs of destFeeStructures) {
        const matchingFeeStructure = srcFeeStructures.find(
          sfs => sfs.feeHeadId === fs.feeHeadId && sfs.classId === fs.classId
        );
        if (!matchingFeeStructure) continue;

        const oldKey = `${student.id}_${matchingFeeStructure.id}`;
        const oldAssignment = existingByStudentAndFee.get(oldKey);

        await models.StudentFeeAssignment.create({
          studentId: student.id,
          feeStructureId: fs.id,
          originalAmount: oldAssignment?.originalAmount || fs.amount || 0,
          discountAmount: 0,
          finalAmount: oldAssignment?.finalAmount || fs.amount || 0,
          paidAmount: 0,
          dueAmount: oldAssignment?.finalAmount || fs.amount || 0,
          status: "PENDING",
        }, { transaction: t });

        summary.studentFeeAssignmentsCreated++;
      }
    }

    // 11. Update log to completed
    await log.update({
      status: "completed",
      completedAt: new Date(),
      summary,
    }, { transaction: t });

    await t.commit();

    return res.status(200).json({
      status: true,
      message: "Academic year carry forward completed successfully",
      data: { logId: log.id, summary },
    });
  } catch (err) {
    await t.rollback();
    console.error("CarryForward Error:", err);

    try {
      await models.CarryForwardLog.create({
        organization_id,
        fromAcademicYearId: sourceAcademicYearId,
        toAcademicYearId: targetAcademicYearId,
        startedBy: userId,
        startedAt: new Date(),
        completedAt: new Date(),
        status: "failed",
        errorMessage: err.message,
      });
    } catch (logErr) {
      console.error("Failed to create CarryForwardLog:", logErr.message);
    }

    return res.status(500).json({
      status: false,
      message: "Carry forward failed",
      error: err.message,
    });
  }
};
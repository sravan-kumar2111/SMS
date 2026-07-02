const classCarryForward = require("./classCarryForward");
const sectionCarryForward = require("./sectionCarryForward");
const subjectCarryForward = require("./subjectCarryForward");
const studentCarryForward = require("./studentCarryForward");
const feeCarryForward = require("./feeCarryForward");
const staffCarryForward = require("./staffCarryForward");
const payrollCarryForward = require("./payrollCarryForward");
const examCarryForward = require("./examCarryForward");
const transportCarryForward = require("./transportCarryForward");
const departmentCarryForward = require("./departmentCarryForward");

const MODULES = {
  classes: classCarryForward,
  sections: sectionCarryForward,
  subjects: subjectCarryForward,
  students: studentCarryForward,
  fee_heads: feeCarryForward,
  fee_structures: feeCarryForward,
  concessions: feeCarryForward,
  student_fee_assignments: feeCarryForward,
  staff: staffCarryForward,
  payroll: payrollCarryForward,
  exam_types: examCarryForward,
  exam_schedules: examCarryForward,
  transport_routes: transportCarryForward,
  departments: departmentCarryForward,
  subjectAssignments: subjectCarryForward,
};

const VALID_MODULES = Object.keys(MODULES);

function validateModules(modules) {
  const invalid = modules.filter((m) => !VALID_MODULES.includes(m));
  if (invalid.length) {
    throw new Error(`Invalid module(s): ${invalid.join(", ")}. Valid modules: ${VALID_MODULES.join(", ")}`);
  }
  return modules;
}

async function preview(sourceAyId, targetAyId, modules, models) {
  validateModules(modules);
  const results = [];
  const seen = new Set();
  for (const moduleName of modules) {
    if (seen.has(moduleName)) continue;
    seen.add(moduleName);
    const service = MODULES[moduleName];
    if (service && service.preview) {
      const count = await service.preview(sourceAyId, models);
      results.push({ name: moduleName, count });
    }
  }
  return results;
}

async function checkAlreadyCarried(targetAyId, modules, models) {
  validateModules(modules);
  const seen = new Set();
  const conflicts = [];
  for (const moduleName of modules) {
    if (seen.has(moduleName)) continue;
    seen.add(moduleName);
    const service = MODULES[moduleName];
    if (service && service.alreadyCarried) {
      const exists = await service.alreadyCarried(targetAyId, models, moduleName);
      if (exists) conflicts.push(moduleName);
    }
  }
  return conflicts;
}

async function execute(sourceAyId, targetAyId, modules, models, transaction) {
  validateModules(modules);
  const idMap = {};
  const seen = new Set();
  for (const moduleName of modules) {
    if (seen.has(moduleName)) continue;
    seen.add(moduleName);
    const service = MODULES[moduleName];
    if (service && service.execute) {
      await service.execute(sourceAyId, targetAyId, models, transaction, idMap);
    }
  }
  return idMap;
}

module.exports = { MODULES, VALID_MODULES, validateModules, preview, execute, checkAlreadyCarried };

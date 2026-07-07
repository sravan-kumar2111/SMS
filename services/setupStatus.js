const STEPS = [
  { key: "academicConfiguration", label: "Academic Configuration" },
  { key: "staff", label: "Staff" },
  { key: "classes", label: "Classes" },
  { key: "students", label: "Students" },
  { key: "feeManagement", label: "Fee Management" },
  { key: "timetable", label: "Timetable" },
];

const STEP_UNLOCKS = {
  academicConfiguration: ["staff"],
  staff: ["classes"],
  classes: ["admissions", "students", "attendance"],
  students: ["feeCollection"],
  feeManagement: ["timetable"],
  timetable: ["reports"],
};

const SIDEBAR_ITEMS = [
  "dashboard",
  "settings",
  "staff",
  "classes",
  "admissions",
  "students",
  "attendance",
  "feeCollection",
  "timetable",
  "reports",
];

const ALWAYS_UNLOCKED = ["dashboard", "settings"];

async function getSetupStatus(models, academicYearId) {
  const {
    AcademicYear,
    Department,
    Holiday,
    StaffLeaveAllocation,
    Staff,
    Class,
    Student,
    FeeHeadMaster,
    FeeStructure,
    StudentFeeAssignment,
    Timetable,
  } = models;

  const ayFilter = academicYearId ? { where: { academicYearId } } : {};

  const academicYearCount = await AcademicYear.count();
  const departmentCount = await Department.count(ayFilter);
  const holidayCount = await Holiday.count(ayFilter);
  const leaveAllocationCount = await StaffLeaveAllocation.count(ayFilter);
  const staffCount = await Staff.count(ayFilter);
  const classCount = await Class.count(ayFilter);
  const studentCount = await Student.count(ayFilter);
  const feeHeadCount = await FeeHeadMaster.count();
  const feeStructureCount = await FeeStructure.count({ where: academicYearId ? { academicYearId } : {} });
  const feeAssignmentCount = await StudentFeeAssignment.count();
  const timetableCount = await Timetable.count(ayFilter);

  const rawSteps = {
    academicConfiguration:
      academicYearCount > 0 &&
      departmentCount > 0 &&
      holidayCount > 0 &&
      leaveAllocationCount > 0,
    staff: staffCount > 0,
    classes: classCount > 0,
    students: studentCount > 0,
    feeManagement:
      feeHeadCount > 0 &&
      feeStructureCount > 0 &&
      feeAssignmentCount > 0,
    timetable: timetableCount > 0,
  };

  const totalSteps = STEPS.length;

  const steps = {};
  let previousCompleted = true;
  for (const step of STEPS) {
    if (previousCompleted && rawSteps[step.key]) {
      steps[step.key] = true;
    } else {
      steps[step.key] = false;
      previousCompleted = false;
    }
  }

  const completedSteps = STEPS.filter((s) => steps[s.key]).length;
  const progress = Math.round((completedSteps / totalSteps) * 100);

  const firstIncomplete = STEPS.find((s) => !steps[s.key]);
  const currentStep = firstIncomplete ? firstIncomplete.key : null;

  const nextActionMap = {
    academicConfiguration: "Configure Academic Settings",
    staff: "Create Staff",
    classes: "Create Classes",
    students: "Add Students",
    feeManagement: "Configure Fee Management",
    timetable: "Create Timetable",
  };

  const nextAction = currentStep ? nextActionMap[currentStep] : null;

  const sidebar = {};
  for (const item of SIDEBAR_ITEMS) {
    if (ALWAYS_UNLOCKED.includes(item)) {
      sidebar[item] = true;
      continue;
    }
    let unlocked = false;
    for (const [stepKey, unlocks] of Object.entries(STEP_UNLOCKS)) {
      if (unlocks.includes(item) && steps[stepKey]) {
        unlocked = true;
        break;
      }
    }
    sidebar[item] = unlocked;
  }

  return {
    completedSteps,
    totalSteps,
    progress,
    currentStep,
    nextAction,
    steps,
    sidebar,
  };
}

module.exports = { getSetupStatus };

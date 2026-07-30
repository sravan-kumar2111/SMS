
const { Op } = require("sequelize");

const StaffModel = require("./staff");
const StaffAttendanceModel = require("./staffAttendance");
const AnnouncementsModel = require("./announcements");
const ParentsModel = require("./parents");
const StudentsModel = require("./students");
const ClassModel = require("./class");
const AttendanceModel = require("./attendance");
const LeaveModel = require("./leave");
const TimetableModel = require("./timetables");
const AdmissionModel = require("./adminssions");
const HomeworkModel = require("./homework");
const MarksModel = require("./marks");
const PayrollModel = require("./payroll");
const PayslipModel = require("./payslip");
const ComplaintsModel = require("./complaints");
const NotificationsModel = require("./notifications");
const DeviceTokenModel = require("./deviceTokens");
const ExamsTimetableModel = require("./exams_timetable");
const SubjectModel = require("./subjects");
const StudyMaterialsModel = require("./studyMaterials");
const ConfirmAdmissionsModel = require("./confirmAdmissions");
const HolidayModel = require("./holiday");
const ReportModel = require("./reports");
const FeeConcessionModel = require("./FeeConcession");
const FeeTransactionModel = require("./FeeTransaction");
const FeeTransportSlabModel = require("./FeeTransportSlab");
const StudentTransportModel = require("./StudentTransport");
const FeeReminderModel = require("./FeeReminder");
const ReceiptModel = require("./Receipt");
const LedgerModel = require("./Ledger");
const PettyCashModel = require("./PettyCash");
const AccountantReportsModel = require("./accountantReports");
const AcademicYearModel = require("./academicYear");
const SectionModel = require("./section");
const AdmissionDocumentModel = require("./admissionDocuments");
const ExamModel = require("./exams");
const HomeworkSubmissionModel = require("./homeworkSubmission");
const SchoolWorkingDayModel = require("./schoolWorkingDay");
const StaffLeaveAllocationModel = require("./staffLeaveAllocation");
const DepartmentModel = require("./department");
const DesignationModel = require("./designation");
const TransportFeeModel = require("./TransportFee");
const PaymentModel = require("./Payment");
const RecordFeePaymentModel = require("./RecordFeePayment");
const FeeHeadMasterModel = require("./FeeHeadMaster");
const FeeStructureModel = require("./FeeStructure");
const StudentFeeAssignmentModel = require("./StudentFeeAssignment");
const ParentStudentModel = require("./parentStudent");
const ExamPreparationModel = require("./examPreparation");

const modelsCache = new WeakMap();

module.exports = async (sequelize) => {
  if (modelsCache.has(sequelize)) {
    return modelsCache.get(sequelize);
  }

  const modelsPromise = defineModels(sequelize);
  modelsCache.set(sequelize, modelsPromise);

  try {
    return await modelsPromise;
  } catch (err) {
    modelsCache.delete(sequelize);
    throw err;
  }
};

async function defineModels(sequelize) {
  const DataTypes = require("sequelize").DataTypes;

  const models = {
    Staff: StaffModel(sequelize, DataTypes),
    StaffAttendance: StaffAttendanceModel(sequelize, DataTypes),
    Announcements: AnnouncementsModel(sequelize, DataTypes),
    Parent: ParentsModel(sequelize, DataTypes),  
    Student: StudentsModel(sequelize, DataTypes),
    Class: ClassModel(sequelize, DataTypes),
    Attendance: AttendanceModel(sequelize, DataTypes),
    Leave: LeaveModel(sequelize, DataTypes),
    Timetable: TimetableModel(sequelize, DataTypes),
    Admission: AdmissionModel(sequelize, DataTypes),
    Homework: HomeworkModel(sequelize, DataTypes),
    Mark: MarksModel(sequelize, DataTypes),
    Payroll: PayrollModel(sequelize, DataTypes),
    Payslip: PayslipModel(sequelize, DataTypes),
    Complaint: ComplaintsModel(sequelize, DataTypes),
    Notification: NotificationsModel(sequelize, DataTypes),
    DeviceToken: DeviceTokenModel(sequelize, DataTypes),
    ExamsTimetable: ExamsTimetableModel(sequelize, DataTypes),
    Subject: SubjectModel(sequelize, DataTypes),
    StudyMaterial: StudyMaterialsModel(sequelize, DataTypes),
    ConfirmAdmission: ConfirmAdmissionsModel(sequelize, DataTypes),
    Holiday: HolidayModel(sequelize, DataTypes),
    Report: ReportModel(sequelize, DataTypes),
    FeeConcession: FeeConcessionModel(sequelize, DataTypes),
    FeeTransaction: FeeTransactionModel(sequelize, DataTypes),
    FeeTransportSlab: FeeTransportSlabModel(sequelize, DataTypes),
    StudentTransport: StudentTransportModel(sequelize, DataTypes),
    FeeReminder: FeeReminderModel(sequelize, DataTypes),
    Receipt: ReceiptModel(sequelize, DataTypes),
    Ledger: LedgerModel(sequelize, DataTypes),
    PettyCash: PettyCashModel(sequelize, DataTypes),
    AccountantReport: AccountantReportsModel(sequelize, DataTypes),
    AcademicYear: AcademicYearModel(sequelize, DataTypes),
    Section: SectionModel(sequelize, DataTypes),
    AdmissionDocument: AdmissionDocumentModel(sequelize, DataTypes),
    Exam: ExamModel(sequelize, DataTypes),
    HomeworkSubmission: HomeworkSubmissionModel(sequelize, DataTypes),
    SchoolWorkingDay: SchoolWorkingDayModel(sequelize, DataTypes),
    StaffLeaveAllocation: StaffLeaveAllocationModel(sequelize, DataTypes),
    Department: DepartmentModel(sequelize),
    Designation: DesignationModel(sequelize),
    TransportFee: TransportFeeModel(sequelize, DataTypes),
    Payment: PaymentModel(sequelize, DataTypes),
    RecordFeePayment: RecordFeePaymentModel(sequelize, DataTypes),
    FeeHeadMaster: FeeHeadMasterModel(sequelize, DataTypes),
    FeeStructure: FeeStructureModel(sequelize, DataTypes),
    StudentFeeAssignment: StudentFeeAssignmentModel(sequelize, DataTypes),
    ParentStudent: ParentStudentModel(sequelize, DataTypes),
    ExamPreparation: ExamPreparationModel(sequelize, DataTypes),
  };

  // Drop old notifications table if it has incompatible schema (before sync)
  try {
    const [notifTableExists] = await sequelize.query(
      `SELECT 1 FROM information_schema.tables WHERE table_name='notifications'`
    );
    if (notifTableExists.length) {
      const [hasReceiverId] = await sequelize.query(
        `SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='receiver_id'`
      );
      if (!hasReceiverId.length) {
        await sequelize.query(`DROP TABLE IF EXISTS "notifications" CASCADE;`);
      }
    }
  } catch (preSyncErr) {
    console.error("Pre-sync notifications check warning:", preSyncErr.message);
  }

  // Create tables first so all ALTER TABLE statements below succeed
  await sequelize.sync();

  // Migrate notifications table - add new columns if missing
  try {
    await sequelize.query(
      `ALTER TABLE notifications ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'MEDIUM';`
    );
    await sequelize.query(
      `ALTER TABLE notifications ADD COLUMN IF NOT EXISTS reference_type VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE notifications ADD COLUMN IF NOT EXISTS school_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMP;`
    );
    // Create indexes for new columns after they are added
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS notifications_priority_idx ON notifications (priority);`
    );
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS notifications_reference_type_idx ON notifications (reference_type);`
    );
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS notifications_school_id_idx ON notifications (school_id);`
    );
  } catch (notifMigrateErr) {
    console.error("Notifications migration warning:", notifMigrateErr.message);
  }

  // Migrate missing columns on existing tables AFTER sync
  try {
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "studentId" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "studentName" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS reason TEXT;`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS section VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "rollNumber" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "academicYear" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS class VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS emp_number VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS salary FLOAT;`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS bank_account_name VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS ifsc_code VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS class_teacher_of VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS subject_teacher_of TEXT;`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS otp VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS otp_expiry TIMESTAMP;`
    );
    await sequelize.query(
      `ALTER TABLE parents ADD COLUMN IF NOT EXISTS otp VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE parents ADD COLUMN IF NOT EXISTS otp_expiry TIMESTAMP;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS teacher_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables ALTER COLUMN teacher_id DROP NOT NULL;`
    ).catch(() => {});
    try {
      const [tableExists] = await sequelize.query(
        `SELECT 1 FROM information_schema.tables WHERE table_name='timetables'`
      );
      if (tableExists.length) {
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS subjectname VARCHAR(255);`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS teachername VARCHAR(255);`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS period_no INTEGER;`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS time_sloat VARCHAR(255);`);
      }
    } catch (ttMigrateErr) {
      console.error("Timetable migration warning:", ttMigrateErr.message);
    }
    await sequelize.query(
      `ALTER TABLE homeworks ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE homeworks ADD COLUMN IF NOT EXISTS "subjectName" VARCHAR(255);`
    );
    try {
      await sequelize.query(
        `ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS title VARCHAR(255);`
      );
      await sequelize.query(
        `ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS description TEXT;`
      );
      await sequelize.query(
        `ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS section_id VARCHAR(255);`
      );
      await sequelize.query(
        `ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS teacher_id VARCHAR(255);`
      );
      await sequelize.query(
        `ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS upload_type VARCHAR(255);`
      );
      await sequelize.query(
        `ALTER TABLE study_materials DROP COLUMN IF EXISTS "className" CASCADE;`
      );
      await sequelize.query(
        `ALTER TABLE study_materials DROP COLUMN IF EXISTS "subjectName" CASCADE;`
      );
      await sequelize.query(
        `ALTER TABLE study_materials DROP COLUMN IF EXISTS section CASCADE;`
      );
      await sequelize.query(
        `ALTER TABLE study_materials DROP COLUMN IF EXISTS download CASCADE;`
      );
      await sequelize.query(
        `ALTER TABLE study_materials DROP COLUMN IF EXISTS open_link CASCADE;`
      );
      await sequelize.query(
        `ALTER TABLE study_materials DROP COLUMN IF EXISTS school_code CASCADE;`
      );
    } catch (studyMaterialMigrateErr) {
      console.error("Study materials migration warning:", studyMaterialMigrateErr.message);
    }
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "examName" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "subjectName" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`
    );
    try {
      const [resExists2] = await sequelize.query(
        `SELECT 1 FROM information_schema.tables WHERE table_name='results'`
      );
      if (resExists2.length) {
        await sequelize.query(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "examName" VARCHAR(255);`);
        await sequelize.query(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
        await sequelize.query(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "subjectName" VARCHAR(255);`);
      }
    } catch (resMigrateErr) {
      console.error("Results migration warning:", resMigrateErr.message);
    }
    await sequelize.query(
      `ALTER TABLE homeworks ALTER COLUMN class_id DROP NOT NULL;`
    );
    await sequelize.query(
      `ALTER TABLE homeworks ALTER COLUMN subject_id DROP NOT NULL;`
    );
    await sequelize.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS "class_id" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS parentnumber VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS "sectionId" UUID;`
    );
    try {
      const [ttExists2] = await sequelize.query(
        `SELECT 1 FROM information_schema.tables WHERE table_name='timetables'`
      );
      if (ttExists2.length) {
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "sectionName" VARCHAR(255);`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "lunch_start" TIME;`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "lunch_end" TIME;`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS section_id UUID;`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS break_start TIME;`);
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS break_end TIME;`);
      }
    } catch (ttMigrateErr2) {
      console.error("Timetable migration warning:", ttMigrateErr2.message);
    }
    // Isolate complaints migration in its own try/catch to avoid blocking other migrations
    try {
      await sequelize.query(
        `ALTER TABLE complaints ADD COLUMN IF NOT EXISTS "regarding_id" UUID;`
      );
      await sequelize.query(
        `ALTER TABLE complaints ADD COLUMN IF NOT EXISTS "regarding_type" VARCHAR(255);`
      );
      await sequelize.query(
        `ALTER TABLE complaints ADD COLUMN IF NOT EXISTS "subject" VARCHAR(255);`
      );
      await sequelize.query(
        `DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='complaints' AND column_name='complainant_id') THEN ALTER TABLE complaints DROP COLUMN "complainant_id"; END IF; END $$;`
      );
      await sequelize.query(
        `DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='complaints' AND column_name='complainant_type') THEN ALTER TABLE complaints DROP COLUMN "complainant_type"; END IF; END $$;`
      );
      await sequelize.query(
        `DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='complaints' AND column_name='title') THEN ALTER TABLE complaints DROP COLUMN "title"; END IF; END $$;`
      );
      await sequelize.query(
        `ALTER TABLE complaints ALTER COLUMN "category" TYPE VARCHAR(255) USING "category"::text;`
      );
    } catch (complaintMigrateErr) {
      console.error("Complaints migration warning:", complaintMigrateErr.message);
    }
    await sequelize.query(
      `ALTER TABLE classes ADD COLUMN IF NOT EXISTS "total_strength" INTEGER DEFAULT 0;`
    );
    await sequelize.query(
      `ALTER TABLE classes ADD COLUMN IF NOT EXISTS classteacherid UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS student_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS feehead_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS feeheadmapping_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS transportfee_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS class_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS section_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "studentId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "feeStructureId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "concessionType" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "discountType" VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "discountValue" FLOAT DEFAULT 0;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "effectiveFrom" DATE;`
    );
    await sequelize.query(
      `ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "effectiveUntil" DATE;`
    );
    await sequelize.query(
      `CREATE TABLE IF NOT EXISTS fee_head_masters (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "feeName" VARCHAR(255) NOT NULL,
        "displayOrder" INTEGER DEFAULT 0,
        description TEXT,
        status VARCHAR(20) DEFAULT 'ACTIVE',
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );`
    );
    await sequelize.query(
      `CREATE TABLE IF NOT EXISTS fee_structures (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "feeHeadId" UUID NOT NULL,
        "academicYearId" UUID NOT NULL,
        "classId" UUID NOT NULL,
        "sectionId" UUID NOT NULL,
        amount FLOAT NOT NULL,
        "dueDate" DATE,
        "isMandatory" BOOLEAN DEFAULT true,
        "applicableTo" VARCHAR(50) DEFAULT 'ALL_STUDENTS',
        "allowConcession" BOOLEAN DEFAULT true,
        "concessionTypes" TEXT[] DEFAULT '{}',
        status VARCHAR(20) DEFAULT 'ACTIVE',
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );`
    );
    await sequelize.query(
      `ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS "billingCycle" VARCHAR(255);`
    );
    await sequelize.query(
      `CREATE TABLE IF NOT EXISTS student_fee_assignments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "studentId" UUID NOT NULL,
        "feeStructureId" UUID NOT NULL,
        "originalAmount" FLOAT NOT NULL,
        "discountAmount" FLOAT DEFAULT 0,
        "finalAmount" FLOAT NOT NULL,
        "paidAmount" FLOAT DEFAULT 0,
        "dueAmount" FLOAT NOT NULL,
        status VARCHAR(20) DEFAULT 'PENDING',
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );`
    );
    await sequelize.query(
      `ALTER TABLE transport_fees ADD COLUMN IF NOT EXISTS feehead_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE transport_fees ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE leaves ALTER COLUMN leave_type TYPE VARCHAR(255);`
    );
    await sequelize.query(
      `ALTER TYPE "enum_fee_reminders_sentVia" ADD VALUE IF NOT EXISTS 'whatsapp';`
    );
    await sequelize.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS "parentId" UUID;`
    );
    await sequelize.query(
      `DROP INDEX IF EXISTS "students_roll_number";`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS department_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE classes ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE subjects ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS section_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS examnameid UUID;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS syllabus TEXT;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables DROP COLUMN IF EXISTS exam_name CASCADE;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables DROP COLUMN IF EXISTS "academic_year" CASCADE;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables DROP COLUMN IF EXISTS "school_code" CASCADE;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables DROP COLUMN IF EXISTS subjectname CASCADE;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables DROP COLUMN IF EXISTS classname CASCADE;`
    );
    await sequelize.query(
      `ALTER TABLE exams_timetables DROP COLUMN IF EXISTS sectionname CASCADE;`
    );
    try {
      const [resExists3] = await sequelize.query(
        `SELECT 1 FROM information_schema.tables WHERE table_name='results'`
      );
      if (resExists3.length) {
        await sequelize.query(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
      }
    } catch (resMigrateErr2) {
      console.error("Results migration warning:", resMigrateErr2.message);
    }
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE homeworks ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    try {
      const [ttExists3] = await sequelize.query(
        `SELECT 1 FROM information_schema.tables WHERE table_name='timetables'`
      );
      if (ttExists3.length) {
        await sequelize.query(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
      }
    } catch (ttMigrateErr3) {
      console.error("Timetable migration warning:", ttMigrateErr3.message);
    }
    await sequelize.query(
      `ALTER TABLE fee_transactions ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE leaves ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE staff_attendances ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE holidays ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    try {
      await sequelize.query(
        `ALTER TABLE classes DROP COLUMN IF EXISTS academic_year;`
      );
    } catch (e) {
      console.error("Drop academic_year migration warning:", e.message);
    }
  } catch (migrateErr) {
    console.error("Migration warning:", migrateErr.message);
  }

  // Isolated marks migration — runs even if the main migration block failed
  try {
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "class_id" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS "section_id" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false;`
    );
    await sequelize.query(
      `ALTER TABLE marks ADD COLUMN IF NOT EXISTS published_at TIMESTAMP;`
    );
  } catch (marksMigrateErr) {
    console.error("Marks migration warning:", marksMigrateErr.message);
  }

  // Isolated attendances migration — adds FK columns if missing, even if main block failed
  try {
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS class_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS section_id UUID;`
    );
    await sequelize.query(
      `ALTER TABLE attendances ADD COLUMN IF NOT EXISTS teacher_id UUID;`
    );
  } catch (attendanceMigrateErr) {
    console.error("Attendance migration warning:", attendanceMigrateErr.message);
  }

  // Isolated staff last_login migration
  try {
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS last_login TIMESTAMP;`
    );
  } catch (staffLoginMigrateErr) {
    console.error("Staff last_login migration warning:", staffLoginMigrateErr.message);
  }

  try {
    await sequelize.query(
      `ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS syllabus TEXT;`
    );
  } catch (syllabusMigrateErr) {
    console.error("Exams timetable syllabus migration warning:", syllabusMigrateErr.message);
  }

  try {
    await sequelize.query(
      `ALTER TABLE staffs ADD COLUMN IF NOT EXISTS designation_id UUID;`
    );
  } catch (designationMigrateErr) {
    console.error("Staff designation_id migration warning:", designationMigrateErr.message);
  }

  // Ensure phone uniqueness in staffs — handles existing duplicates gracefully.
  // Scoped per academic year (not globally) so carrying a staff member forward into a
  // new academic year (a new row with the same phone/emp_number) doesn't collide.
  try {
    const [{ exists }] = await sequelize.query(
      `SELECT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'staffs_phone_academic_year_unique' AND relkind = 'i') AS exists;`,
      { type: sequelize.QueryTypes.SELECT }
    );
    if (!exists) {
      // Free duplicate (phone, academicYearId) pairs by suffixing with a unique marker (keep the oldest one)
      await sequelize.query(`
        WITH dupes AS (
          SELECT id, phone, ROW_NUMBER() OVER (
            PARTITION BY phone, "academicYearId" ORDER BY "createdAt" ASC, id ASC
          ) AS rn
          FROM staffs
          WHERE phone IS NOT NULL
        )
        UPDATE staffs
        SET phone = staffs.phone || '_dup_' || REPLACE(staffs.id::text, '-', '')
        FROM dupes
        WHERE staffs.id = dupes.id AND dupes.rn > 1;
      `);
      await sequelize.query(`ALTER TABLE staffs DROP CONSTRAINT IF EXISTS staffs_phone_unique;`);
      await sequelize.query(`DROP INDEX IF EXISTS staffs_phone_unique;`);
      await sequelize.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS staffs_phone_academic_year_unique ON staffs (phone, "academicYearId");`
      );
    }
  } catch (phoneIdxErr) {
    console.error("Staff phone index warning:", phoneIdxErr.message);
  }

  // Scope emp_number uniqueness per academic year too, for the same carry-forward reason.
  try {
    await sequelize.query(`ALTER TABLE staffs DROP CONSTRAINT IF EXISTS staffs_emp_number_unique;`);
    await sequelize.query(`DROP INDEX IF EXISTS staffs_emp_number_unique;`);
    await sequelize.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS staffs_emp_number_academic_year_unique ON staffs (emp_number, "academicYearId");`
    );
  } catch (empNumberIdxErr) {
    console.error("Staff emp_number index warning:", empNumberIdxErr.message);
  }

  // Cleanup orphaned enum types from old payments schema
  try {
    await sequelize.query(`DROP TYPE IF EXISTS "enum_payments_payment_mode";`);
    await sequelize.query(`DROP TYPE IF EXISTS "enum_payments_fee_type";`);
  } catch (paymentMigrateErr) {
    console.error("Payment type cleanup warning:", paymentMigrateErr.message);
  }

  // Migrate payrolls table
  try {
    await sequelize.query(`ALTER TABLE payrolls DROP COLUMN IF EXISTS school_code CASCADE;`);
  } catch (_) {}
  try {
    await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize.query(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS salary FLOAT;`);
  } catch (_) {}

  // Migrate payslips table — add columns from new model that old table may lack
  try {
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS present_days INTEGER DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS absent_days INTEGER DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS base_gross_salary FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS hra FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS transport_allowance FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS other_allowance FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS professional_tax FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS tds_monthly FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS pf FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS overtime FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS extra_class_payment FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS statutory_deduction FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS leave_deduction FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS other_deduction FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS total_earnings FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS total_deductions FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS net_salary FLOAT DEFAULT 0;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS payment_date DATE;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS remarks TEXT;`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS payment_status VARCHAR(255) DEFAULT 'Pending';`);
    await sequelize.query(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP WITH TIME ZONE;`);
  } catch (_) {}

  // Scope ledger entries and accountant reports per academic year — these previously had
  // no year column at all, so dashboards/report lists aggregated across every year.
  try {
    await sequelize.query(`ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize.query(`ALTER TABLE accountant_reports ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
  } catch (_) {}

  // Scope admission_number uniqueness per academic year instead of globally —
  // promoting a student creates a new yearly row that reuses the same admission_number.
  try {
    await sequelize.query(`ALTER TABLE students DROP CONSTRAINT IF EXISTS students_admission_number_key;`);
    await sequelize.query(`DROP INDEX IF EXISTS students_admission_number;`);
    await sequelize.query(`DROP INDEX IF EXISTS students_admission_number_academic_year;`);
    // The composite unique index itself is (re)created by sequelize.sync() below, from the model's indexes array.
  } catch (admissionNumberMigrateErr) {
    console.error("Admission number uniqueness migration warning:", admissionNumberMigrateErr.message);
  }

  // Create unique indexes after sync (model doesn't define them to avoid sync conflicts)
  try {
    await sequelize.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS students_composite_unique ON students (school_id, "academicYearId", class_id, "sectionId", roll_number);`
    );
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS attendances_student_id_date ON attendances ("studentId", date);`
    );
    await sequelize.query(
      `ALTER TABLE reports ADD COLUMN IF NOT EXISTS data JSONB;`
    );
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS payments_student_id ON payments ("student_id");`
    );
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS payments_receipt_no ON payments (receipt_no);`
    );
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS payments_fee_type ON payments (fee_type);`
    );
    await sequelize.query(
      `ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS attachment VARCHAR(255);`
    );
  } catch (migrateErr) {
    console.error("Migration warning:", migrateErr.message);
  }

  // Migrate parent–student relationship from parents.students[] → Student.parentId → junction table
  try {
    const ParentStudentModel = models.ParentStudent;
    const StudentModel = models.Student;

    // 1. Migrate old parents.students[] array → Student.parentId (legacy)
    const [parentColExists] = await sequelize.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name='parents' AND column_name='students'`
    );
    if (parentColExists.length) {
      const ParentModel = models.Parent;
      const oldParents = await ParentModel.findAll({
        where: sequelize.where(
          sequelize.fn('array_length', sequelize.col('students'), 1),
          '>',
          0
        ),
        attributes: ['id', 'students'],
      });
      for (const p of oldParents) {
        if (p.students && p.students.length > 0) {
          await StudentModel.update(
            { parentId: p.id },
            { where: { id: { [Op.in]: p.students }, parentId: null } }
          );
        }
      }
      await sequelize.query(`ALTER TABLE parents DROP COLUMN IF EXISTS students;`);
      console.log("Migrated parents.students array → Student.parentId");
    }

    // 2. Populate junction table from existing Student.parentId
    const studentsWithParent = await StudentModel.findAll({
      where: { parentId: { [Op.ne]: null } },
      attributes: ['id', 'parentId'],
    });
    for (const s of studentsWithParent) {
      const existing = await ParentStudentModel.findOne({
        where: { parentId: s.parentId, studentId: s.id },
      });
      if (!existing) {
        await ParentStudentModel.create({ parentId: s.parentId, studentId: s.id });
      }
    }


    // 3. Link parents sharing the same father_email or mother_email to the same students
    const ParentModel = models.Parent;
    const linkedParents = await ParentModel.findAll({
      where: {
        [Op.or]: [
          { father_email: { [Op.ne]: null } },
          { mother_email: { [Op.ne]: null } },
        ],
      },
      attributes: ['id', 'father_email', 'mother_email', 'school_id'],
    });
    const emailGroups = {};
    for (const p of linkedParents) {
      const email = p.father_email || p.mother_email;
      if (!email) continue;
      if (!emailGroups[email]) emailGroups[email] = [];
      emailGroups[email].push(p);
    }
    for (const group of Object.values(emailGroups)) {
      if (group.length < 2) continue;
      const allParentIds = group.map(p => p.id);
      const linkedStudentIds = await ParentStudentModel.findAll({
        where: { parentId: { [Op.in]: allParentIds } },
        attributes: ['studentId'],
      });
      const studentIdSet = new Set(linkedStudentIds.map(r => r.studentId));
      if (studentIdSet.size === 0) continue;
      for (const parent of group) {
        for (const studentId of studentIdSet) {
          const exists = await ParentStudentModel.findOne({
            where: { parentId: parent.id, studentId },
          });
          if (!exists) {
            await ParentStudentModel.create({ parentId: parent.id, studentId });
          }
        }
      }
    }
  } catch (parentStudentMigrateErr) {
    console.error("Parent–student migration warning:", parentStudentMigrateErr.message);
  }

  // Exam Preparations table migration
  // ===========================
  try {
    const [epTableExists] = await sequelize.query(
      `SELECT 1 FROM information_schema.tables WHERE table_name='exam_preparations'`
    );
    if (!epTableExists.length) {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS exam_preparations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "exam_timetable_id" UUID NOT NULL,
          "subject_id" UUID NOT NULL,
          "class_id" UUID NOT NULL,
          "section_id" UUID NOT NULL,
          "teacher_id" UUID NOT NULL,
          "academicYearId" UUID NOT NULL,
          "school_id" UUID,
          syllabus_topics JSONB DEFAULT '[]',
          completed_topics JSONB DEFAULT '[]',
          status VARCHAR(20) DEFAULT 'PENDING',
          prep_start_date DATE,
          prep_end_date DATE,
          total_hours_planned FLOAT DEFAULT 0,
          total_hours_spent FLOAT DEFAULT 0,
          remarks TEXT,
          created_by UUID,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
          "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        );
      `);
      await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_ep_exam_timetable ON exam_preparations ("exam_timetable_id");`);
      await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_ep_class ON exam_preparations ("class_id");`);
      await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_ep_subject ON exam_preparations ("subject_id");`);
      await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_ep_teacher ON exam_preparations ("teacher_id");`);
      await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_ep_status ON exam_preparations (status);`);
      await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_ep_academic_year ON exam_preparations ("academicYearId");`);
    }
  } catch (epMigrateErr) {
    console.error("Exam preparation migration warning:", epMigrateErr.message);
  }

  // ===========================
  // Associations
  // ===========================
  const { Report, Section, Class, AcademicYear, Staff, Student, Parent, ParentStudent, Timetable, Subject, ExamsTimetable, Exam, Attendance, Homework, Leave, StudyMaterial, Mark, SchoolWorkingDay, StaffLeaveAllocation, Department, Designation, Payslip, Payroll, ExamPreparation } = models;

  Section.belongsTo(Class, { foreignKey: "classId", as: "class" });

  Timetable.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  Timetable.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  Timetable.belongsTo(Subject, { foreignKey: "subject_id", as: "subject" });
  Timetable.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher" });

  ExamsTimetable.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  ExamsTimetable.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  ExamsTimetable.belongsTo(Subject, { foreignKey: "subject_id", as: "subject" });
  ExamsTimetable.belongsTo(Exam, { foreignKey: "examnameid", as: "exam" });
  ExamsTimetable.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher" });
  
  Exam.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });
  
  Section.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });
  Section.belongsTo(Staff, { foreignKey: "classTeacherId", as: "classTeacher" });
  Section.hasMany(Student, { foreignKey: "sectionId", as: "students" });

  Leave.belongsTo(Staff, { foreignKey: "staff_id", as: "staff" });

  Payslip.belongsTo(Staff, { foreignKey: "staff_id", as: "staff" });
  Staff.hasMany(Payslip, { foreignKey: "staff_id", as: "payslips" });

  Payroll.belongsTo(Staff, { foreignKey: "staff_id", as: "staff" });
  Staff.hasMany(Payroll, { foreignKey: "staff_id", as: "payrolls" });

  Student.belongsTo(Section, { foreignKey: "sectionId", as: "sectionDetail" });
  Student.belongsTo(Class, { foreignKey: "class_id", as: "classDetail" });
  Student.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });

  Parent.belongsToMany(Student, { through: ParentStudent, foreignKey: "parentId", otherKey: "studentId", as: "students" });
  Student.belongsToMany(Parent, { through: ParentStudent, foreignKey: "studentId", otherKey: "parentId", as: "parents" });


  Subject.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  Subject.belongsTo(Section, { foreignKey: "sectionid", as: "section" });
  Subject.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher" });

  Attendance.belongsTo(Student, { foreignKey: "studentId", as: "student" });
  Attendance.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  Attendance.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  Attendance.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher" });
  Attendance.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });

  Homework.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  Homework.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  Homework.belongsTo(Subject, { foreignKey: "subject_id", as: "subject" });
  Homework.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher" });

  // Report Associations
  Report.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  Report.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  Report.belongsTo(AcademicYear, { foreignKey: "academic_year_id", as: "academicYear" });

  // Mark Associations
  Mark.belongsTo(Student, { foreignKey: "student_id", as: "student" });
  Mark.belongsTo(Exam, { foreignKey: "exam_id", as: "exam" });
  Mark.belongsTo(Subject, { foreignKey: "subject_id", as: "subject" });
  Mark.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  Mark.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  Mark.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });

  StudyMaterial.belongsTo(Class, { foreignKey: "class_id", as: "class", constraints: false });
  StudyMaterial.belongsTo(Section, { foreignKey: "section_id", as: "section", constraints: false });
  StudyMaterial.belongsTo(Subject, { foreignKey: "subject_id", as: "subject", constraints: false });
  StudyMaterial.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher", constraints: false });

  SchoolWorkingDay.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });

  Department.belongsTo(AcademicYear, { foreignKey: "academicYearId", as: "academicYear" });

  Staff.belongsTo(Department, { foreignKey: "department_id", as: "department" });
  Department.hasMany(Staff, { foreignKey: "department_id", as: "staffs" });

  Staff.belongsTo(Designation, { foreignKey: "designation_id", as: "designation" });
  Designation.hasMany(Staff, { foreignKey: "designation_id", as: "staffs" });

  // Exam Preparation associations
  ExamPreparation.belongsTo(ExamsTimetable, { foreignKey: "exam_timetable_id", as: "examTimetable" });
  ExamsTimetable.hasMany(ExamPreparation, { foreignKey: "exam_timetable_id", as: "preparations" });
  ExamPreparation.belongsTo(Subject, { foreignKey: "subject_id", as: "subject" });
  ExamPreparation.belongsTo(Class, { foreignKey: "class_id", as: "class" });
  ExamPreparation.belongsTo(Section, { foreignKey: "section_id", as: "section" });
  ExamPreparation.belongsTo(Staff, { foreignKey: "teacher_id", as: "teacher" });

  return models;
}


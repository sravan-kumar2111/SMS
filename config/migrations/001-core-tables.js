module.exports = {
  up: async ({ sequelize }) => {
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "studentId" VARCHAR(255);`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "studentName" VARCHAR(255);`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS reason TEXT;`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS section VARCHAR(255);`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS class_id UUID;`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS section_id UUID;`);
    await sequelize(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS teacher_id UUID;`);

    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "rollNumber" VARCHAR(255);`);
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "academicYear" VARCHAR(255);`);
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "examName" VARCHAR(255);`);
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "subjectName" VARCHAR(255);`);
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "class_id" UUID;`);
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "section_id" UUID;`);

    await sequelize(`ALTER TABLE students ADD COLUMN IF NOT EXISTS class VARCHAR(255);`);
    await sequelize(`ALTER TABLE students ADD COLUMN IF NOT EXISTS "class_id" UUID;`);
    await sequelize(`ALTER TABLE students ADD COLUMN IF NOT EXISTS parentnumber VARCHAR(255);`);
    await sequelize(`ALTER TABLE students ADD COLUMN IF NOT EXISTS "sectionId" UUID;`);
    await sequelize(`ALTER TABLE students ADD COLUMN IF NOT EXISTS "parentId" UUID;`);

    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS emp_number VARCHAR(255);`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS salary FLOAT;`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS bank_account_name VARCHAR(255);`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(255);`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS ifsc_code VARCHAR(255);`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS class_teacher_of VARCHAR(255);`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS subject_teacher_of TEXT;`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS otp VARCHAR(255);`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS otp_expiry TIMESTAMP;`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS last_login TIMESTAMP;`);

    await sequelize(`ALTER TABLE parents ADD COLUMN IF NOT EXISTS otp VARCHAR(255);`);
    await sequelize(`ALTER TABLE parents ADD COLUMN IF NOT EXISTS otp_expiry TIMESTAMP;`);
  },
  down: async () => {},
};

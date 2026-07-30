module.exports = {
  up: async ({ sequelize }) => {
    await sequelize(`ALTER TABLE students ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`DROP INDEX IF EXISTS "students_roll_number";`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE staffs ADD COLUMN IF NOT EXISTS department_id UUID;`);
    await sequelize(`ALTER TABLE classes ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE subjects ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    const [resExists] = await sequelize(
      `SELECT 1 FROM information_schema.tables WHERE table_name='results'`
    );
    if (resExists.length) {
      await sequelize(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    }
    await sequelize(`ALTER TABLE marks ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE homeworks ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE fee_transactions ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE leaves ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE staff_attendances ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE holidays ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);

    const [ttExists] = await sequelize(
      `SELECT 1 FROM information_schema.tables WHERE table_name='timetables'`
    );
    if (ttExists.length) {
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    }
  },
  down: async () => {},
};

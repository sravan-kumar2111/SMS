module.exports = {
  up: async ({ sequelize }) => {
    await sequelize(`ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS teacher_id UUID;`);
    await sequelize(`ALTER TABLE exams_timetables ALTER COLUMN teacher_id DROP NOT NULL;`);
    await sequelize(`ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS section_id UUID;`);
    await sequelize(`ALTER TABLE exams_timetables ADD COLUMN IF NOT EXISTS examnameid UUID;`);
    await sequelize(`ALTER TABLE exams_timetables DROP COLUMN IF EXISTS exam_name CASCADE;`);
    await sequelize(`ALTER TABLE exams_timetables DROP COLUMN IF EXISTS "academic_year" CASCADE;`);
    await sequelize(`ALTER TABLE exams_timetables DROP COLUMN IF EXISTS "school_code" CASCADE;`);
    await sequelize(`ALTER TABLE exams_timetables DROP COLUMN IF EXISTS subjectname CASCADE;`);
    await sequelize(`ALTER TABLE exams_timetables DROP COLUMN IF EXISTS classname CASCADE;`);
    await sequelize(`ALTER TABLE exams_timetables DROP COLUMN IF EXISTS sectionname CASCADE;`);

    const [ttExists] = await sequelize(
      `SELECT 1 FROM information_schema.tables WHERE table_name='timetables'`
    );
    if (ttExists.length) {
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS subjectname VARCHAR(255);`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS teachername VARCHAR(255);`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS period_no INTEGER;`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS time_sloat VARCHAR(255);`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "sectionName" VARCHAR(255);`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "lunch_start" TIME;`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS "lunch_end" TIME;`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS section_id UUID;`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS break_start TIME;`);
      await sequelize(`ALTER TABLE timetables ADD COLUMN IF NOT EXISTS break_end TIME;`);
    }

    await sequelize(`ALTER TABLE homeworks ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
    await sequelize(`ALTER TABLE homeworks ADD COLUMN IF NOT EXISTS "subjectName" VARCHAR(255);`);
    await sequelize(`ALTER TABLE homeworks ALTER COLUMN class_id DROP NOT NULL;`);
    await sequelize(`ALTER TABLE homeworks ALTER COLUMN subject_id DROP NOT NULL;`);

    await sequelize(`ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS title VARCHAR(255);`);
    await sequelize(`ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS description TEXT;`);
    await sequelize(`ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS section_id VARCHAR(255);`);
    await sequelize(`ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS teacher_id VARCHAR(255);`);
    await sequelize(`ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS upload_type VARCHAR(255);`);
    await sequelize(`ALTER TABLE study_materials DROP COLUMN IF EXISTS "className" CASCADE;`);
    await sequelize(`ALTER TABLE study_materials DROP COLUMN IF EXISTS "subjectName" CASCADE;`);
    await sequelize(`ALTER TABLE study_materials DROP COLUMN IF EXISTS section CASCADE;`);
    await sequelize(`ALTER TABLE study_materials DROP COLUMN IF EXISTS download CASCADE;`);
    await sequelize(`ALTER TABLE study_materials DROP COLUMN IF EXISTS open_link CASCADE;`);
    await sequelize(`ALTER TABLE study_materials DROP COLUMN IF EXISTS school_code CASCADE;`);

    await sequelize(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS "regarding_id" UUID;`);
    await sequelize(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS "regarding_type" VARCHAR(255);`);
    await sequelize(`ALTER TABLE complaints ADD COLUMN IF NOT EXISTS "subject" VARCHAR(255);`);
    await sequelize(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='complaints' AND column_name='complainant_id') THEN ALTER TABLE complaints DROP COLUMN "complainant_id"; END IF; END $$;`);
    await sequelize(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='complaints' AND column_name='complainant_type') THEN ALTER TABLE complaints DROP COLUMN "complainant_type"; END IF; END $$;`);
    await sequelize(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='complaints' AND column_name='title') THEN ALTER TABLE complaints DROP COLUMN "title"; END IF; END $$;`);
    await sequelize(`ALTER TABLE complaints ALTER COLUMN "category" TYPE VARCHAR(255) USING "category"::text;`);

    const [resExists] = await sequelize(
      `SELECT 1 FROM information_schema.tables WHERE table_name='results'`
    );
    if (resExists.length) {
      await sequelize(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "examName" VARCHAR(255);`);
      await sequelize(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "className" VARCHAR(255);`);
      await sequelize(`ALTER TABLE results ADD COLUMN IF NOT EXISTS "subjectName" VARCHAR(255);`);
    }
  },
  down: async () => {},
};

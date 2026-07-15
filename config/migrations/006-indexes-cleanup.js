module.exports = {
  up: async ({ sequelize }) => {
    const [{ exists }] = await sequelize(
      `SELECT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'staffs_phone_unique' AND relkind = 'i') AS exists;`,
      { type: "SELECT" }
    );
    if (!exists) {
      await sequelize(`
        WITH dupes AS (
          SELECT id, phone, ROW_NUMBER() OVER (
            PARTITION BY phone ORDER BY "createdAt" ASC, id ASC
          ) AS rn
          FROM staffs
          WHERE phone IS NOT NULL
        )
        UPDATE staffs
        SET phone = staffs.phone || '_dup_' || REPLACE(staffs.id::text, '-', '')
        FROM dupes
        WHERE staffs.id = dupes.id AND dupes.rn > 1;
      `);
      await sequelize(`CREATE UNIQUE INDEX IF NOT EXISTS staffs_phone_unique ON staffs (phone);`);
    }

    await sequelize(`CREATE UNIQUE INDEX IF NOT EXISTS staffs_emp_number_unique ON staffs (emp_number);`);
    await sequelize(`CREATE UNIQUE INDEX IF NOT EXISTS students_composite_unique ON students (school_id, "academicYearId", class_id, "sectionId", roll_number);`);
    await sequelize(`CREATE INDEX IF NOT EXISTS attendances_student_id_date ON attendances ("studentId", date);`);
    await sequelize(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS data JSONB;`);
    await sequelize(`CREATE INDEX IF NOT EXISTS payments_student_id ON payments ("student_id");`);
    await sequelize(`CREATE INDEX IF NOT EXISTS payments_receipt_no ON payments (receipt_no);`);
    await sequelize(`CREATE INDEX IF NOT EXISTS payments_fee_type ON payments (fee_type);`);
    await sequelize(`ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS attachment VARCHAR(255);`);

    await sequelize(`DROP TYPE IF EXISTS "enum_payments_payment_mode";`);
    await sequelize(`DROP TYPE IF EXISTS "enum_payments_fee_type";`);
  },
  down: async () => {},
};

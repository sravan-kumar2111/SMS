module.exports = {
  up: async ({ sequelize }) => {
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS school_code CASCADE;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS salary FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "pf_percentage" FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS hra FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "professional_tax" FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "transport_allowance" FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "tds_monthly" FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "other_allowance" FLOAT;`);
    await sequelize(`ALTER TABLE payrolls ADD COLUMN IF NOT EXISTS "effective_from" DATE;`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "month";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "year";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "base_salary";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "allowances";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "deductions";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "net_salary";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "payment_status";`);
    await sequelize(`ALTER TABLE payrolls DROP COLUMN IF EXISTS "payment_date";`);

    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS present_days INTEGER DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS absent_days INTEGER DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS base_gross_salary FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS hra FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS transport_allowance FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS other_allowance FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS professional_tax FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS tds_monthly FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS pf FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS overtime FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS extra_class_payment FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS statutory_deduction FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS leave_deduction FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS other_deduction FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS total_earnings FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS total_deductions FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS net_salary FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS payment_date DATE;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS remarks TEXT;`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS payment_status VARCHAR(255) DEFAULT 'Pending';`);
    await sequelize(`ALTER TABLE payslips ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP WITH TIME ZONE;`);
  },
  down: async () => {},
};

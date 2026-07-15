module.exports = {
  up: async ({ sequelize }) => {
    await sequelize(`ALTER TABLE classes ADD COLUMN IF NOT EXISTS "total_strength" INTEGER DEFAULT 0;`);
    await sequelize(`ALTER TABLE classes ADD COLUMN IF NOT EXISTS classteacherid UUID;`);
    await sequelize(`ALTER TABLE classes DROP COLUMN IF EXISTS academic_year;`);

    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS student_id UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS feehead_id UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS feeheadmapping_id UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS transportfee_id UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS class_id UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS section_id UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "studentId" UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "feeStructureId" UUID;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "concessionType" VARCHAR(255);`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "discountType" VARCHAR(255);`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "discountValue" FLOAT DEFAULT 0;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "effectiveFrom" DATE;`);
    await sequelize(`ALTER TABLE fee_concessions ADD COLUMN IF NOT EXISTS "effectiveUntil" DATE;`);

    await sequelize(`CREATE TABLE IF NOT EXISTS fee_head_masters (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "feeName" VARCHAR(255) NOT NULL,
      "displayOrder" INTEGER DEFAULT 0,
      description TEXT,
      status VARCHAR(20) DEFAULT 'ACTIVE',
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );`);

    await sequelize(`CREATE TABLE IF NOT EXISTS fee_structures (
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
    );`);
    await sequelize(`ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS "billingCycle" VARCHAR(255);`);

    await sequelize(`CREATE TABLE IF NOT EXISTS student_fee_assignments (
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
    );`);

    await sequelize(`ALTER TABLE transport_fees ADD COLUMN IF NOT EXISTS feehead_id UUID;`);
    await sequelize(`ALTER TABLE transport_fees ADD COLUMN IF NOT EXISTS "academicYearId" UUID;`);
    await sequelize(`ALTER TABLE leaves ALTER COLUMN leave_type TYPE VARCHAR(255);`);
    await sequelize(`ALTER TYPE "enum_fee_reminders_sentVia" ADD VALUE IF NOT EXISTS 'whatsapp';`);
  },
  down: async () => {},
};

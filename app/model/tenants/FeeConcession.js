const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FeeConcession",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      student_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      feehead_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      feeheadmapping_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      transportfee_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      concession_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      amount_type: {
        type: DataTypes.ENUM("fixed", "percentage"),
        allowNull: true,
        defaultValue: "fixed",
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: true,
        defaultValue: 0,
      },
      reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      effective_from: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      effective_until: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      studentId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      feeStructureId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      concessionType: {
        type: DataTypes.ENUM("SCHOLARSHIP", "SIBLING", "STAFF_CHILD", "SPECIAL"),
        allowNull: true,
      },
      discountType: {
        type: DataTypes.ENUM("PERCENTAGE", "FIXED"),
        allowNull: true,
      },
      discountValue: {
        type: DataTypes.FLOAT,
        allowNull: true,
        defaultValue: 0,
      },
      effectiveFrom: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      effectiveUntil: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
    },
    {
      tableName: "fee_concessions",
      timestamps: true,
    }
  );
};

const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StudentFeeAssignment",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      studentId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      feeStructureId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      originalAmount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      discountAmount: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      finalAmount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      paidAmount: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      dueAmount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("PENDING", "PARTIAL", "PAID"),
        defaultValue: "PENDING",
      },
    },
    {
      tableName: "student_fee_assignments",
      timestamps: true,
    }
  );
};

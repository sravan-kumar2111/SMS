const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FeeTransaction",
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
      feeHeadId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      paidAmount: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      dueDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      paymentDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      paymentMethod: {
        type: DataTypes.ENUM("cash", "bank_transfer", "online"),
        allowNull: true,
      },
      transactionId: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("pending", "partial", "paid", "overdue"),
        defaultValue: "pending",
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      academicYear: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      schoolCode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "fee_transactions",
      timestamps: true,
      indexes: [
        { fields: ["studentId"] },
        { fields: ["feeHeadId"] },
        { fields: ["schoolCode"] },
      ],
    }
  );
};

const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Payment",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      student_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      fee_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      fee_reference_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      feehead_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      total_fee: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      amount_received: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      total_paid: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      balance_amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      payment_mode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      reference_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      receipt_no: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      payment_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "payments",
      timestamps: true,
    }
  );
};

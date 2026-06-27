const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "RecordFeePayment",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      student_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      payment_mode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      topay: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      receipt_no: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      transaction_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      payment_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
    },
    {
      tableName: "record_fee_payments",
      timestamps: true,
      indexes: [
        { fields: ["student_id"] },
        { fields: ["receipt_no"] },
        { fields: ["class_id", "section_id"] },
      ],
    }
  );
};

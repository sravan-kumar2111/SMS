const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Receipt",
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
      feeHead: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      paymentMode: {
        type: DataTypes.ENUM("UPI", "CASH", "CHEQUE", "ONLINE"),
        allowNull: false,
      },
      period: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      paymentDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      receiptNo: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
    },
    {
      tableName: "receipts",
      timestamps: true,
      indexes: [
        { fields: ["studentId"] },
        { fields: ["receiptNo"] },
      ],
    }
  );
};

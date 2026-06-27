const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "PettyCash",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      description: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      category: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      authorizedBy: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      receipt: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "petty_cash_entries",
      timestamps: true,
      indexes: [
        { fields: ["date"] },
        { fields: ["category"] },
      ],
    }
  );
};

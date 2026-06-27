const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "FeeTransportSlab",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      fromkm: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      tokm: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      monthlyfee: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      annuallyfee: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
    },
    {
      tableName: "fee_transport_slabs",
      timestamps: true,
    }
  );
};

const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "TransportFee",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      feehead_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      slab_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      from_km: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      to_km: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      student_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      monthly_fee: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      annual_fee: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "transport_fees",
      timestamps: true,
    }
  );
};

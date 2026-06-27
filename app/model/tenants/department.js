const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Department",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      departmentName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
    },
    {
      tableName: "departments",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["departmentName", "academicYearId"],
        },
      ],
    }
  );
};

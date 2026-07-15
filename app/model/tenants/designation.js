const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Designation",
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
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
    },
    {
      tableName: "designations",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["name", "academicYearId"],
        },
      ],
    }
  );
};

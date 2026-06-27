const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Section",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      sectionName: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      classTeacherId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      classId: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      totalStrength: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      tableName: "sections",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["sectionName", "classId", "academicYearId"],
        },
      ],
    }
  );
};

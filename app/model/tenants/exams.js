const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("Exam", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    exam_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    academicYearId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  }, {
    tableName: "exams",
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ["exam_name", "academicYearId"],
      },
    ],
  });
};

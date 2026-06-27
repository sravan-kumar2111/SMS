const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define("Subject", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    subject_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    class_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    teacher_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    academicYearId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    sectionid: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  }, {
    tableName: "subjects",
    timestamps: true,
  });
};

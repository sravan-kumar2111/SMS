const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "StudyMaterial",
    {
      id: {
        type: DataTypes.STRING,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      class_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      section_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      subject_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      teacher_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      title: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      upload_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      upload_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      pdf: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "study_materials",
      timestamps: true,
      indexes: [
        {
          fields: ["class_id"],
        },
        {
          fields: ["subject_id"],
        },
      ],
    }
  );
};

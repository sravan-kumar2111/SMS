const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Homework",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      class_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      section_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      subject_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      teacher_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      submission_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      attachments: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: true,
      },

      is_published: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "homeworks",
      timestamps: true,
      indexes: [
        {
          fields: ["class_id"],
        },
      ],
    }
  );
};
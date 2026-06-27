const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "HomeworkSubmission",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      homework_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      student_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },

      submission_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      attachments: {
        type: DataTypes.JSON,
        defaultValue: [],
      },

      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      status: {
        type: DataTypes.ENUM("submitted", "reviewed"),
        defaultValue: "submitted",
      },
    },
    {
      tableName: "homework_submissions",
      timestamps: true,
      indexes: [
        {
          fields: ["homework_id"],
        },
        {
          fields: ["student_id"],
        },
        {
          unique: true,
          fields: ["homework_id", "student_id"],
        },
      ],
    }
  );
};

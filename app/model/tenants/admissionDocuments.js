const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "AdmissionDocument",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      admission_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      student_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      original_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      stored_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      file_path: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      file_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      file_size: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      document_type: {
        type: DataTypes.ENUM("aadhar", "date_of_birth_certificate", "tc", "other"),
        allowNull: true,
      },
    },
    {
      tableName: "admission_documents",
      timestamps: true,
      indexes: [
        {
          fields: ["admission_id"],
        },
        {
          fields: ["student_id"],
        },
      ],
    }
  );
};

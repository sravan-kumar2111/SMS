const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Student",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      first_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      last_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      gender: {
        type: DataTypes.ENUM("male", "female", "other"),
        allowNull: false,
      },
      date_of_birth: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      blood_group: {
        type: DataTypes.ENUM("A+","A-","B+","B-","AB+","AB-","O+","O-"),
        allowNull: true,
      },
      address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      photo: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      class_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      sectionId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      roll_number: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      admission_number: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: true,
      },
      admission_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("active", "inactive", "graduated"),
        defaultValue: "active",
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      school_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      parentId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
    },
    {
      tableName: "students",
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["admission_number"],
        },
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};

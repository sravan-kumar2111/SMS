const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "Admission",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      parent_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      class: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      phone: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING,
        validate: { isEmail: true },
        allowNull: true,
      },

      enquire_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      enquire_source: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      student_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      referred_by: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      date_of_birth: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      status: {
        type: DataTypes.ENUM("enquiry", "interview", "docs_verification", "confirmed", "declined"),
        defaultValue: "enquiry",
        allowNull: false,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "enquiries",
      timestamps: true,
      indexes: [
        {
          fields: ["school_code"],
        },
      ],
    }
  );
};
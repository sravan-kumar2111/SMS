const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "ConfirmAdmission",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      student_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      parent: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      class: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      adm_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      annual_fee: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },

      enquire_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      section: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      roll_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      first_day_of_school: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },

      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: "confirm_admissions",
      timestamps: true,
      indexes: [
        {
          fields: ["school_code"],
        },
        {
          fields: ["class"],
        },
      ],
    }
  );
};

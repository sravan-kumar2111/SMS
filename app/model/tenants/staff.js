const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Staff = sequelize.define(
    "Staff",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
     school_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
      },

      email: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      phone: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      emp_number: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      // 🔹 Professional Info
      qualification: {
        type: DataTypes.STRING,
      },

      salary: {
        type: DataTypes.FLOAT,
      },

      bank_account_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      bank_account_number: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      ifsc_code: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      // 🔹 Dates
      date_of_birth: {
        type: DataTypes.DATEONLY,
      },

      date_of_join: {
        type: DataTypes.DATEONLY,
      },

      // ✅ OTP fields
      otp: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      otp_expiry: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      // ✅ status tracking
      status: {
        type: DataTypes.STRING,
        defaultValue: "inactive",
      },

      // ✅ verification
      is_verified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      // ✅ login tracking
      is_logged_in: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },

      role: {
        type: DataTypes.STRING,
        defaultValue: "Staff",
      },

      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      school_code: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      department_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      designation_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },

      last_login: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: "staffs",
      timestamps: true,
      indexes: [
        {
          fields: ["school_code"],
        },
      ],
    }
  );

  return Staff;
};
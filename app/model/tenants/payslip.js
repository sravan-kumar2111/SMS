const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Payslip = sequelize.define(
    "Payslip",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      staff_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      month: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1, max: 12 },
      },
      year: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      present_days: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      absent_days: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      base_gross_salary: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      hra: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      transport_allowance: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      other_allowance: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      professional_tax: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      tds_monthly: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      pf: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      bonus: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      overtime: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      extra_class_payment: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      statutory_deduction: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      leave_deduction: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      other_deduction: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      total_earnings: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      total_deductions: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      net_salary: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      payment_method: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      payment_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      payment_status: {
        type: DataTypes.STRING,
        defaultValue: "Pending",
      },
    },
    {
      tableName: "payslips",
      timestamps: true,
      paranoid: true,
      indexes: [
        {
          unique: true,
          fields: ["staff_id", "month", "year"],
        },
        {
          fields: ["staff_id"],
        },
        {
          fields: ["month", "year"],
        },
        {
          fields: ["payment_status"],
        },
      ],
    }
  );

  return Payslip;
};

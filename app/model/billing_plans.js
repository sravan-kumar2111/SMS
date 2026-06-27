module.exports = (sequelize, DataTypes) => {
  const BillingPlans = sequelize.define(
    "BillingPlans",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      School: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      Amount: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      PaymentDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      PaymentMode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      Description: {
        type: DataTypes.TEXT,
      },
    },
    {
      tableName: "billing_plans",
      freezeTableName: true,
      timestamps: true,
    }
  );

  return BillingPlans;
};

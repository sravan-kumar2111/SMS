module.exports = (sequelize, DataTypes) => {
  const SchoolSubscription = sequelize.define(
    "SchoolSubscription",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        defaultValue: "Unnamed Plan",
      },
      annualPrice: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      monthlyPrice: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      studentLimit: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      pilotFee: {
        type: DataTypes.FLOAT,
        defaultValue: 0,
      },
      type: {
        type: DataTypes.STRING,
        defaultValue: "subscription",
      },
      billingCycle: {
        type: DataTypes.ENUM("MONTHLY", "ANNUAL", "PILOT"),
        defaultValue: "MONTHLY",
      },
      featureFlags: {
        type: DataTypes.JSONB,
        defaultValue: {
          attendance: false,
          feeManagement: false,
          reports: false,
          broadcast: false,
          admission: false,
          parentApp: false,
          onlinePayment: false,
        },
      },
    },
    {
      tableName: "school_subscriptions",
      freezeTableName: true,
      timestamps: true,
    }
  );

  return SchoolSubscription;
};

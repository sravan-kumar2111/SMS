module.exports = (sequelize, DataTypes) => {
  const SubscriptionPayment = sequelize.define(
    "SubscriptionPayment",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      amount: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      schoolId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      paymentDate: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      paymentMode: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      razorpayPaymentId: {
        type: DataTypes.STRING,
      },
      description: {
        type: DataTypes.TEXT,
      },
      renewed: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      status: {
        type: DataTypes.STRING,
        defaultValue: "completed",
      },
      planName: {
        type: DataTypes.STRING,
      },
      billingCycle: {
        type: DataTypes.STRING,
      },
    },
    {
      tableName: "subscription_payments",
      freezeTableName: true,
      timestamps: true,
    }
  );

  return SubscriptionPayment;
};

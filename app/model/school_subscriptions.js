module.exports = (sequelize, DataTypes) => {
  const SchoolSubscription = sequelize.define(
    "SchoolSubscription",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      Name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      Number: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      City: {
        type: DataTypes.STRING,
      },
      Email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      State: {
        type: DataTypes.STRING,
      },
      Board: {
        type: DataTypes.STRING,
      },
      Pincode: {
        type: DataTypes.STRING,
      },
      Establishedyear: {
        type: DataTypes.INTEGER,
      },
      Address: {
        type: DataTypes.TEXT,
      },
      Whatsappnumber: {
        type: DataTypes.STRING,
      },
      Chooseplan: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      Billingcycle: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      Paymentmod: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      Gstnumber: {
        type: DataTypes.STRING,
      },
      Status: {
        type: DataTypes.STRING,
        defaultValue: "active",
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

module.exports = (sequelize, DataTypes) => {
  const SuperAdmin = sequelize.define(
    "SuperAdmin",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      adminname: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      phone: {
        type: DataTypes.STRING,
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      otp: {
        type: DataTypes.STRING,
      },
      otp_expiry: {
        type: DataTypes.DATE,
      },
    },
    {
      tableName: "super_admins",
      freezeTableName: true,
      timestamps: true,
    }
  );

  return SuperAdmin;
};

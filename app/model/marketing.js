module.exports = (sequelize, DataTypes) => {
  const Marketing = sequelize.define("marketing", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    email: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    role: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    phone: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    whatsapp_number: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    date_of_join: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    closing_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    status: {
      type: DataTypes.STRING,
      defaultValue: "active",
    },
  }, {
    tableName: "marketing_team",
    timestamps: true,
  });

  return Marketing;
};

 // models/subscriptions.js
module.exports = (sequelize, DataTypes) => {
  const Subscriptions = sequelize.define(
    "Subscriptions",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organization_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "organizations",
          key: "id",
        },
        onDelete: "CASCADE",
      },
      plan_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "plans",
          key: "id",
        },
        onDelete: "CASCADE",
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "active", // can be 'active', 'inactive', 'canceled', etc.
      },
      current_period_start: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      current_period_end: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "subscriptions",
      timestamps: false,
      underscored: true,
    }
  );

  return Subscriptions;
};

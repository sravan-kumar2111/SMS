module.exports = (sequelize, DataTypes) => {
  const MarketingTarget = sequelize.define(
    "MarketingTarget",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      marketing_id: {
        type: DataTypes.UUID,
        allowNull: false,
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
      visit_target: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      lead_target: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      admission_target: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      revenue_target: {
        type: DataTypes.FLOAT,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      tableName: "marketing_targets",
      freezeTableName: true,
      timestamps: true,
      indexes: [
        {
          unique: true,
          fields: ["marketing_id", "month", "year"],
        },
      ],
    }
  );

  return MarketingTarget;
};

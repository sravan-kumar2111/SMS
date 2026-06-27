  // models/plans.js
module.exports = (sequelize, DataTypes) => {
  const Plans = sequelize.define(
    "Plans",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      code: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true, // e.g., "BASIC", "PRO", "ENTERPRISE"
      },
      features: {
        type: DataTypes.JSONB, // Store plan features like {"users": 10, "storage": "100GB"}
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "plans",
      timestamps: false,
      underscored: true,
    }
  );

 
  return Plans;
};

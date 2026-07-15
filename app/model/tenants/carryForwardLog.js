const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "CarryForwardLog",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organization_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      fromAcademicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      toAcademicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      startedBy: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      startedAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      completedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("in_progress", "completed", "failed"),
        defaultValue: "in_progress",
      },
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      summary: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
    },
    {
      tableName: "carry_forward_logs",
      timestamps: true,
    }
  );
};

const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  return sequelize.define(
    "SchoolWorkingDay",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      selected_days: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      start_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      end_time: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      no_of_periods: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      duration_of_period: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      academicYearId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
    },
    {
      tableName: "school_working_days",
      timestamps: true,
    }
  );
};

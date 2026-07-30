module.exports = (sequelize, DataTypes) => {
  const MarketingVisit = sequelize.define(
    "MarketingVisit",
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
      school_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      visit_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      contact_person: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "marketing_visits",
      freezeTableName: true,
      timestamps: true,
      indexes: [
        {
          fields: ["marketing_id", "visit_date"],
        },
      ],
    }
  );

  return MarketingVisit;
};

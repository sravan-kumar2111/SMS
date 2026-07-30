module.exports = (sequelize, DataTypes) => {
  const MarketingLead = sequelize.define(
    "MarketingLead",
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
      student_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      parent_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      mobile_number: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      interested_class: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      school_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      source: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("New", "Follow Up", "Admission", "Rejected"),
        defaultValue: "New",
      },
      admission_amount: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
    },
    {
      tableName: "marketing_leads",
      freezeTableName: true,
      timestamps: true,
      indexes: [
        {
          fields: ["marketing_id", "status"],
        },
      ],
    }
  );

  return MarketingLead;
};

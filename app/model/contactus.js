module.exports = (sequelize, DataTypes) => {
  const ContactUs = sequelize.define(
    "ContactUs",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },

      firstName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },

      lastName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
          isEmail: true,
        },
      },

      company: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      teamSize: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      jobTitle: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      phone: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      industry: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      message: {
        type: DataTypes.TEXT, // 👈 better for long messages
        allowNull: false,
      },

      interestedIn: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: false,
      },

      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: "contact_us", // 👈 Correct DB table naming
      timestamps: true,        // created_at & updated_at
      underscored: true,       // snake_case columns
      paranoid: true,          // deleted_at is used for soft delete
    }
  );

  return ContactUs;
};

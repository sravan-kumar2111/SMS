module.exports = (sequelize, DataTypes) => {
  const Demo = sequelize.define(
    'Demo',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      firstName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      lastName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
          isEmail: true,
        },
      },
      company: {
        type: DataTypes.STRING,
        allowNull: false,
        },
        organizationSize:{
            type:DataTypes.STRING,
            allowNull:false,
        },
      country: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      challenges: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'demos', // 👈 Ensures table name is pluralized properly
      timestamps: true,           // 👈 Enables createdAt and updatedAt
      underscored: true,          // 👈 Converts camelCase → snake_case (created_at, updated_at)
      paranoid: true,             // 👈 Enables soft deletes using deleted_at
    }
  );

  return Demo;
};

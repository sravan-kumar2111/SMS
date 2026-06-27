module.exports = (sequelize, DataTypes) => {
  const School = sequelize.define(
    'schools',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      school_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING,
      },

      phone: {
        type: DataTypes.STRING,
      },

      city: {
        type: DataTypes.STRING,
      },

      state: {
        type: DataTypes.STRING,
      },

      pincode: {
        type: DataTypes.STRING,
      },

      board: {
        type: DataTypes.STRING,
      },

      address: {
        type: DataTypes.STRING,
      },

      whatsappNumber: {   // ✅ corrected naming
        type: DataTypes.STRING,
      },

      name: {
        type: DataTypes.STRING,
      },

      image: {
        type: DataTypes.STRING,
      },

      website: {
        type: DataTypes.STRING,
      },

      logo: {
        type: DataTypes.STRING,
      },

      PrincipalName: {
        type: DataTypes.STRING,
      },

      establishedYear: {
        type: DataTypes.INTEGER,
      },

      totalSchoolstrength: {
        type: DataTypes.INTEGER,
      },


      // 🔥 IMPORTANT FIELDS
      db_name: {
        type: DataTypes.STRING,
        unique: true,
      },

      school_code: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
      },
    },
    {
      tableName: "schools",   // ✅ must match DB
      freezeTableName: true,  // ✅ prevents pluralization
      timestamps: true,
    }
  );

  return School;  // ✅ VERY IMPORTANT
};
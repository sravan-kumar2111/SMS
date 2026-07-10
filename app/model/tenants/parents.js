module.exports = (sequelize, DataTypes) => {
  return sequelize.define("Parent", {

    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },

    father_name: {
      type: DataTypes.STRING,
      allowNull: true
    },

    mother_name: {
      type: DataTypes.STRING,
      allowNull: true
    },

    father_occupation: {
      type: DataTypes.STRING,
      allowNull: true
    },

    mother_occupation: {
      type: DataTypes.STRING,
      allowNull: true
    },

    father_email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: { isEmail: true }
    },

    mother_email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: { isEmail: true }
    },

    father_phone: {
      type: DataTypes.STRING,
      allowNull: true
    },

    mother_phone: {
      type: DataTypes.STRING,
      allowNull: true
    },

    address: {
      type: DataTypes.TEXT,
      allowNull: true
    },

    father_image: {
      type: DataTypes.STRING,
      allowNull: true
    },

    mother_image: {
      type: DataTypes.STRING,
      allowNull: true
    },

    school_id: {
      type: DataTypes.STRING,
      allowNull: false
    },

    otp: {
      type: DataTypes.STRING,
      allowNull: true
    },

    otp_expiry: {
      type: DataTypes.DATE,
      allowNull: true
    },

    status: {
      type: DataTypes.ENUM("inactive", "active"),
      defaultValue: "active"
    }

  }, {
    tableName: "parents",
    timestamps: true
  });
};
 
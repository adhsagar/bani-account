const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Account = sequelize.define('accounts', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    type: {
      type: DataTypes.ENUM('asset', 'liability', 'income', 'expense', 'equity'),
      allowNull: false
    },
    parent_id: {
      type: DataTypes.INTEGER,
      references: { model: 'accounts', key: 'id' }
    },
    description: {
      type: DataTypes.STRING(255)
    },
    active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    system_account: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'System accounts cannot be deleted'
    }
  });

  return Account;
};

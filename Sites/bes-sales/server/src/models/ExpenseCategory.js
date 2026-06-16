const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ExpenseCategory = sequelize.define('expense_categories', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true
    },
    account_id: {
      type: DataTypes.INTEGER,
      references: { model: 'accounts', key: 'id' },
      comment: 'Link to chart of accounts expense account'
    },
    active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  });

  return ExpenseCategory;
};

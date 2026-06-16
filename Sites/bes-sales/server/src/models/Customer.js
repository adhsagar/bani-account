const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Customer = sequelize.define('customers', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    phone: {
      type: DataTypes.STRING(20)
    },
    email: {
      type: DataTypes.STRING(150),
      comment: 'Customer email for account statements'
    },
    address: {
      type: DataTypes.STRING(255)
    },
    institution: {
      type: DataTypes.STRING(100)
    },
    type: {
      type: DataTypes.ENUM('walk_in', 'regular', 'student', 'teacher', 'school', 'college', 'office', 'organization', 'other'),
      defaultValue: 'regular'
    },
    opening_balance: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00,
      comment: 'Starting receivable balance'
    },
    current_balance: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00,
      comment: 'Running receivable balance (positive = customer owes shop)'
    },
    credit_limit: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'Max credit allowed'
    },
    active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    notes: {
      type: DataTypes.TEXT
    }
  });

  return Customer;
};

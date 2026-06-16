const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Supplier = sequelize.define('suppliers', {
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
    address: {
      type: DataTypes.STRING(255)
    },
    type: {
      type: DataTypes.ENUM('book_supplier', 'stationery_wholesaler', 'paper_supplier', 'printing_material', 'binding_material', 'maintenance', 'service_provider', 'other'),
      defaultValue: 'other'
    },
    opening_balance: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00,
      comment: 'Starting payable balance'
    },
    current_balance: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00,
      comment: 'Running payable balance (positive = shop owes supplier)'
    },
    active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    notes: {
      type: DataTypes.TEXT
    }
  });

  return Supplier;
};

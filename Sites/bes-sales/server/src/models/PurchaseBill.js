const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PurchaseBill = sequelize.define('purchase_bills', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    supplier_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'suppliers', key: 'id' }
    },
    transaction_id: {
      type: DataTypes.INTEGER,
      references: { model: 'transactions', key: 'id' }
    },
    bill_number: {
      type: DataTypes.STRING(50)
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    bill_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false
    },
    paid_amount: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00
    },
    due_amount: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00
    },
    payment_method: {
      type: DataTypes.STRING(20)
    },
    payment_account: {
      type: DataTypes.STRING(50)
    },
    due_date: {
      type: DataTypes.DATEONLY
    },
    bill_attachment: {
      type: DataTypes.STRING(255),
      comment: 'File path to uploaded bill image'
    },
    status: {
      type: DataTypes.ENUM('pending', 'partial', 'paid', 'void'),
      defaultValue: 'pending'
    },
    remarks: {
      type: DataTypes.TEXT
    }
  });

  return PurchaseBill;
};

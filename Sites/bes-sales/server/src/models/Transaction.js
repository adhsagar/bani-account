const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Transaction = sequelize.define('transactions', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    daily_period_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'daily_periods', key: 'id' }
    },
    type: {
      type: DataTypes.ENUM(
        'cash_shop_sale',
        'online_shop_sale',
        'credit_shop_sale',
        'customer_payment',
        'cash_exchange_no_charge',
        'cash_exchange_with_charge',
        'esewa_load',
        'mobile_recharge',
        'failed_recharge_or_load',
        'cash_deposit',
        'fonepay_settlement',
        'purchase_bill',
        'supplier_payment',
        'expense',
        'owner_capital_added',
        'owner_withdrawal',
        'used_book_seller_credit',
        'customer_payout'
      ),
      allowNull: false
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      comment: 'Primary amount of the transaction'
    },
    secondary_amount: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'For split transactions: fee, cash given, load amount, etc.'
    },
    fee_amount: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'Service fee/commission when applicable'
    },
    payment_method: {
      type: DataTypes.ENUM('cash', 'fonepay', 'esewa', 'khalti', 'nepalpay', 'bank', 'sahakari', 'credit'),
      defaultValue: 'cash'
    },
    payment_account: {
      type: DataTypes.STRING(50),
      comment: 'Specific account name for the payment'
    },
    customer_id: {
      type: DataTypes.INTEGER,
      references: { model: 'customers', key: 'id' }
    },
    supplier_id: {
      type: DataTypes.INTEGER,
      references: { model: 'suppliers', key: 'id' }
    },
    journal_entry_id: {
      type: DataTypes.INTEGER,
      references: { model: 'journal_entries', key: 'id' }
    },
    reference: {
      type: DataTypes.STRING(100),
      comment: 'External reference number (receipt, fonepay ref, etc.)'
    },
    remarks: {
      type: DataTypes.TEXT
    },
    status: {
      type: DataTypes.ENUM('active', 'void', 'failed'),
      defaultValue: 'active'
    },
    created_by: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    voided_by: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    voided_at: {
      type: DataTypes.DATE
    },
    void_reason: {
      type: DataTypes.TEXT
    }
  });

  return Transaction;
};

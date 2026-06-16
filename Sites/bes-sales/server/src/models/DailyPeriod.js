const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const DailyPeriod = sequelize.define('daily_periods', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      unique: true
    },
    opening_cash: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false
    },
    previous_closing_cash: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'Previous day closing cash for mismatch detection'
    },
    expected_cash: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'Calculated: opening + cash_in - cash_out'
    },
    actual_cash: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'From denomination count'
    },
    difference: {
      type: DataTypes.DECIMAL(12, 2),
      comment: 'actual - expected'
    },
    mismatch_reason: {
      type: DataTypes.TEXT
    },
    opening_mismatch_reason: {
      type: DataTypes.TEXT,
      comment: 'If opening cash != previous closing'
    },
    status: {
      type: DataTypes.ENUM('open', 'closed', 'reopened'),
      defaultValue: 'open'
    },
    opened_by: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    closed_by: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    reopened_by: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    reopen_reason: {
      type: DataTypes.TEXT
    },
    closed_at: {
      type: DataTypes.DATE
    },
    reopened_at: {
      type: DataTypes.DATE
    },
    fonepay_total: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: 0,
      comment: 'Total Fonepay collected for the day — editable at any time'
    },
    cash_total: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: 0,
      comment: 'Actual cash in hand at closing — lump sum entry'
    },
    remarks: {
      type: DataTypes.TEXT
    }
  });

  return DailyPeriod;
};

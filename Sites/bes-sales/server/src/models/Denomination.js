const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Denomination = sequelize.define('denominations', {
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
    denomination: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'Note value: 5, 10, 20, 50, 100, 500, 1000'
    },
    count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    total: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00,
      comment: 'denomination × count'
    }
  });

  return Denomination;
};

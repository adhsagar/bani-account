const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const JournalLine = sequelize.define('journal_lines', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    journal_entry_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'journal_entries', key: 'id' }
    },
    account_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'accounts', key: 'id' }
    },
    debit: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00
    },
    credit: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00
    }
  });

  return JournalLine;
};

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const JournalEntry = sequelize.define('journal_entries', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    reference: {
      type: DataTypes.STRING(50),
      comment: 'Auto-generated reference number: JE-YYYYMMDD-XXXX'
    },
    narration: {
      type: DataTypes.STRING(500),
      allowNull: false
    },
    transaction_type: {
      type: DataTypes.STRING(50),
      allowNull: false,
      comment: 'Maps to transaction_catalog keys'
    },
    created_by: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    voided: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    voided_at: {
      type: DataTypes.DATE
    },
    void_reason: {
      type: DataTypes.STRING(500)
    }
  });

  return JournalEntry;
};

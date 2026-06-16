const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AuditLog = sequelize.define('audit_logs', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    action_type: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    module: {
      type: DataTypes.STRING(50)
    },
    record_id: {
      type: DataTypes.INTEGER
    },
    affected_name: {
      type: DataTypes.STRING(255)
    },
    old_value: {
      type: DataTypes.JSON
    },
    new_value: {
      type: DataTypes.JSON
    },
    reason: {
      type: DataTypes.TEXT
    },
    ip_address: {
      type: DataTypes.STRING(45)
    },
    user_agent: {
      type: DataTypes.STRING(255)
    },
    is_undone: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    undone_by: {
      type: DataTypes.INTEGER
    },
    undone_at: {
      type: DataTypes.DATE
    }
  });

  return AuditLog;
};

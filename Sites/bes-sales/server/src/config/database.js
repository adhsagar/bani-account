require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });

function envOrDefault(key, fallback) {
  return Object.prototype.hasOwnProperty.call(process.env, key)
    ? process.env[key]
    : fallback;
}

module.exports = {
  host: envOrDefault('DB_HOST', 'localhost'),
  port: parseInt(envOrDefault('DB_PORT', '3306'), 10),
  database: envOrDefault('DB_NAME', 'bani_edu_store'),
  username: envOrDefault('DB_USER', 'root'),
  password: envOrDefault('DB_PASSWORD', ''),
  dialect: 'mysql',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true
  },
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
};

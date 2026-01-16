const { Sequelize } = require('sequelize');
require('dotenv').config();

function getDbName() {
  const base = process.env.DB_NAME || 'database';
  if (process.env.NODE_ENV === 'test') {
    const worker = process.env.JEST_WORKER_ID || process.env.TEST_WORKER_ID;
    if (worker) return `${base}_test_${worker}`;
    return `${base}_test`;
  }
  return base;
}

const dbName = getDbName();

let sequelize;

if (process.env.DATABASE_URL) {
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    logging: false,
  });
} else {
  sequelize = new Sequelize(dbName, process.env.DB_USER || '', process.env.DB_PASS || '', {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    dialect: process.env.DB_DIALECT || 'postgres',
    logging: false,
  });
}

module.exports = sequelize;

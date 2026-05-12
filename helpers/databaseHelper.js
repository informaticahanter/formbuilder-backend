// Helper para determinar si estamos en modo PostgreSQL
require('dotenv').config();

const isPostgres = process.env.USE_POSTGRES === 'postgres';

module.exports = {
  isPostgres,
  checkPostgresMode: () => process.env.USE_POSTGRES === 'postgres',
  getDatabaseConfig: () => ({
    isPostgres,
    useMongoDB: process.env.USE_POSTGRES !== 'postgres'
  })
};

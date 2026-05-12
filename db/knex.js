const knex = require('knex');
const config = require('../knexfile');

const environment = process.env.NODE_ENV || 'development';
const db = knex(config[environment]);

// Manejo de errores de conexión
db.on('query', (query) => {
  if (process.env.NODE_ENV === 'development') {
    console.log('Query:', query.sql);
  }
});

db.on('query-error', (error, query) => {
  console.error('Query error:', error.message);
  console.error('SQL:', query.sql);
});

module.exports = db;

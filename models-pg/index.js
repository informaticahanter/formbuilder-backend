// models-pg/index.js - Exporta todos los modelos PostgreSQL
const db = require('../db/knex');

// Importar modelos
const Empresa = require('./Empresa');
const User = require('./User');
const Plan = require('./Plan');
const Formulario = require('./Formulario');
const Respuesta = require('./Respuesta');
const Pago = require('./Pago');
const Grupo = require('./Grupo');
const Cupon = require('./Cupon');

module.exports = {
  db,
  Empresa,
  User,
  Plan,
  Formulario,
  Respuesta,
  Pago,
  Grupo,
  Cupon
};

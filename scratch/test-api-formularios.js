const express = require('express');
const request = require('supertest');
const db = require('../db/knex');

// We can just query Knex and print what obtaining formularios would do.
async function run() {
  try {
    const { obtenerFormularios } = require('../controllers/formController');
    
    // Simulate req and res
    const req = {
      query: { esPlantilla: 'true' },
      user: {
        id: 28,
        email: 'super@sistema.com',
        rol: 'superadmin',
        empresaId: 'SISTEMA_GLOBAL'
      }
    };
    
    const res = {
      json: function(data) {
        console.log('API Response:');
        console.log(JSON.stringify(data, null, 2));
      },
      status: function(code) {
        console.log('Status code:', code);
        return this;
      }
    };

    await obtenerFormularios(req, res);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();

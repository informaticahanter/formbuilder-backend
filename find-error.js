/**
 * Encontrar el origen del error "Illegal arguments: string, undefined"
 */

require('dotenv').config();

// Monkey patch console para capturar logs del servidor
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

const logs = [];
console.log = function(...args) {
  logs.push({ type: 'log', message: args.join(' ') });
  originalConsoleLog.apply(console, args);
};

console.error = function(...args) {
  logs.push({ type: 'error', message: args.join(' ') });
  originalConsoleError.apply(console, args);
};

// Importar el controller y simular el request exacto

async function findError() {
  try {
    console.log('🔍 Buscando origen del error...\n');

    // Simular request
    const mockReq = {
      body: {
        email: 'gerente@demo-empresa.com',
        password: 'admin123'
      }
    };

    const mockRes = {
      status: function(code) {
        console.log(`Response status: ${code}`);
        return this;
      },
      json: function(data) {
        console.log('Response json:', JSON.stringify(data, null, 2));
        return this;
      }
    };

    // Importar y ejecutar el controller
    const authController = require('./controllers/authController');
    
    console.log('Ejecutando authController.login...');
    await authController.login(mockReq, mockRes);

    console.log('\n📋 Logs capturados:');
    logs.forEach((log, index) => {
      console.log(`${index + 1}. [${log.type.toUpperCase()}] ${log.message}`);
    });

  } catch (error) {
    console.error('\n❌ Error capturado:', error.message);
    console.error('Stack:', error.stack);
    
    console.log('\n📋 Logs hasta el error:');
    logs.forEach((log, index) => {
      console.log(`${index + 1}. [${log.type.toUpperCase()}] ${log.message}`);
    });
  } finally {
    // Restaurar console
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    process.exit(0);
  }
}

findError();

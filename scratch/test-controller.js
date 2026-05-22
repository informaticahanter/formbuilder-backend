const controller = require('c:/Users/CENTRAL/Documents/formbuilder/formbuilder-backend/controllers/usuarioController');
console.log('✅ Controller imported successfully!');
console.log('Available methods:', Object.keys(controller));
if (typeof controller.actualizarUsuario === 'function') {
  console.log('✅ actualizarUsuario is defined and is a function.');
} else {
  console.error('❌ actualizarUsuario is not defined or is not a function.');
  process.exit(1);
}

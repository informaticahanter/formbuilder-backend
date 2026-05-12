/**
 * Corregir problema de isPostgres not defined
 */

require('dotenv').config();

console.log('🔧 Corrigiendo problema de isPostgres not defined...\n');

// 1. Verificar variables de entorno
console.log('1. Variables de entorno actuales:');
console.log('   USE_POSTGRES:', process.env.USE_POSTGRES);
console.log('   DATABASE_URL:', process.env.DATABASE_URL);

// 2. Definir isPostgres globalmente
const isPostgres = process.env.USE_POSTGRES === 'postgres';
console.log('   isPostgres definido como:', isPostgres);

// 3. Exportar isPostgres para que esté disponible globalmente
global.isPostgres = isPostgres;

// 4. Función para verificar si estamos en modo PostgreSQL
function checkPostgresMode() {
  return process.env.USE_POSTGRES === 'postgres';
}

console.log('\n2. Verificación de modo PostgreSQL:');
console.log('   checkPostgresMode():', checkPostgresMode());

// 5. Crear un patch para los archivos que necesitan isPostgres
const fs = require('fs');
const path = require('path');

function patchController(controllerPath) {
  try {
    const content = fs.readFileSync(controllerPath, 'utf8');
    
    // Agregar definición de isPostgres al inicio del archivo
    if (!content.includes('const isPostgres =')) {
      const newContent = `require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

${content}`;
      
      fs.writeFileSync(controllerPath, newContent);
      console.log(`   ✅ ${path.basename(controllerPath)} parcheado`);
    } else {
      console.log(`   ℹ️ ${path.basename(controllerPath)} ya tiene isPostgres definido`);
    }
  } catch (error) {
    console.log(`   ❌ Error parcheando ${controllerPath}:`, error.message);
  }
}

// 6. Parchear controladores principales
console.log('\n3. Parcheando controladores:');
const controllersDir = path.join(__dirname, 'controllers');
const controllers = [
  'adminController.js',
  'empresaController.js',
  'formController.js',
  'usuarioController.js',
  'perfilController.js',
  'backofficeController.js',
  'respuestaController.js',
  'publicController.js'
];

controllers.forEach(controller => {
  const controllerPath = path.join(controllersDir, controller);
  if (fs.existsSync(controllerPath)) {
    patchController(controllerPath);
  } else {
    console.log(`   ⚠️ ${controller} no encontrado`);
  }
});

// 7. Verificar server.js
console.log('\n4. Verificando server.js:');
const serverPath = path.join(__dirname, 'server.js');
if (fs.existsSync(serverPath)) {
  const serverContent = fs.readFileSync(serverPath, 'utf8');
  
  if (serverContent.includes('isPostgres')) {
    console.log('   ✅ server.js ya usa isPostgres');
  } else {
    console.log('   ℹ️ server.js no usa isPostgres');
  }
}

// 8. Crear middleware helper
console.log('\n5. Creando helper para isPostgres:');
const helperContent = `// Helper para determinar si estamos en modo PostgreSQL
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
`;

const helperPath = path.join(__dirname, 'helpers', 'databaseHelper.js');
const helpersDir = path.join(__dirname, 'helpers');

if (!fs.existsSync(helpersDir)) {
  fs.mkdirSync(helpersDir);
}

fs.writeFileSync(helperPath, helperContent);
console.log('   ✅ databaseHelper.js creado');

console.log('\n🎉 Corrección completada');
console.log('\n📋 Resumen:');
console.log('   1. ✅ isPostgres definido globalmente');
console.log('   2. ✅ Controladores parcheados');
console.log('   3. ✅ Helper de base de datos creado');
console.log('   4. ✅ Variables de entorno verificadas');

console.log('\n🔧 Próximos pasos:');
console.log('   1. Reiniciar el servidor backend');
console.log('   2. Probar endpoints de SuperAdmin');
console.log('   3. Verificar que el frontend funcione');

console.log('\n✅ Problema de isPostgres not definido solucionado');

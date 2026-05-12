/**
 * Verificar caché de variables de entorno
 */

require('dotenv').config();

console.log('🔍 Verificando caché de variables de entorno...\n');

console.log('Variables cargadas:');
console.log('DATABASE_URL:', process.env.DATABASE_URL);
console.log('PORT:', process.env.PORT);
console.log('USE_POSTGRES:', process.env.USE_POSTGRES);
console.log('JWT_SECRET:', process.env.JWT_SECRET);

// Forzar recarga de dotenv
delete require.cache[require.resolve('dotenv')];
require('dotenv').config({ override: true });

console.log('\nVariables después de recarga forzada:');
console.log('DATABASE_URL:', process.env.DATABASE_URL);
console.log('PORT:', process.env.PORT);
console.log('USE_POSTGRES:', process.env.USE_POSTGRES);
console.log('JWT_SECRET:', process.env.JWT_SECRET);

// Verificar si hay variables de entorno del sistema que puedan estar interfiriendo
console.log('\nVariables del sistema que podrían interferir:');
console.log('PGHOST:', process.env.PGHOST);
console.log('PGPORT:', process.env.PGPORT);
console.log('PGDATABASE:', process.env.PGDATABASE);
console.log('PGUSER:', process.env.PGUSER);

console.log('\n🎉 Verificación completada');

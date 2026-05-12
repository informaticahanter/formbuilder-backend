/**
 * Reiniciar backend con nueva configuración
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🔄 Reiniciando backend con nueva configuración...\n');

// Matar proceso actual (si existe)
console.log('1. Deteniendo procesos existentes...');
const { exec } = require('child_process');

exec('taskkill /F /IM node.exe', (error, stdout, stderr) => {
  if (error) {
    console.log('   No se encontraron procesos node.exe para matar');
  } else {
    console.log('   Procesos node.exe detenidos');
  }
  
  // Esperar un momento
  setTimeout(() => {
    console.log('\n2. Iniciando backend con nueva configuración...');
    
    // Iniciar nuevo proceso
    const backendProcess = spawn('npm', ['start'], {
      cwd: __dirname,
      stdio: 'inherit',
      shell: true
    });
    
    backendProcess.on('error', (error) => {
      console.error('❌ Error iniciando backend:', error.message);
    });
    
    backendProcess.on('close', (code) => {
      console.log(`Backend cerrado con código: ${code}`);
    });
    
    console.log('\n✅ Backend reiniciado');
    console.log('📋 Configuración aplicada:');
    console.log('   Database: localhost:5432');
    console.log('   Port: 3000');
    console.log('   Frontend API: http://localhost:3000');
    
    // Esperar y probar
    setTimeout(() => {
      console.log('\n3. Verificando conexión...');
      const http = require('http');
      
      const testLogin = () => {
        const loginData = JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        });
        
        const req = http.request('http://localhost:3000/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(loginData)
          }
        }, function(res) {
          let data = '';
          res.on('data', function(chunk) { data += chunk; });
          res.on('end', function() {
            try {
              const parsed = JSON.parse(data);
              if (res.statusCode === 200) {
                console.log('   ✅ Backend funcionando correctamente');
                console.log('   ✅ Login SuperAdmin exitoso');
                console.log('\n🎉 Sistema listo para uso!');
                console.log('\n🌐 URLs de acceso:');
                console.log('   Frontend: https://formbuilderf.hantermetals.com');
                console.log('   Backend: http://localhost:3000');
              } else {
                console.log('   ❌ Error en backend:', parsed);
              }
            } catch (e) {
              console.log('   ❌ Error parseando respuesta:', e.message);
            }
          });
        });
        
        req.on('error', (error) => {
          console.log('   ❌ Error conectando:', error.message);
          // Reintentar después de 2 segundos
          setTimeout(testLogin, 2000);
        });
        
        req.write(loginData);
        req.end();
      };
      
      testLogin();
    }, 3000);
    
  }, 1000);
});

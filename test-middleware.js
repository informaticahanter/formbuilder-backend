/**
 * Test directo del middleware verifyToken
 */

require('dotenv').config();
const { verifyToken } = require('./middleware/authMiddleware');

async function testMiddleware() {
  try {
    console.log('🔍 Test directo del middleware verifyToken...\n');

    // 1. Token válido
    const validToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MjgsInJvbCI6InN1cGVyYWRtaW4iLCJlbXByZXNhSWQiOiJTSVNURU1BX0dMT0JBTCIsImlhdCI6MTc3ODUzODk1MiwiZXhwIjoxNzc4NjI1MzUyfQ.hpKgD6ZK7cL0xmdpKstB1RyuQVv28BzeWAWJ6UUGnS4';

    console.log('1. Probando con token válido...');
    
    const mockReq1 = {
      header: function(name) {
        if (name === 'x-auth-token') return validToken;
        return undefined;
      }
    };

    let mockRes1 = {
      statusCode: null,
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.statusCode = 200;
        console.log('   ✅ Response:', JSON.stringify(data, null, 2));
        return this;
      }
    };

    let nextCalled1 = false;
    const mockNext1 = function() {
      nextCalled1 = true;
    };

    await verifyToken(mockReq1, mockRes1, mockNext1);

    console.log('   Status:', mockRes1.statusCode);
    console.log('   Next called:', nextCalled1 ? '✅ Sí' : '❌ No');

    if (nextCalled1 && mockRes1.statusCode === 200) {
      console.log('   ✅ Middleware funcionó correctamente');
    } else {
      console.log('   ❌ Middleware falló');
    }

    // 2. Token inválido
    console.log('\n2. Probando con token inválido...');
    
    const mockReq2 = {
      header: function(name) {
        if (name === 'x-auth-token') return 'token_invalido_123';
        return undefined;
      }
    };

    let mockRes2 = {
      statusCode: null,
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.statusCode = 401;
        console.log('   Response:', JSON.stringify(data, null, 2));
        return this;
      }
    };

    let nextCalled2 = false;
    const mockNext2 = function() {
      nextCalled2 = true;
    };

    await verifyToken(mockReq2, mockRes2, mockNext2);

    console.log('   Status:', mockRes2.statusCode);
    console.log('   Next called:', nextCalled2 ? '❌ No (debió no llamarse)' : '✅ Sí');

    if (!nextCalled2 && mockRes2.status === 401) {
      console.log('   ✅ Middleware rechazó token inválido correctamente');
    } else {
      console.log('   ❌ Middleware no funcionó correctamente');
    }

    // 3. Sin token
    console.log('\n3. Probando sin token...');
    
    const mockReq3 = {
      header: function(name) {
        return undefined; // Simular que no hay token
      }
    };

    let mockRes3 = {
      statusCode: null,
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        this.statusCode = 401;
        console.log('   Response:', JSON.stringify(data, null, 2));
        return this;
      }
    };

    let nextCalled3 = false;
    const mockNext3 = function() {
      nextCalled3 = true;
    };

    await verifyToken(mockReq3, mockRes3, mockNext3);

    console.log('   Status:', mockRes3.statusCode);
    console.log('   Next called:', nextCalled3 ? '❌ No (debió no llamarse)' : '✅ Sí');

    if (!nextCalled3 && mockRes3.status === 401) {
      console.log('   ✅ Middleware rechazó ausencia de token correctamente');
    } else {
      console.log('   ❌ Middleware no funcionó correctamente');
    }

    console.log('\n🎉 Test del middleware completado');

  } catch (error) {
    console.error('\n❌ Error en test del middleware:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testMiddleware();

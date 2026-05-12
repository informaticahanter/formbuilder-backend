require('dotenv').config();
global.isPostgres = process.env.USE_POSTGRES === 'postgres';

const path = require('path');
const express = require('express');
// const conectarDB = require('./config/db'); // COMENTADO - MIGRACIÓN POSTGRES
const cors = require('cors');
require('dotenv').config();

const app = express();

// Conectar a la base de datos
// conectarDB(); // COMENTADO - MIGRACIÓN POSTGRES COMPLETA

// Modelos MongoDB eliminados - MIGRACIÓN POSTGRES COMPLETA
// Los modelos PostgreSQL se cargan dinámicamente según feature flags

// Middleware de CORS - Permitir todos los orígenes para producción
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-auth-token', 'Authorization', 'Origin', 'X-Requested-With', 'Accept', 'Access-Control-Allow-Origin'],
    credentials: true,
    optionsSuccessStatus: 200
}));

app.use(express.json());

// Definir Rutas
app.use('/api/auth', require('./routes/auth'));
app.use('/api/usuarios', require('./routes/usuarios')); // Para que el gerente cree empleados
app.use('/api/usuarios', require('./routes/perfil')); // Rutas de perfil (Contrato v1.0)
app.use('/api/formularios', require('./routes/formularios'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/respuestas', require('./routes/respuestas'));


// ... dentro de Definir Rutas
app.use('/api/backoffice', require('./routes/backoffice')); // Nueva ruta para el SuperAdmin
app.use('/api/market', require('./routes/market'));

// Rutas SaaS
app.use('/api/admin', require('./routes/admin')); // SuperAdmin dashboard
app.use('/api/empresa', require('./routes/empresa')); // Portal empresa/gerente
app.use('/api/public', require('./routes/public')); // Marketplace público

// Rutas de Reportes Analíticos (PostgreSQL)
app.use('/api/reportes', require('./routes/reportes')); // Dashboards y métricas

// Middleware de manejo de errores (debe ir después de todas las rutas)
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Servidor en puerto ${PORT}`));

// Exportar para testing
module.exports = app;
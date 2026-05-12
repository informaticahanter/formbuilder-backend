// config/featureFlags.js - Sistema de feature flags para migración gradual

const featureFlags = {
  // Flag principal: usar PostgreSQL en lugar de MongoDB
  // Puede ser: 'mongo' | 'postgres' | 'hybrid'
  // CAMBIADO A: postgres (migración completa)
  USE_POSTGRES: process.env.USE_POSTGRES || 'postgres',
  
  // Flags específicos por módulo (para migración granular)
  // CAMBIADOS A: postgres (migración completa)
  modules: {
    auth: process.env.USE_POSTGRES_AUTH || 'postgres',        // Login/registro
    empresas: process.env.USE_POSTGRES_EMPRESAS || 'postgres', // Gestión de empresas
    users: process.env.USE_POSTGRES_USERS || 'postgres',      // Gestión de usuarios  
    formularios: process.env.USE_POSTGRES_FORMULARIOS || 'postgres', // Formularios dinámicos
    respuestas: process.env.USE_POSTGRES_RESPUESTAS || 'postgres', // Respuestas con archivos
    pagos: process.env.USE_POSTGRES_PAGOS || 'postgres',      // Pagos y facturación
    reportes: process.env.USE_POSTGRES_REPORTES || 'postgres', // Analytics y reportes
    admin: process.env.USE_POSTGRES_ADMIN || 'postgres',      // Dashboard SuperAdmin
    backoffice: process.env.USE_POSTGRES_BACKOFFICE || 'postgres', // Operaciones internas
    market: process.env.USE_POSTGRES_MARKET || 'postgres',      // Marketplace de plantillas
    perfil: process.env.USE_POSTGRES_PERFIL || 'postgres',      // Perfiles de usuario
    usuarios: process.env.USE_POSTGRES_USUARIOS || 'postgres', // Gestión de equipos
  }
};

// Helper para verificar si usar PostgreSQL para un módulo específico
function usePostgres(moduleName) {
  // Si el flag global es 'postgres', usar PostgreSQL para todo
  if (featureFlags.USE_POSTGRES === 'postgres') {
    return true;
  }
  
  // Si es 'mongo', usar MongoDB para todo
  if (featureFlags.USE_POSTGRES === 'mongo') {
    return false;
  }
  
  // Modo 'hybrid': revisar flag específico del módulo
  const moduleFlag = featureFlags.modules[moduleName];
  return moduleFlag === 'postgres';
}

// Helper para obtener el modelo correcto según el flag
function getModel(modelName, postgresModel, mongoModel) {
  return usePostgres(modelName) ? postgresModel : mongoModel;
}

module.exports = {
  featureFlags,
  usePostgres,
  getModel
};

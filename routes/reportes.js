// routes/reportes.js - Rutas para reportes analíticos
const express = require('express');
const router = express.Router();
const reportesController = require('../controllers/reportesController');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/saasMiddleware');

// Todas las rutas requieren autenticación
router.use(auth);

// ═══════════════════════════════════════════════════════════════
// DASHBOARDS
// ═══════════════════════════════════════════════════════════════

// Dashboard completo para SuperAdmin
// GET /api/reportes/dashboard-superadmin
router.get('/dashboard-superadmin', 
  requireRole('superadmin'), 
  reportesController.dashboardSuperAdmin
);

// Dashboard para Admin de empresa
// GET /api/reportes/empresa/:empresaId/dashboard
router.get('/empresa/:empresaId/dashboard', 
  reportesController.dashboardEmpresa
);

// ═══════════════════════════════════════════════════════════════
// REPORTES DE EMPRESAS (SuperAdmin)
// ═══════════════════════════════════════════════════════════════

// Uso de storage por empresas
// GET /api/reportes/empresas/storage
router.get('/empresas/storage', 
  requireRole('superadmin'), 
  reportesController.reporteStorage
);

// Empresas en riesgo de churn
// GET /api/reportes/empresas/churn-risk?dias=30
router.get('/empresas/churn-risk', 
  requireRole('superadmin'), 
  reportesController.reporteChurnRisk
);

// ═══════════════════════════════════════════════════════════════
// REPORTES FINANCIEROS (SuperAdmin)
// ═══════════════════════════════════════════════════════════════

// Ingresos por período
// GET /api/reportes/financiero/ingresos?meses=12
router.get('/financiero/ingresos', 
  requireRole('superadmin'), 
  reportesController.reporteIngresos
);

// MRR y métricas SaaS
// GET /api/reportes/financiero/mrr
router.get('/financiero/mrr', 
  requireRole('superadmin'), 
  reportesController.reporteMRR
);

// ═══════════════════════════════════════════════════════════════
// REPORTES DE FORMULARIOS
// ═══════════════════════════════════════════════════════════════

// Formularios más populares (marketplace)
// GET /api/reportes/formularios/populares?limit=10
router.get('/formularios/populares', 
  reportesController.reporteFormulariosPopulares
);

// Análisis detallado de un formulario
// GET /api/reportes/formularios/:formularioId/analisis?campoId=xxx
router.get('/formularios/:formularioId/analisis', 
  reportesController.analisisFormulario
);

// ═══════════════════════════════════════════════════════════════
// REPORTES DE ADOPCIÓN
// ═══════════════════════════════════════════════════════════════

// Feature adoption
// GET /api/reportes/feature-adoption
router.get('/feature-adoption', 
  requireRole('superadmin'), 
  reportesController.reporteFeatureAdoption
);

// Reporte Sábana de Datos para Gerentes
// GET /api/reportes/empresa/:empresaId/sabana
router.get('/empresa/:empresaId/sabana', 
  reportesController.getSabanaReporte
);

module.exports = router;

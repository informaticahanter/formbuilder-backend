// routes/admin.js - Rutas SuperAdmin para SaaS
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const adminController = require('../controllers/adminController');
const Plan = require('../models-pg/Plan');
const Cupon = require('../models-pg/Cupon');

// Middleware para verificar rol superadmin
const requireSuperAdmin = (req, res, next) => {
  if (req.user.rol !== 'superadmin') {
    return res.status(403).json({ error: 'Acceso restringido a superadministradores' });
  }
  next();
};

// ==================== METRICS & DASHBOARD ====================

// GET /api/admin/metrics - Dashboard metrics
router.get('/metrics', verifyToken, requireSuperAdmin, adminController.getMetrics);

// ==================== EMPRESAS ====================

// GET /api/admin/empresas - Listar empresas
router.get('/empresas', verifyToken, requireSuperAdmin, adminController.getEmpresas);

// POST /api/admin/empresas - Crear empresa
router.post('/empresas', verifyToken, requireSuperAdmin, adminController.crearEmpresa);

// PUT /api/admin/empresas/:id - Actualizar empresa
router.put('/empresas/:id', verifyToken, requireSuperAdmin, adminController.updateEmpresa);

// PATCH /api/admin/empresas/:id/suspender - Suspender empresa
// router.patch('/empresas/:id/suspender', auth, requireSuperAdmin, adminController.suspenderEmpresa);

// PATCH /api/admin/empresas/:id/activar - Activar empresa
// router.patch('/empresas/:id/activar', auth, requireSuperAdmin, adminController.activarEmpresa);

// ==================== PLANES ====================

// GET /api/admin/planes - Listar todos los planes (admin)
router.get('/planes', verifyToken, requireSuperAdmin, async (req, res) => {
  try {
    const planes = await Plan.find().sort({ orden: 1 });
    res.json({ exito: true, data: planes });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo planes' });
  }
});

// POST /api/admin/planes - Crear plan
router.post('/planes', verifyToken, requireSuperAdmin, adminController.crearPlan);

// PUT /api/admin/planes/:id - Actualizar plan
router.put('/planes/:id', verifyToken, requireSuperAdmin, adminController.actualizarPlan);

// PATCH /api/admin/planes/:id/toggle - Activar/Desactivar plan
router.patch('/planes/:id/toggle', verifyToken, requireSuperAdmin, async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan no encontrado' });
    
    // Usar findByIdAndUpdate para asegurar la actualización directa
    const updatedPlan = await Plan.findByIdAndUpdate(
      req.params.id,
      { isActive: !plan.isActive },
      { new: true, runValidators: true }
    );
    
    res.json({
      exito: true,
      mensaje: `Plan ${updatedPlan.isActive ? 'activado' : 'desactivado'}`,
      data: updatedPlan
    });
  } catch (error) {
    console.error('Error toggling plan:', error);
    res.status(500).json({ error: 'Error actualizando plan', detalle: error.message });
  }
});

// ==================== PAGOS ====================

// GET /api/admin/pagos - Listar pagos
router.get('/pagos', verifyToken, requireSuperAdmin, adminController.getPagos);

// PATCH /api/admin/pagos/:id/aprobar - Aprobar pago
router.patch('/pagos/:id/aprobar', verifyToken, requireSuperAdmin, adminController.aprobarPago);

// PATCH /api/admin/pagos/:id/rechazar - Rechazar pago
router.patch('/pagos/:id/rechazar', verifyToken, requireSuperAdmin, adminController.rechazarPago);

// ==================== CUPONES ====================

// GET /api/admin/cupones - Listar cupones
router.get('/cupones', verifyToken, requireSuperAdmin, async (req, res) => {
  try {
    const cupones = await Cupon.find().sort({ createdAt: -1 });
    res.json({ exito: true, data: cupones });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo cupones' });
  }
});

// POST /api/admin/cupones - Crear cupón
router.post('/cupones', verifyToken, requireSuperAdmin, adminController.crearCupon);

// PATCH /api/admin/cupones/:id/toggle - Activar/Desactivar cupón
router.patch('/cupones/:id/toggle', verifyToken, requireSuperAdmin, async (req, res) => {
  try {
    const cupon = await Cupon.findById(req.params.id);
    if (!cupon) return res.status(404).json({ error: 'Cupón no encontrado' });
    
    cupon.isActive = !cupon.isActive;
    await cupon.save();
    
    res.json({
      exito: true,
      mensaje: `Cupón ${cupon.isActive ? 'activado' : 'desactivado'}`,
      data: cupon
    });
  } catch (error) {
    console.error('Error toggling coupon:', error);
    res.status(500).json({ error: 'Error actualizando cupón', detalle: error.message });
  }
});

module.exports = router;

// controllers/adminController.js - Versión con debug extendido para getEmpresas
require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/adminController.js - Controlador SuperAdmin para SaaS
// VERSIÓN POSTGRES PURA - Migración Completa
const Empresa = require('../models-pg/Empresa');
const Plan = require('../models-pg/Plan');
const Pago = require('../models-pg/Pago');
const User = require('../models-pg/User');
const Cupon = require('../models-pg/Cupon');

/**
 * GET /api/admin/empresas
 * Listar todas las empresas con filtros
 */
exports.getEmpresas = async (req, res) => {
  try {
    console.log('🔍 DEBUG getEmpresas - Iniciando');
    console.log('🔍 DEBUG getEmpresas - isPostgres:', isPostgres);
    console.log('🔍 DEBUG getEmpresas - req.user:', req.user ? JSON.stringify(req.user, null, 2) : 'NULL');
    
    const { 
      status, 
      planId, 
      search, 
      page = 1, 
      limit = 20,
      sortBy = 'fechaRegistro',
      sortOrder = 'desc'
    } = req.query;
    
    console.log('🔍 DEBUG getEmpresas - Query params:', { status, planId, search, page, limit, sortBy, sortOrder });
    
    // Construir filtro
    const filtro = {}; // Eliminado isDeleted: false
    
    if (status) filtro.status = status;
    if (planId) filtro['plan.id'] = planId;
    if (search) {
      filtro.$or = [
        { nombre: { $regex: search, $options: 'i' } },
        { empresaId: { $regex: search, $options: 'i' } },
        { 'contacto.emailFacturacion': { $regex: search, $options: 'i' } }
      ];
    }
    
    console.log('🔍 DEBUG getEmpresas - Filtro construido:', JSON.stringify(filtro, null, 2));
    
    // Paginación
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
    
    console.log('🔍 DEBUG getEmpresas - Paginación:', { skip, limit, sort });
    
    console.log('🔍 DEBUG getEmpresas - Ejecutando consulta...');
    
    if (isPostgres) {
      console.log('🔍 DEBUG getEmpresas - Usando PostgreSQL - Empresa.findByFilters');
      
      const [empresas, total] = await Empresa.findByFilters(filtro, {
        limit: parseInt(limit),
        offset: skip,
        orderBy: { column: 'fecha_registro', direction: sort.sortBy === 'asc' ? 'asc' : 'desc' }
      });
      
      console.log('✅ DEBUG getEmpresas - Empresas encontradas (PostgreSQL):', empresas.length);
      console.log('✅ DEBUG getEmpresas - Total empresas (PostgreSQL):', total);
      
      res.json({
        exito: true,
        data: empresas,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      });
    } else {
      console.log('🔍 DEBUG getEmpresas - Usando MongoDB - Promise.all');
      
      const [empresas, total] = await Promise.all([
        Empresa.find(filtro)
          .populate('creadoPor', 'nombre email')
          .sort(sort)
          .skip(skip)
          .limit(parseInt(limit)),
        Empresa.countDocuments(filtro)
      ]);
      
      console.log('✅ DEBUG getEmpresas - Empresas encontradas (MongoDB):', empresas.length);
      console.log('✅ DEBUG getEmpresas - Total empresas (MongoDB):', total);
      
      res.json({
        exito: true,
        data: empresas,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      });
    }
    
  } catch (error) {
    console.error('❌ ERROR en getEmpresas:', error.message);
    console.error('❌ ERROR Stack:', error.stack);
    
    res.status(500).json({
      error: 'Error obteniendo empresas',
      detalle: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

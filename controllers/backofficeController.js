require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/backofficeController.js - Controlador para operaciones de backoffice
// VERSIÓN HÍBRIDA: Soporta MongoDB y PostgreSQL
const { usePostgres } = require('../config/featureFlags');

// Modelos MongoDB
const UserMongo = require('../models/User');
const RespuestaMongo = require('../models/Respuesta');
const FormularioMongo = require('../models/Formulario');

// Modelos PostgreSQL
const UserPG = require('../models-pg/User');
const RespuestaPG = require('../models-pg/Respuesta');
const FormularioPG = require('../models-pg/Formulario');

// Helper para obtener modelos según feature flag
function getModels() {
  const usePG = usePostgres('backoffice');
  return {
    User: usePG ? UserPG : UserMongo,
    Respuesta: usePG ? RespuestaPG : RespuestaMongo,
    Formulario: usePG ? FormularioPG : FormularioMongo,
    isPostgres: usePG
  };
}

// 1. Ver todas las empresas y sus gerentes
exports.getGerentes = async (req, res) => {
  try {
    const { User, isPostgres } = getModels();
    
    // Buscamos todos los usuarios con rol gerente
    const gerentes = isPostgres
      ? await User.findByRole('gerente')
      : await User.find({ rol: 'gerente' }).select('-password');
    
    res.json(gerentes);
  } catch (err) {
    res.status(500).send('Error al obtener empresas');
  }
};

// 2. Ver TODOS los reportes de todas las empresas (Visión Global)
exports.getReportesGlobales = async (req, res) => {
  try {
    const { Respuesta, isPostgres } = getModels();
    
    const reportes = isPostgres
      ? await Respuesta.findAllWithPopulate()
      : await Respuesta.find()
          .populate('usuarioId', 'nombre email empresaId')
          .populate('formularioId', 'titulo')
          .sort({ fechaEnvio: -1 });
    
    res.json(reportes);
  } catch (err) {
    res.status(500).send('Error al obtener reportes globales');
  }
};

// 3. Crear Formulario en el Marketplace (Plantilla)
exports.subirPlantilla = async (req, res) => {
  try {
    const { Formulario, isPostgres } = getModels();
    
    let nuevaPlantilla;
    
    if (isPostgres) {
      // PostgreSQL create
      const [formularioId] = await Formulario.create({
        ...req.body,
        empresa_id: 'SISTEMA', // Marcamos que es del sistema, no de una empresa
        es_plantilla: true     // Flag para que aparezca en la tienda
      });
      nuevaPlantilla = await Formulario.findById(formularioId);
    } else {
      // MongoDB create (código original)
      nuevaPlantilla = new Formulario({
        ...req.body,
        empresaId: 'SISTEMA', // Marcamos que es del sistema, no de una empresa
        esPlantilla: true     // Flag para que aparezca en la tienda
      });
      await nuevaPlantilla.save();
    }
    
    res.json({ msg: 'Plantilla publicada en la tienda' });
  } catch (err) {
    res.status(500).send('Error al subir al market');
  }
};
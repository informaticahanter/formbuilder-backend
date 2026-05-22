// controllers/brandingController.js - Controlador de Branding (PostgreSQL puro)
const Empresa = require('../models-pg/Empresa');

// Helper: parsear JSONB branding de forma segura
const parseBranding = (empresa) => {
  const raw = empresa.branding;
  if (!raw) return {};
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
};

// GET /api/empresa/branding
exports.getBranding = async (req, res) => {
  try {
    const empresa = req.empresa;

    if (!empresa) {
      return res.status(404).json({
        error: 'Empresa no encontrada',
        code: 'EMPRESA_NOT_FOUND'
      });
    }

    const branding = parseBranding(empresa);

    res.json({
      exito: true,
      data: {
        nombreApp:       branding.nombreApp       || empresa.nombre || '',
        logoUrl:         branding.logoUrl         || null,
        colorPrimario:   branding.colorPrimario   || '#3B82F6',
        colorSecundario: branding.colorSecundario || '#1E293B',
        favicon:         branding.favicon         || null
      }
    });
  } catch (error) {
    console.error('Error en getBranding:', error);
    res.status(500).json({
      error: 'Error obteniendo branding',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

// PUT /api/empresa/branding
exports.updateBranding = async (req, res) => {
  try {
    const { nombreApp, colorPrimario, colorSecundario, favicon } = req.body;
    const empresa = req.empresa;

    if (!empresa) {
      return res.status(404).json({
        error: 'Empresa no encontrada',
        code: 'EMPRESA_NOT_FOUND'
      });
    }

    // Validar colores hexadecimales
    const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

    if (colorPrimario && !hexRegex.test(colorPrimario)) {
      return res.status(400).json({
        error: 'colorPrimario debe ser un color hexadecimal válido (ej: #3B82F6)',
        code: 'INVALID_COLOR'
      });
    }

    if (colorSecundario && !hexRegex.test(colorSecundario)) {
      return res.status(400).json({
        error: 'colorSecundario debe ser un color hexadecimal válido (ej: #1E293B)',
        code: 'INVALID_COLOR'
      });
    }

    // Leer branding actual y hacer merge
    const brandingActual = parseBranding(empresa);
    const brandingNuevo = {
      ...brandingActual,
      ...(nombreApp       !== undefined && { nombreApp }),
      ...(colorPrimario   !== undefined && { colorPrimario }),
      ...(colorSecundario !== undefined && { colorSecundario }),
      ...(favicon         !== undefined && { favicon })
    };

    // Persistir en PostgreSQL mediante Empresa.update (usa Knex, no Mongoose)
    await Empresa.update(empresa.id, { branding: brandingNuevo });

    res.json({
      exito: true,
      mensaje: 'Branding actualizado exitosamente',
      data: {
        nombreApp:       brandingNuevo.nombreApp,
        colorPrimario:   brandingNuevo.colorPrimario,
        colorSecundario: brandingNuevo.colorSecundario,
        favicon:         brandingNuevo.favicon,
        logoUrl:         brandingNuevo.logoUrl
      }
    });
  } catch (error) {
    console.error('Error en updateBranding:', error);
    res.status(500).json({
      error: 'Error actualizando branding',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

// POST /api/empresa/logo  (multipart: field name = "logoFile")
exports.uploadLogo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No se proporcionó ningún archivo',
        code: 'NO_FILE'
      });
    }

    const empresa = req.empresa;

    if (!empresa) {
      return res.status(404).json({
        error: 'Empresa no encontrada',
        code: 'EMPRESA_NOT_FOUND'
      });
    }

    // Normalizar separadores a "/" para URLs
    const logoUrl = req.file.path.replace(/\\/g, '/');

    // Hacer merge con el branding actual para no perder otros campos
    const brandingActual = parseBranding(empresa);
    const brandingNuevo = { ...brandingActual, logoUrl };

    await Empresa.update(empresa.id, { branding: brandingNuevo });

    // Actualizar storage usado (tamaño del archivo en MB)
    if (req.file.size > 0) {
      const mbUsados = Math.ceil(req.file.size / (1024 * 1024));
      try {
        await Empresa.incrementarUsado(empresa.empresa_id, 'storage', mbUsados);
      } catch (e) {
        console.warn('No se pudo actualizar el contador de storage:', e.message);
      }
    }

    res.json({
      exito: true,
      mensaje: 'Logo subido exitosamente',
      data: { logoUrl }
    });
  } catch (error) {
    console.error('Error en uploadLogo:', error);
    res.status(500).json({
      error: 'Error subiendo logo',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

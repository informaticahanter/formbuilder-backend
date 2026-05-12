const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Formulario = require('../models-pg/Formulario'); 
// O puedes crear un modelo específico llamado 'MarketItem'

// Obtener todos los formularios disponibles en la tienda
router.get('/templates', auth, async (req, res) => {
    try {
        // Buscamos formularios que son plantillas (esPlantilla: true)
        // Esto incluye formularios creados por superadmin con esPlantilla: true
        const templates = await Formulario.find({ esPlantilla: true, isDeleted: { $ne: true } })
            .sort({ createdAt: -1 });
        
        console.log('📚 Templates encontrados:', templates.length);
        res.json(templates);
    } catch (err) {
        console.error('❌ Error cargando templates:', err);
        res.status(500).json({ error: 'Error al cargar la tienda' });
    }
});

// Clonar formulario del Market a la Empresa
router.post('/instalar/:id', auth, async (req, res) => {
    try {
        const plantilla = await Formulario.findById(req.params.id);
        
        if (!plantilla) {
            return res.status(404).json({ error: 'Plantilla no encontrada' });
        }
        
        if (!plantilla.esPlantilla) {
            return res.status(400).json({ error: 'Este formulario no es una plantilla' });
        }
        
        // Creamos una COPIA exacta pero con el empresaId del gerente actual
        const nuevoForm = new Formulario({
            titulo: plantilla.titulo,
            descripcion: plantilla.descripcion,
            campos: plantilla.campos,
            empresaId: req.user.empresaId, // El ID de la empresa que lo descarga
            esPlantilla: false,
            categoria: plantilla.categoria,
            activo: true
        });

        await nuevoForm.save();
        console.log('✅ Plantilla instalada para empresa:', req.user.empresaId);
        res.json({ msg: 'Formulario instalado en tu panel', formulario: nuevoForm });
    } catch (err) {
        console.error('❌ Error instalando plantilla:', err);
        res.status(500).json({ error: 'Error al instalar' });
    }
});

module.exports = router;
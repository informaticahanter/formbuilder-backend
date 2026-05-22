const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Formulario = require('../models-pg/Formulario'); 
// O puedes crear un modelo específico llamado 'MarketItem'

// Obtener todos los formularios disponibles en la tienda
router.get('/templates', auth, async (req, res) => {
    try {
        // En PostgreSQL/Knex: Formulario.findPlantillas()
        const templates = await Formulario.findPlantillas();
        
        console.log('📚 Templates encontrados:', templates.length);
        const formattedTemplates = templates.map(t => ({
            _id: t.id,
            id: t.id,
            titulo: t.titulo,
            descripcion: t.descripcion,
            campos: t.campos,
            empresaId: t.empresa_id,
            esPlantilla: t.es_plantilla,
            categoria: t.categoria,
            activo: t.activo,
            createdAt: t.created_at
        }));
        res.json(formattedTemplates);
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
        
        if (!plantilla.es_plantilla) {
            return res.status(400).json({ error: 'Este formulario no es una plantilla' });
        }
        
        // Creamos una COPIA exacta pero con el empresaId del gerente actual
        const nuevoForm = await Formulario.create({
            titulo: plantilla.titulo,
            descripcion: plantilla.descripcion,
            campos: typeof plantilla.campos === 'string' ? JSON.parse(plantilla.campos) : plantilla.campos,
            empresaId: req.user.empresa_id || req.user.empresaId, // El ID de la empresa que lo descarga (slug o ID)
            esPlantilla: false,
            categoria: plantilla.categoria,
            activo: true,
            creadoPor: req.user.id
        });

        console.log('✅ Plantilla instalada para empresa:', req.user.empresa_id || req.user.empresaId);
        res.json({ msg: 'Formulario instalado en tu panel', formulario: nuevoForm });
    } catch (err) {
        console.error('❌ Error instalando plantilla:', err);
        res.status(500).json({ error: 'Error al instalar' });
    }
});

module.exports = router;
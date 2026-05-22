// routes/chat.js - Rutas del Chat Interno Empresarial (Contrato v1.0)
const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { verifyToken } = require('../middleware/authMiddleware');

// Todas las rutas de chat requieren autenticación JWT
router.use(verifyToken);

// GET /api/chat/contactos - Obtener contactos disponibles según jerarquía
router.get('/contactos', chatController.getContactos);

// GET /api/chat/mensajes/:contactoId - Historial de mensajes (últimas 24 horas)
router.get('/mensajes/:contactoId', chatController.getMensajes);

// POST /api/chat/mensajes - Enviar mensaje
router.post('/mensajes', chatController.enviarMensaje);

// PATCH /api/chat/mensajes/:contactoId/leer - Marcar mensajes como leídos
router.patch('/mensajes/:contactoId/leer', chatController.marcarComoLeido);

module.exports = router;

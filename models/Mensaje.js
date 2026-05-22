// models/Mensaje.js - Modelo de Mensaje para MongoDB (Chat con TTL de 24h)
const mongoose = require('mongoose');

const MensajeSchema = new mongoose.Schema({
  remitenteId: {
    type: String,
    required: [true, 'El ID del remitente es obligatorio'],
    index: true
  },
  destinatarioId: {
    type: String,
    required: [true, 'El ID del destinatario es obligatorio'],
    index: true
  },
  contenido: {
    type: String,
    required: [true, 'El contenido del mensaje es obligatorio'],
    trim: true,
    maxlength: [1000, 'El mensaje no puede exceder los 1000 caracteres']
  },
  leido: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 86400 // 🔥 Elimina el mensaje automáticamente a las 24 horas (86400 segundos)
  }
}, {
  timestamps: { createdAt: true, updatedAt: false } // solo createdAt
});

// Índice compuesto para acelerar búsquedas bidireccionales de chat entre dos personas
MensajeSchema.index({ remitenteId: 1, destinatarioId: 1, createdAt: -1 });

module.exports = mongoose.model('Mensaje', MensajeSchema);

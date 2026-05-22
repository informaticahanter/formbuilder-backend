// controllers/chatController.js - Controlador del Sistema de Chat con Jerarquía y TTL
const db = require('../db/knex');
const Mensaje = require('../models/Mensaje');

// 1. Obtener contactos habilitados según jerarquía con conteo de mensajes no leídos
exports.getContactos = async (req, res, next) => {
  try {
    const user = req.user;
    const userIdStr = user.id.toString();
    let query = db('users').where('is_active', true);

    // Aplicar reglas de jerarquía de contactos
    if (user.rol === 'superadmin') {
      // SuperAdmin: solo habla con Gerentes de cualquier empresa
      query = query.where('rol', 'gerente');
    } else if (user.rol === 'gerente') {
      // Gerente: habla con empleados/gerentes de su misma empresa O con SuperAdmins
      query = query.where(function() {
        this.where('empresa_id', user.empresa_id)
            .andWhereNot('id', user.id) // excluirse a sí mismo
            .orWhere('rol', 'superadmin');
      });
    } else {
      // Empleado o Usuario normal: habla con cualquier persona de su misma empresa (excluyéndose a sí mismo)
      query = query.where('empresa_id', user.empresa_id)
                   .andWhereNot('id', user.id);
    }

    const eligibleUsers = await query.select('id', 'nombre', 'email', 'rol', 'foto_url', 'empresa_id');

    // Mapear contactos y agregar el recuento de mensajes no leídos reactivo
    const contactos = await Promise.all(eligibleUsers.map(async (contacto) => {
      const contactoIdStr = contacto.id.toString();
      const noLeidos = await Mensaje.countDocuments({
        remitenteId: contactoIdStr,
        destinatarioId: userIdStr,
        leido: false
      });

      // Obtener el último mensaje para mostrarlo en la lista (opcional y premium!)
      const ultimoMensajeDoc = await Mensaje.findOne({
        $or: [
          { remitenteId: userIdStr, destinatarioId: contactoIdStr },
          { remitenteId: contactoIdStr, destinatarioId: userIdStr }
        ]
      }).sort({ createdAt: -1 });

      return {
        id: contacto.id,
        nombre: contacto.nombre,
        email: contacto.email,
        rol: contacto.rol,
        fotoUrl: contacto.foto_url,
        empresaId: contacto.empresa_id,
        noLeidos,
        ultimoMensaje: ultimoMensajeDoc ? {
          contenido: ultimoMensajeDoc.contenido,
          createdAt: ultimoMensajeDoc.createdAt
        } : null
      };
    }));

    // Ordenar contactos: primero los que tienen mensajes no leídos, luego por nombre
    contactos.sort((a, b) => {
      if (b.noLeidos !== a.noLeidos) {
        return b.noLeidos - a.noLeidos;
      }
      return a.nombre.localeCompare(b.nombre);
    });

    res.json(contactos);
  } catch (error) {
    next(error);
  }
};

// 2. Obtener historial de chat de las últimas 24 horas entre el usuario y un contacto
exports.getMensajes = async (req, res, next) => {
  try {
    const user = req.user;
    const { contactoId } = req.params;
    const userIdStr = user.id.toString();
    const contactoIdStr = contactoId.toString();

    // Buscar mensajes de las últimas 24 horas entre ambos
    const mensajes = await Mensaje.find({
      $or: [
        { remitenteId: userIdStr, destinatarioId: contactoIdStr },
        { remitenteId: contactoIdStr, destinatarioId: userIdStr }
      ]
    }).sort({ createdAt: 1 });

    res.json(mensajes);
  } catch (error) {
    next(error);
  }
};

// 3. Enviar mensaje de texto plano
exports.enviarMensaje = async (req, res, next) => {
  try {
    const user = req.user;
    const { destinatarioId, contenido } = req.body;

    if (!destinatarioId || !contenido || !contenido.trim()) {
      return res.status(400).json({ error: 'Destinatario y contenido son obligatorios' });
    }

    const userIdStr = user.id.toString();
    const destIdStr = destinatarioId.toString();

    // Validar jerarquía del destinatario para mayor seguridad
    const destinatario = await db('users').where({ id: destinatarioId }).first();
    if (!destinatario || !destinatario.is_active) {
      return res.status(404).json({ error: 'El destinatario no existe o no está activo' });
    }

    let permitido = false;
    if (user.rol === 'superadmin') {
      permitido = (destinatario.rol === 'gerente');
    } else if (user.rol === 'gerente') {
      permitido = (destinatario.empresa_id === user.empresa_id || destinatario.rol === 'superadmin');
    } else {
      permitido = (destinatario.empresa_id === user.empresa_id);
    }

    if (!permitido) {
      return res.status(403).json({ error: 'No tienes permiso para comunicarte con este usuario según las reglas de jerarquía' });
    }

    // Crear y guardar el mensaje en MongoDB (el TTL nativo se activará automáticamente)
    const nuevoMensaje = new Mensaje({
      remitenteId: userIdStr,
      destinatarioId: destIdStr,
      contenido: contenido.trim()
    });

    await nuevoMensaje.save();

    res.status(201).json(nuevoMensaje);
  } catch (error) {
    next(error);
  }
};

// 4. Marcar mensajes recibidos de un contacto como leídos
exports.marcarComoLeido = async (req, res, next) => {
  try {
    const user = req.user;
    const { contactoId } = req.params;
    const userIdStr = user.id.toString();
    const contactoIdStr = contactoId.toString();

    await Mensaje.updateMany(
      { remitenteId: contactoIdStr, destinatarioId: userIdStr, leido: false },
      { leido: true }
    );

    res.json({ success: true, message: 'Mensajes marcados como leídos' });
  } catch (error) {
    next(error);
  }
};

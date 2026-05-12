const mongoose = require('mongoose');

const conectarDB = async () => {
    try {
        const mongoUri = process.env.MONGO_URI;
        if (!mongoUri) {
            throw new Error('MONGO_URI no está definida en las variables de entorno');
        }
        await mongoose.connect(mongoUri);
        console.log('✅ MongoDB Conectado');
    } catch (error) {
        console.error('❌ Error de conexión a MongoDB:', error.message);
        process.exit(1);
    }
};

module.exports = conectarDB;
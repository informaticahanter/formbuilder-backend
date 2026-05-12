// Configuración global para pruebas
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Mockear conectarDB antes de importar nada para evitar que el servidor se conecte solo
jest.mock('../config/db', () => jest.fn());

let mongoServer;

beforeAll(async () => {
  // Iniciar servidor en memoria
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  // Establecer la URI para que conectarDB la use
  process.env.MONGO_URI = mongoUri;
  
  // Cerrar conexión existente si hay una
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  
  // Conectar a base de datos de prueba en memoria
  await mongoose.connect(mongoUri);
});

afterAll(async () => {
  // Limpiar y cerrar conexión
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  // Limpiar colecciones antes de cada prueba
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

// Mockear console.log para reducir ruido en pruebas
global.console = {
  ...console,
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn()
};

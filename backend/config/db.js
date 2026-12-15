const mongoose = require('mongoose');
const path = require('path');

let memoryServer = null;
let connectionMode = 'disconnected';
let tlsEnabled = false;
let listenersBound = false;

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const bindConnectionListeners = () => {
  if (listenersBound) return;
  listenersBound = true;

  mongoose.connection.on('connected', () => {
    console.log(`MongoDB status: connected (${mongoose.connection.host})`);
  });

  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB status: reconnected');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB status: disconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });
};

const buildMongooseOptions = (uri) => {
  const isAtlasSrv = uri.startsWith('mongodb+srv://');
  const forceTls = process.env.MONGODB_TLS === 'true' || isAtlasSrv;
  tlsEnabled = forceTls;

  const options = {
    serverSelectionTimeoutMS: process.env.NODE_ENV === 'production' ? 8000 : 3000,
    maxPoolSize: Number(process.env.MONGODB_POOL_SIZE || 10),
  };

  if (forceTls) {
    options.tls = true;
    options.tlsAllowInvalidCertificates = false;
  }

  return options;
};

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return { mode: connectionMode, tls: tlsEnabled };
  }

  bindConnectionListeners();
  if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is required in production.');
  }
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/trafficguard';

  try {
    const options = buildMongooseOptions(uri);
    const conn = await mongoose.connect(uri, options);
    connectionMode = 'external';
    console.log(`MongoDB Connected: ${conn.connection.host} (TLS: ${tlsEnabled})`);
    return { mode: 'external', uri, tls: tlsEnabled };
  } catch (err) {
    if (process.env.NODE_ENV !== 'production' && process.env.USE_IN_MEMORY_FALLBACK !== 'false') {
      console.warn(
        `External MongoDB unavailable (${err.message}). Starting built-in MongoDB Memory Server for academic demo...`
      );
      if (!process.env.MONGOMS_DOWNLOAD_DIR) {
        process.env.MONGOMS_DOWNLOAD_DIR = path.join(__dirname, '..', '.mongodb-binaries');
      }
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create({
        binary: { downloadDir: process.env.MONGOMS_DOWNLOAD_DIR },
      });
      const memUri = memoryServer.getUri();
      tlsEnabled = false;
      const conn = await mongoose.connect(memUri);
      connectionMode = 'memory';
      console.log(`In-Memory MongoDB Connected: ${conn.connection.host}`);
      return { mode: 'memory', uri: memUri, tls: false };
    }
    throw err;
  }
};

const getDbStatus = () => {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATES[readyState] || 'unknown',
    readyState,
    mode: connectionMode,
    tls: tlsEnabled,
    host: mongoose.connection.host || null,
  };
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  connectionMode = 'disconnected';
  tlsEnabled = false;
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

module.exports = { connectDB, disconnectDB, getDbStatus };

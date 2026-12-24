const mongoose = require('mongoose');

let isConnected = false;
let connectionPromise = null;

const connectDB = async () => {
  if (isConnected && mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const mongoUri = process.env.MONGODB_URI;
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const isLocalUri = mongoUri && /(127\.0\.0\.1|localhost)/i.test(mongoUri);

  // Skip attempting localhost MongoDB inside serverless environments
  if (isServerless && (!mongoUri || isLocalUri)) {
    isConnected = false;
    return false;
  }

  connectionPromise = (async () => {
    try {
      const conn = await mongoose.connect(mongoUri || 'mongodb://127.0.0.1:27017/institute_db', {
        serverSelectionTimeoutMS: 3000,
      });
      isConnected = true;
      console.log(`[MongoDB] Connected: ${conn.connection.host}`);
      return true;
    } catch (error) {
      console.warn(`[MongoDB Warning] Could not connect to MongoDB: ${error.message}`);
      console.log('[Data Store] Running in resilient fallback mode (Local JSON storage). Configure MONGODB_URI in environment variables for permanent cloud storage.');
      isConnected = false;
      return false;
    } finally {
      connectionPromise = null;
    }
  })();

  return connectionPromise;
};

const getIsConnected = () => isConnected && mongoose.connection.readyState === 1;

module.exports = { connectDB, getIsConnected };

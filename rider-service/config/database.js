const { MongoClient } = require('mongodb');

const dbConfig = {
     host: process.env.DB_HOST || 'mongodb-rider',
     port: process.env.DB_PORT || 27017,
     database: process.env.DB_NAME || 'rider_db'
};

let client;
let db;

const init = async () => {
     try {
          const connectionString = process.env.MONGO_URL || `mongodb://${dbConfig.host}:${dbConfig.port}`;
          const mongoOptions = {};

          if (process.env.MONGO_URL && process.env.MONGO_URL.includes('mongodb+srv://')) {
               mongoOptions.serverApi = { version: '1', strict: true, deprecationErrors: true };
          }

          client = new MongoClient(connectionString, mongoOptions);
          await client.connect();
          db = client.db(dbConfig.database);

          // Initialize indexes
          await initializeIndexes();
          console.log('Rider database initialized successfully');
     } catch (error) {
          console.error('Database initialization error:', error);
          throw error;
     }
};

const initializeIndexes = async () => {
     try {
          // Create indexes for riders collection
          const ridersCollection = db.collection('riders');
          await ridersCollection.createIndex({ email: 1 }, { unique: true });
          await ridersCollection.createIndex({ _id: 1 });
          // Index for stable external UUIDs; unique only when field exists to avoid conflicts with legacy docs
          await ridersCollection.createIndex(
               { rider_uuid: 1 },
               { unique: true, partialFilterExpression: { rider_uuid: { $exists: true } } }
          );

          // Create indexes for payment_instruments collection
          const paymentInstrumentsCollection = db.collection('payment_instruments');
          await paymentInstrumentsCollection.createIndex({ rider_id: 1 });
          await paymentInstrumentsCollection.createIndex({ _id: 1 });

          console.log('Indexes created successfully');
     } catch (error) {
          console.error('Error creating indexes:', error);
          throw error;
     }
};

const getDb = () => {
     if (!db) {
          throw new Error('Database not initialized');
     }
     return db;
};

const getClient = () => {
     if (!client) {
          throw new Error('MongoDB client not initialized');
     }
     return client;
};

module.exports = {
     init,
     getDb,
     getClient
};

const { MongoClient } = require('mongodb');

const dbConfig = {
     host: process.env.DB_HOST || 'mongodb-driver',
     port: process.env.DB_PORT || 27017,
     database: process.env.DB_NAME || 'driver_db'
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
          console.log('Driver database initialized successfully');
     } catch (error) {
          console.error('Database initialization error:', error);
          throw error;
     }
};

const initializeIndexes = async () => {
     try {
          // Create indexes for drivers collection
          const driversCollection = db.collection('drivers');
          await driversCollection.createIndex({ email: 1 }, { unique: true });
          await driversCollection.createIndex({ license_number: 1 }, { unique: true });
          await driversCollection.createIndex({ is_active: 1 });
          await driversCollection.createIndex({ _id: 1 });

          // Create indexes for vehicles collection
          const vehiclesCollection = db.collection('vehicles');
          await vehiclesCollection.createIndex({ driver_id: 1 });
          await vehiclesCollection.createIndex({ plate_number: 1 }, { unique: true });
          await vehiclesCollection.createIndex({ _id: 1 });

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

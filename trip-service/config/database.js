const { MongoClient } = require('mongodb');

const dbConfig = {
     host: process.env.DB_HOST || 'mongodb-trip',
     port: process.env.DB_PORT || 27017,
     database: process.env.DB_NAME || 'trip_db'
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
          console.log('Trip database initialized successfully');
     } catch (error) {
          console.error('Database initialization error:', error);
          throw error;
     }
};

const initializeIndexes = async () => {
     try {
          // Create indexes for trips collection
          const tripsCollection = db.collection('trips');
          await tripsCollection.createIndex({ rider_id: 1 });
          await tripsCollection.createIndex({ driver_id: 1 });
          await tripsCollection.createIndex({ status: 1 });
          await tripsCollection.createIndex({ requested_at: -1 });
          await tripsCollection.createIndex({ _id: 1 });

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

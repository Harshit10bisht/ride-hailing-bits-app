const db = require('../config/database');
const { ObjectId } = require('mongodb');
const { v4: uuidv4 } = require('uuid');

const getAllRiders = async (req, res, next) => {
     try {
          const database = db.getDb();
          const riders = await database.collection('riders')
               .find({})
               .sort({ created_at: -1 })
               .toArray();

          req.logger.info(`Retrieved ${riders.length} riders`);
          res.json({ data: riders, count: riders.length });
     } catch (error) {
          req.logger.error('Error fetching riders:', error);
          next(error);
     }
};

const getRiderById = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid rider ID format' });
          }

          const database = db.getDb();
          const rider = await database.collection('riders')
               .findOne({ _id: new ObjectId(id) });

          if (!rider) {
               return res.status(404).json({ error: 'Rider not found' });
          }

          req.logger.info(`Retrieved rider ${id}`);
          res.json({ data: rider });
     } catch (error) {
          req.logger.error('Error fetching rider:', error);
          next(error);
     }
};

const createRider = async (req, res, next) => {
     try {
          const { name, email, phone } = req.body;

          if (!name || !email) {
               return res.status(400).json({ error: 'Name and email are required' });
          }

          const database = db.getDb();
          const now = new Date();

          const rider = {
               rider_uuid: uuidv4(),
               name,
               email,
               phone: phone || null,
               created_at: now,
               updated_at: now
          };

          try {
               const result = await database.collection('riders').insertOne(rider);
               const createdRider = await database.collection('riders')
                    .findOne({ _id: result.insertedId });

               req.logger.info(`Created rider ${result.insertedId}`);
               res.status(201).json({ data: createdRider });
          } catch (error) {
               if (error.code === 11000) { // MongoDB duplicate key error
                    return res.status(409).json({ error: 'Email already exists in db' });
               }
               throw error;
          }
     } catch (error) {
          req.logger.error('Error creating rider:', error);
          next(error);
     }
};

const updateRider = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid rider ID format' });
          }

          const { name, email, phone } = req.body;
          const database = db.getDb();

          const updates = {};
          if (name) updates.name = name;
          if (email) updates.email = email;
          if (phone !== undefined) updates.phone = phone;

          if (Object.keys(updates).length === 0) {
               return res.status(400).json({ error: 'No fields to update' });
          }

          updates.updated_at = new Date();

          try {
               const result = await database.collection('riders').findOneAndUpdate(
                    { _id: new ObjectId(id) },
                    { $set: updates },
                    { returnDocument: 'after' }
               );

               if (!result.value) {
                    return res.status(404).json({ error: 'Rider not found' });
               }

               req.logger.info(`Updated rider ${id}`);
               res.json({ data: result.value });
          } catch (error) {
               if (error.code === 11000) { // MongoDB duplicate key error
                    return res.status(409).json({ error: 'Email already exists' });
               }
               throw error;
          }
     } catch (error) {
          req.logger.error('Error updating rider:', error);
          next(error);
     }
};

const deleteRider = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid rider ID format' });
          }

          const database = db.getDb();

          const rider = await database.collection('riders')
               .findOne({ _id: new ObjectId(id) });

          if (!rider) {
               return res.status(404).json({ error: 'Rider not found' });
          }

          // Delete rider and associated payment instruments
          await database.collection('riders').deleteOne({ _id: new ObjectId(id) });
          await database.collection('payment_instruments').deleteMany({ rider_id: id });

          req.logger.info(`Deleted rider ${id}`);
          res.status(204).send();
     } catch (error) {
          req.logger.error('Error deleting rider:', error);
          next(error);
     }
};

module.exports = {
     getAllRiders,
     getRiderById,
     createRider,
     updateRider,
     deleteRider
};

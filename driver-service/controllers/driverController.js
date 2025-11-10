const db = require('../config/database');
const { ObjectId } = require('mongodb');

const getAllDrivers = async (req, res, next) => {
     try {
          const database = db.getDb();

          // Get all drivers and populate vehicle information
          const drivers = await database.collection('drivers')
               .aggregate([
                    {
                         $lookup: {
                              from: 'vehicles',
                              let: { driverId: { $toString: '$_id' } },
                              pipeline: [
                                   {
                                        $match: {
                                             $expr: {
                                                  $eq: ['$driver_id', '$$driverId']
                                             }
                                        }
                                   }
                              ],
                              as: 'vehicle'
                         }
                    },
                    {
                         $unwind: {
                              path: '$vehicle',
                              preserveNullAndEmptyArrays: true
                         }
                    },
                    {
                         $sort: { created_at: -1 }
                    },
                    {
                         $project: {
                              _id: 1,
                              name: 1,
                              email: 1,
                              phone: 1,
                              license_number: 1,
                              is_active: 1,
                              rating: 1,
                              total_trips: 1,
                              created_at: 1,
                              updated_at: 1,
                              make: '$vehicle.make',
                              model: '$vehicle.model',
                              plate_number: '$vehicle.plate_number',
                              color: '$vehicle.color',
                              year: '$vehicle.year'
                         }
                    }
               ])
               .toArray();

          req.logger.info(`Retrieved ${drivers.length} drivers`);
          res.json({ data: drivers, count: drivers.length });
     } catch (error) {
          req.logger.error('Error fetching drivers:', error);
          next(error);
     }
};

const getActiveDrivers = async (req, res, next) => {
     try {
          const database = db.getDb();

          // Get active drivers and populate vehicle information
          const drivers = await database.collection('drivers')
               .aggregate([
                    {
                         $match: { is_active: true }
                    },
                    {
                         $lookup: {
                              from: 'vehicles',
                              let: { driverId: { $toString: '$_id' } },
                              pipeline: [
                                   {
                                        $match: {
                                             $expr: {
                                                  $eq: ['$driver_id', '$$driverId']
                                             }
                                        }
                                   }
                              ],
                              as: 'vehicle'
                         }
                    },
                    {
                         $unwind: {
                              path: '$vehicle',
                              preserveNullAndEmptyArrays: true
                         }
                    },
                    {
                         $sort: { created_at: -1 }
                    },
                    {
                         $project: {
                              _id: 1,
                              name: 1,
                              email: 1,
                              phone: 1,
                              license_number: 1,
                              is_active: 1,
                              rating: 1,
                              total_trips: 1,
                              created_at: 1,
                              updated_at: 1,
                              make: '$vehicle.make',
                              model: '$vehicle.model',
                              plate_number: '$vehicle.plate_number',
                              color: '$vehicle.color',
                              year: '$vehicle.year'
                         }
                    }
               ])
               .toArray();

          req.logger.info(`Retrieved ${drivers.length} active drivers`);
          res.json({ data: drivers, count: drivers.length });
     } catch (error) {
          req.logger.error('Error fetching active drivers:', error);
          next(error);
     }
};

const getDriverById = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid driver ID format' });
          }

          const database = db.getDb();

          const drivers = await database.collection('drivers')
               .aggregate([
                    {
                         $match: { _id: new ObjectId(id) }
                    },
                    {
                         $lookup: {
                              from: 'vehicles',
                              let: { driverId: { $toString: '$_id' } },
                              pipeline: [
                                   {
                                        $match: {
                                             $expr: {
                                                  $eq: ['$driver_id', '$$driverId']
                                             }
                                        }
                                   }
                              ],
                              as: 'vehicle'
                         }
                    },
                    {
                         $unwind: {
                              path: '$vehicle',
                              preserveNullAndEmptyArrays: true
                         }
                    },
                    {
                         $project: {
                              _id: 1,
                              name: 1,
                              email: 1,
                              phone: 1,
                              license_number: 1,
                              is_active: 1,
                              rating: 1,
                              total_trips: 1,
                              created_at: 1,
                              updated_at: 1,
                              make: '$vehicle.make',
                              model: '$vehicle.model',
                              plate_number: '$vehicle.plate_number',
                              color: '$vehicle.color',
                              year: '$vehicle.year'
                         }
                    }
               ])
               .toArray();

          if (drivers.length === 0) {
               return res.status(404).json({ error: 'Driver not found' });
          }

          req.logger.info(`Retrieved driver ${id}`);
          res.json({ data: drivers[0] });
     } catch (error) {
          req.logger.error('Error fetching driver:', error);
          next(error);
     }
};

const createDriver = async (req, res, next) => {
     try {
          const { name, email, phone, license_number, make, model, year, plate_number, color } = req.body;

          if (!name || !email || !license_number) {
               return res.status(400).json({ error: 'Name, email, and license_number are required' });
          }

          const database = db.getDb();
          const session = db.getClient().startSession();

          try {
               await session.withTransaction(async () => {
                    const now = new Date();
                    const driver = {
                         name,
                         email,
                         phone: phone || null,
                         license_number,
                         is_active: true,
                         rating: 0.00,
                         total_trips: 0,
                         created_at: now,
                         updated_at: now
                    };

                    const driverResult = await database.collection('drivers').insertOne(driver, { session });
                    const driverId = driverResult.insertedId.toString();

                    if (make && model && plate_number) {
                         const vehicle = {
                              driver_id: driverId,
                              make,
                              model,
                              year: year || null,
                              plate_number,
                              color: color || null,
                              created_at: now
                         };
                         await database.collection('vehicles').insertOne(vehicle, { session });
                    }

                    // Fetch the created driver with vehicle
                    const createdDriver = await database.collection('drivers')
                         .aggregate([
                              {
                                   $match: { _id: driverResult.insertedId }
                              },
                              {
                                   $lookup: {
                                        from: 'vehicles',
                                        let: { driverId: { $toString: '$_id' } },
                                        pipeline: [
                                             {
                                                  $match: {
                                                       $expr: {
                                                            $eq: ['$driver_id', '$$driverId']
                                                       }
                                                  }
                                             }
                                        ],
                                        as: 'vehicle'
                                   }
                              },
                              {
                                   $unwind: {
                                        path: '$vehicle',
                                        preserveNullAndEmptyArrays: true
                                   }
                              },
                              {
                                   $project: {
                                        _id: 1,
                                        name: 1,
                                        email: 1,
                                        phone: 1,
                                        license_number: 1,
                                        is_active: 1,
                                        rating: 1,
                                        total_trips: 1,
                                        created_at: 1,
                                        updated_at: 1,
                                        make: '$vehicle.make',
                                        model: '$vehicle.model',
                                        plate_number: '$vehicle.plate_number',
                                        color: '$vehicle.color',
                                        year: '$vehicle.year'
                                   }
                              }
                         ], { session })
                         .toArray();

                    req.logger.info(`Created driver ${driverId}`);
                    res.status(201).json({ data: createdDriver[0] });
               });
          } catch (error) {
               if (error.code === 11000) {
                    return res.status(409).json({ error: 'Email or license number already exists' });
               }
               throw error;
          } finally {
               await session.endSession();
          }
     } catch (error) {
          req.logger.error('Error creating driver:', error);
          next(error);
     }
};

const updateDriver = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid driver ID format' });
          }

          const { name, email, phone, license_number } = req.body;
          const database = db.getDb();

          const updates = {};
          if (name) updates.name = name;
          if (email) updates.email = email;
          if (phone !== undefined) updates.phone = phone;
          if (license_number) updates.license_number = license_number;

          if (Object.keys(updates).length === 0) {
               return res.status(400).json({ error: 'No fields to update' });
          }

          updates.updated_at = new Date();

          try {
               const result = await database.collection('drivers').findOneAndUpdate(
                    { _id: new ObjectId(id) },
                    { $set: updates },
                    { returnDocument: 'after' }
               );

               if (!result.value) {
                    return res.status(404).json({ error: 'Driver not found' });
               }

               // Fetch driver with vehicle
               const updatedDrivers = await database.collection('drivers')
                    .aggregate([
                         {
                              $match: { _id: new ObjectId(id) }
                         },
                         {
                              $lookup: {
                                   from: 'vehicles',
                                   localField: '_id',
                                   foreignField: 'driver_id',
                                   as: 'vehicle'
                              }
                         },
                         {
                              $unwind: {
                                   path: '$vehicle',
                                   preserveNullAndEmptyArrays: true
                              }
                         },
                         {
                              $project: {
                                   _id: 1,
                                   name: 1,
                                   email: 1,
                                   phone: 1,
                                   license_number: 1,
                                   is_active: 1,
                                   rating: 1,
                                   total_trips: 1,
                                   created_at: 1,
                                   updated_at: 1,
                                   make: '$vehicle.make',
                                   model: '$vehicle.model',
                                   plate_number: '$vehicle.plate_number',
                                   color: '$vehicle.color',
                                   year: '$vehicle.year'
                              }
                         }
                    ])
                    .toArray();

               req.logger.info(`Updated driver ${id}`);
               res.json({ data: updatedDrivers[0] });
          } catch (error) {
               if (error.code === 11000) {
                    return res.status(409).json({ error: 'Email or license number already exists' });
               }
               throw error;
          }
     } catch (error) {
          req.logger.error('Error updating driver:', error);
          next(error);
     }
};

const updateDriverStatus = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid driver ID format' });
          }

          const { is_active } = req.body;

          if (typeof is_active !== 'boolean') {
               return res.status(400).json({ error: 'is_active must be a boolean' });
          }

          const database = db.getDb();

          const result = await database.collection('drivers').findOneAndUpdate(
               { _id: new ObjectId(id) },
               {
                    $set: {
                         is_active,
                         updated_at: new Date()
                    }
               },
               { returnDocument: 'after' }
          );

          if (!result) {
               return res.status(404).json({ error: 'Driver not found' });
          }

          // Fetch driver with vehicle
          const updatedDrivers = await database.collection('drivers')
               .aggregate([
                    {
                         $match: { _id: new ObjectId(id) }
                    },
                    {
                         $lookup: {
                              from: 'vehicles',
                              let: { driverId: { $toString: '$_id' } },
                              pipeline: [
                                   {
                                        $match: {
                                             $expr: {
                                                  $eq: ['$driver_id', '$$driverId']
                                             }
                                        }
                                   }
                              ],
                              as: 'vehicle'
                         }
                    },
                    {
                         $unwind: {
                              path: '$vehicle',
                              preserveNullAndEmptyArrays: true
                         }
                    },
                    {
                         $project: {
                              _id: 1,
                              name: 1,
                              email: 1,
                              phone: 1,
                              license_number: 1,
                              is_active: 1,
                              rating: 1,
                              total_trips: 1,
                              created_at: 1,
                              updated_at: 1,
                              make: '$vehicle.make',
                              model: '$vehicle.model',
                              plate_number: '$vehicle.plate_number',
                              color: '$vehicle.color',
                              year: '$vehicle.year'
                         }
                    }
               ])
               .toArray();

          req.logger.info(`Updated driver ${id} status to ${is_active}`);
          res.json({ data: updatedDrivers[0] });
     } catch (error) {
          req.logger.error('Error updating driver status:', error);
          next(error);
     }
};



const deleteDriver = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid driver ID format' });
          }

          const database = db.getDb();

          const driver = await database.collection('drivers')
               .findOne({ _id: new ObjectId(id) });

          if (!driver) {
               return res.status(404).json({ error: 'Driver not found' });
          }

          // Delete driver and associated vehicles
          await database.collection('drivers').deleteOne({ _id: new ObjectId(id) });
          await database.collection('vehicles').deleteMany({ driver_id: id });

          req.logger.info(`Deleted driver ${id}`);
          res.status(204).send();
     } catch (error) {
          req.logger.error('Error deleting driver:', error);
          next(error);
     }
};

module.exports = {
     getAllDrivers,
     getActiveDrivers,
     getDriverById,
     createDriver,
     updateDriver,
     updateDriverStatus,
     deleteDriver
};

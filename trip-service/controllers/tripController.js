const db = require('../config/database');
const externalService = require('../services/externalService');
const { ObjectId } = require('mongodb');

const getAllTrips = async (req, res, next) => {
     try {
          const database = db.getDb();
          const trips = await database.collection('trips')
               .find({})
               .sort({ requested_at: -1 })
               .limit(100)
               .toArray();

          req.logger.info(`Retrieved ${trips.length} trips`);
          res.json({ data: trips, count: trips.length });
     } catch (error) {
          req.logger.error('Error fetching trips:', error);
          next(error);
     }
};

const getTripById = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid trip ID format' });
          }

          const database = db.getDb();
          const trip = await database.collection('trips')
               .findOne({ _id: new ObjectId(id) });

          if (!trip) {
               return res.status(404).json({ error: 'Trip not found' });
          }

          req.logger.info(`Retrieved trip ${id}`);
          res.json({ data: trip });
     } catch (error) {
          req.logger.error('Error fetching trip:', error);
          next(error);
     }
};

const createTrip = async (req, res, next) => {
     try {
          const {
               rider_id,
               pickup_latitude,
               pickup_longitude,
               dropoff_latitude,
               dropoff_longitude,
               pickup_address,
               dropoff_address
          } = req.body;

          if (!rider_id || !pickup_latitude || !pickup_longitude || !dropoff_latitude || !dropoff_longitude) {
               return res.status(400).json({ error: 'Missing required fields' });
          }

          // Validate rider exists
          try {
               await externalService.callRiderService(`/v1/riders/${rider_id}`, req.correlationId);
          } catch (error) {
               return res.status(404).json({ error: 'Rider not found' });
          }

          // Calculate distance (simplified - in production, use proper geolocation service)
          const distance = calculateDistance(
               pickup_latitude, pickup_longitude,
               dropoff_latitude, dropoff_longitude
          );

          // Get active drivers and assign one (simplified - round-robin)
          let driver = null;
          try {
               const driversResponse = await externalService.callDriverService('/v1/drivers/active', req.correlationId);
               if (driversResponse.data && driversResponse.data.length > 0) {
                    // Simple round-robin or random selection
                    driver = driversResponse.data[Math.floor(Math.random() * driversResponse.data.length)];
               }
          } catch (error) {
               req.logger.warn('Could not fetch active drivers:', error.message);
          }

          const baseFare = 5.0; // Base fare in currency units
          const ratePerKm = 1.5;
          const surge = calculateSurge();
          const fare = baseFare + (distance * ratePerKm * surge);

          const database = db.getDb();
          const now = new Date();

          const trip = {
               rider_id: rider_id.toString(),
               driver_id: driver ? (driver._id || driver.id).toString() : null,
               pickup_latitude,
               pickup_longitude,
               dropoff_latitude,
               dropoff_longitude,
               pickup_address: pickup_address || null,
               dropoff_address: dropoff_address || null,
               status: 'REQUESTED',
               distance_km: distance,
               base_fare: baseFare,
               surge_multiplier: surge,
               total_fare: fare,
               estimated_duration_minutes: null,
               actual_duration_minutes: null,
               requested_at: now,
               accepted_at: null,
               started_at: null,
               completed_at: null,
               cancelled_at: null,
               cancellation_reason: null
          };

          const result = await database.collection('trips').insertOne(trip);
          const createdTrip = await database.collection('trips')
               .findOne({ _id: result.insertedId });

          req.logger.info(`Created trip ${result.insertedId} for rider ${rider_id}`);
          res.status(201).json({ data: createdTrip });
     } catch (error) {
          req.logger.error('Error creating trip:', error);
          next(error);
     }
};

const acceptTrip = async (req, res, next) => {
     try {
          const { id } = req.params;
          const { driver_id } = req.body;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid trip ID format' });
          }

          if (!driver_id) {
               return res.status(400).json({ error: 'driver_id is required' });
          }

          // Validate driver exists and is active
          try {
               const driverResponse = await externalService.callDriverService(`/v1/drivers/${driver_id}`, req.correlationId);
               const driver = driverResponse.data;
               console.log('Driver data:', driver);
               if (!driver.is_active) {
                    return res.status(400).json({ error: 'Driver is not active' });
               }
          } catch (error) {
               return res.status(404).json({ error: 'Driver not found' });
          }

          const database = db.getDb();
          const trip = await database.collection('trips')
               .findOne({ _id: new ObjectId(id) });

          if (!trip) {
               return res.status(404).json({ error: 'Trip not found' });
          }

          if (trip.status !== 'REQUESTED') {
               return res.status(400).json({ error: `Trip cannot be accepted. Current status: ${trip.status}` });
          }

          const result = await database.collection('trips').findOneAndUpdate(
               { _id: new ObjectId(id) },
               {
                    $set: {
                         driver_id: driver_id.toString(),
                         status: 'ACCEPTED',
                         accepted_at: new Date()
                    }
               },
               { returnDocument: 'after' }
          );
          
          req.logger.info(`Trip ${id} accepted by driver ${driver_id}`);
          try {
               await externalService.callDriverService(
                    `/v1/drivers/${driver_id}/status`,
                    { is_active: false },
                    req.correlationId,
                    'PATCH'
               );
               req.logger.info(`Driver ${driver_id} marked inactive`);
          } catch (err) {
               req.logger.warn(`Failed to mark driver inactive: ${err.message}`);
          }
          res.json({ data: result });
     } catch (error) {
          req.logger.error('Error accepting trip:', error);
          next(error);
     }
};

const completeTrip = async (req, res, next) => {
     try {
          const { id } = req.params;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid trip ID format' });
          }

          const database = db.getDb();
          const trip = await database.collection('trips')
               .findOne({ _id: new ObjectId(id) });

          if (!trip) {
               return res.status(404).json({ error: 'Trip not found' });
          }

          // Validate trip state
          if (trip.status !== 'ACCEPTED' && trip.status !== 'ONGOING') {
               return res.status(400).json({ error: `Trip cannot be completed. Current status: ${trip.status}` });
          }

          // Validate required trip data
          if (!trip.driver_id) {
               return res.status(400).json({ error: 'Trip has no assigned driver' });
          }
          
          if (!trip.rider_id) {
               return res.status(400).json({ error: 'Trip has no assigned rider' });
          }

          if (typeof trip.total_fare !== 'number' || trip.total_fare <= 0) {
               return res.status(400).json({ error: 'Invalid trip fare' });
          }

          // Verify trip still exists and hasn't been modified
          const currentTrip = await database.collection('trips')
               .findOne({ 
                    _id: new ObjectId(id),
                    status: { $in: ['ACCEPTED', 'ONGOING'] }
               });

          if (!currentTrip) {
               return res.status(400).json({ 
                    error: 'Trip not found or status has changed' 
               });
          }

          // Calculate actual duration (simplified)
          const actualDuration = trip.estimated_duration_minutes || 15;
          const now = new Date();

          // Update trip status to ONGOING first if not already
          let updateFields = {
               status: 'COMPLETED',
               completed_at: now,
               actual_duration_minutes: actualDuration
          };

          if (trip.status === 'ACCEPTED') {
               updateFields.started_at = now;
          }

          // Log the update attempt
          req.logger.info(`Attempting to complete trip ${id}`, { updateFields });

          const result = await database.collection('trips').findOneAndUpdate(
               { _id: new ObjectId(id) },
               { $set: updateFields },
               { 
                    returnDocument: 'after',
                    includeResultMetadata: true 
               }
          );

          // Log the result for debugging
          req.logger.info(`Update result for trip ${id}:`, { 
               hasResult: !!result,
               hasValue: !!result?.value,
               status: updateFields.status 
          });

          if (!result?.value) {
               req.logger.error(`Failed to update trip ${id}`, { result });
               return res.status(404).json({ error: 'Trip not found or update failed' });
          }

          const completedTrip = result.value;

          if (!completedTrip.total_fare) {
               return res.status(400).json({ error: 'Trip fare not calculated properly' });
          }

          // Call payment service to charge
          let paymentResult;
          try {
               req.logger.info(`Processing payment for trip ${id}`);
               
               paymentResult = await externalService.callPaymentService(`/v1/payments/charge`, {
                    trip_id: id,
                    rider_id: trip.rider_id,
                    amount: completedTrip.total_fare,
                    currency: 'USD',
                    idempotency_key: `trip_${id}_${Date.now()}`
               }, req.correlationId);
               
               req.logger.info(`Payment processed for trip ${id}`);
          } catch (error) {
               req.logger.error(`Payment failed for trip ${id}:`, error.message);
               paymentResult = { error: 'Payment processing failed' };
          }

          // Mark driver as active again
          try {
               await externalService.callDriverService(     
                    `/v1/drivers/${trip.driver_id}/status`,
                    { is_active: true },
                    req.correlationId,
                    'PATCH'
               );
               req.logger.info(`Driver ${trip.driver_id} marked active`);
          } catch (err) {
               req.logger.warn(`Failed to mark driver active: ${err.message}`);
          }

          // Prepare clean response with essential trip and payment info
          const tripResponse = {
               trip: {
                    id: completedTrip._id,
                    status: completedTrip.status,
                    pickup_address: completedTrip.pickup_address,
                    dropoff_address: completedTrip.dropoff_address,
                    distance_km: completedTrip.distance_km,
                    total_fare: completedTrip.total_fare,
                    completed_at: completedTrip.completed_at
               },
               payment: {
                    status: paymentResult.error ? 'FAILED' : 'COMPLETED',
                    details: paymentResult.error ? { error: paymentResult.error } : paymentResult.data
               },
               receipt :{
                    details: paymentResult.error ? null : paymentResult.receipt
               }
          };

          req.logger.info(`Trip ${id} completed with payment status: ${tripResponse.payment.status}`);
          res.json({ data: tripResponse });
     } catch (error) {
          req.logger.error('Error completing trip:', error);
          next(error);
     }
};

const cancelTrip = async (req, res, next) => {
     try {
          const { id } = req.params;
          const { cancellation_reason } = req.body;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid trip ID format' });
          }

          const database = db.getDb();
          const trip = await database.collection('trips')
               .findOne({ _id: new ObjectId(id) });

          if (!trip) {
               return res.status(404).json({ error: 'Trip not found' });
          }

          if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED') {
               return res.status(400).json({ error: `Trip cannot be cancelled. Current status: ${trip.status}` });
          }

          const result = await database.collection('trips').findOneAndUpdate(
               { _id: new ObjectId(id) },
               {
                    $set: {
                         status: 'CANCELLED',
                         cancelled_at: new Date(),
                         cancellation_reason: cancellation_reason || null
                    }
               },
               { returnDocument: 'after' }
          );

          req.logger.info(`Trip ${id} cancelled`);
          res.json({ data: result });
     } catch (error) {
          req.logger.error('Error cancelling trip:', error);
          next(error);
     }
};

const updateTrip = async (req, res, next) => {
     try {
          const { id } = req.params;
          const updates = req.body;

          if (!ObjectId.isValid(id)) {
               return res.status(400).json({ error: 'Invalid trip ID format' });
          }

          const database = db.getDb();
          const allowedFields = ['pickup_address', 'dropoff_address', 'estimated_duration_minutes'];
          const updateFields = {};

          for (const field of allowedFields) {
               if (updates[field] !== undefined) {
                    updateFields[field] = updates[field];
               }
          }

          if (Object.keys(updateFields).length === 0) {
               return res.status(400).json({ error: 'No valid fields to update' });
          }

          const result = await database.collection('trips').findOneAndUpdate(
               { _id: new ObjectId(id) },
               { $set: updateFields },
               { returnDocument: 'after' }
          );

          if (!result.value) {
               return res.status(404).json({ error: 'Trip not found' });
          }

          req.logger.info(`Updated trip ${id}`);
          res.json({ data: result.value });
     } catch (error) {
          req.logger.error('Error updating trip:', error);
          next(error);
     }
};

// Helper functions
function calculateDistance(lat1, lon1, lat2, lon2) {
     const R = 6371; // Earth's radius in km
     const dLat = toRad(lat2 - lat1);
     const dLon = toRad(lon2 - lon1);
     const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
     return R * c;
}

function toRad(degrees) {
     return degrees * (Math.PI / 180);
}

function calculateSurge() {
     // Simple surge calculation - in production, use real-time demand data
     const surges = [1.0, 1.2, 1.5];
     return surges[Math.floor(Math.random() * surges.length)];
}

module.exports = {
     getAllTrips,
     getTripById,
     createTrip,
     acceptTrip,
     completeTrip,
     cancelTrip,
     updateTrip
};

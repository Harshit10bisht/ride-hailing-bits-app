module.exports = {
     driverService: process.env.DRIVER_SERVICE_URL || 'http://driver-service:3002',
     riderService: process.env.RIDER_SERVICE_URL || 'http://rider-service:3001',
     paymentService: process.env.PAYMENT_SERVICE_URL || 'http://payment-service:3004'
};

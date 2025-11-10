const axios = require('axios');
const services = require('../config/services');

const callDriverService = async (endpoint, data = null, correlationId, method = 'GET') => {
     try {
          const config = {
               headers: { 'X-Correlation-Id': correlationId },
               timeout: 5000
          };

          let response;
          const url = `${services.driverService}${endpoint}`;

          switch (method.toUpperCase()) {
               case 'PATCH':
                    response = await axios.patch(url, data, config);
                    break;
               case 'POST':
                    response = await axios.post(url, data, config);
                    break;
               case 'PUT':
                    response = await axios.put(url, data, config);
                    break;
               case 'DELETE':
                    response = await axios.delete(url, config);
                    break;
               default: // GET
                    response = await axios.get(url, config);
          }
          
          return response.data;
     } catch (error) {
          if (error.response) {
               throw new Error(`Driver service error: ${error.response.status} - ${error.response.data.error || error.message}`);
          }
          throw new Error(`Driver service unavailable: ${error.message}`);
     }
};

const callRiderService = async (endpoint, correlationId) => {
     try {
          const response = await axios.get(`${services.riderService}${endpoint}`, {
               headers: { 'X-Correlation-Id': correlationId },
               timeout: 5000
          });
          return response.data;
     } catch (error) {
          if (error.response) {
               throw new Error(`Rider service error: ${error.response.status} - ${error.response.data.error || error.message}`);
          }
          throw new Error(`Rider service unavailable: ${error.message}`);
     }
};

const callPaymentService = async (endpoint, data, correlationId) => {
     try {
          const response = await axios.post(`${services.paymentService}${endpoint}`, data, {
               headers: { 'X-Correlation-Id': correlationId },
               timeout: 10000
          });
          return response.data;
     } catch (error) {
          if (error.response) {
               throw new Error(`Payment service error: ${error.response.status} - ${error.response.data.error || error.message}`);
          }
          throw new Error(`Payment service unavailable: ${error.message}`);
     }
};

module.exports = {
     callDriverService,
     callRiderService,
     callPaymentService
};

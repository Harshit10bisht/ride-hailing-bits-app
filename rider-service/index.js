require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createLogger, format, transports } = require('winston');
const { v4: uuidv4 } = require('uuid');
const riderRoutes = require('./routes/riderRoutes');
const db = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3001;

// Logger setup
const logger = createLogger({
     format: format.combine(
          format.timestamp(),
          format.json()
     ),
     transports: [
          new transports.Console(),
          new transports.File({ filename: 'logs/rider-service.log' })
     ]
});

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware with correlation ID
app.use((req, res, next) => {
     req.correlationId = req.headers['x-correlation-id'] || uuidv4();
     req.logger = logger.child({ correlationId: req.correlationId });
     req.logger.info({
          method: req.method,
          path: req.path,
          ip: req.ip
     });
     res.setHeader('X-Correlation-Id', req.correlationId);
     next();
});

// Health check
app.get('/health', (req, res) => {
     res.status(200).json({ status: 'healthy', service: 'rider-service' });
});

// Routes
app.use('/v1/riders', riderRoutes);

// Error handling
app.use((err, req, res, next) => {
     req.logger.error({
          error: err.message,
          stack: err.stack
     });
     res.status(err.status || 500).json({
          error: err.message || 'Internal server error',
          correlationId: req.correlationId
     });
});

// Initialize database and start server
db.init().then(() => {
     app.listen(PORT, () => {
          logger.info(`Rider Service running on port ${PORT}`);
     });
}).catch(err => {
     logger.error('Failed to initialize database:', err);
     process.exit(1);
});

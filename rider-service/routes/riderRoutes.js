const express = require('express');
const router = express.Router();
const riderController = require('../controllers/riderController');

// GET /v1/riders - List all riders
router.get('/', riderController.getAllRiders);

// GET /v1/riders/:id - Get rider by ID
router.get('/:id', riderController.getRiderById);

// POST /v1/riders - Create new rider
router.post('/', riderController.createRider);

// PUT /v1/riders/:id - Update rider
router.put('/:id', riderController.updateRider);

// DELETE /v1/riders/:id - Delete rider
router.delete('/:id', riderController.deleteRider);

module.exports = router;

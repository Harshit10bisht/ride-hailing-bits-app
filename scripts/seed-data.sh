#!/bin/bash

# Seed Data Script for Ride-Hailing Platform

BASE_URL="${1:-http://localhost:3001}"

echo "🌱 Seeding data..."

# Create Riders
echo "Creating riders..."
for i in {1..10}; do
    curl -s -X POST "$BASE_URL/v1/riders" \
        -H "Content-Type: application/json" \
        -d "{\"name\":\"Rider $i\",\"email\":\"rider$i@example.com\",\"phone\":\"+123456789$i\"}" \
        > /dev/null
done

echo "✅ Seeded 10 riders"

echo ""
echo "Access services at:"
echo "  Rider Service: http://localhost:3001"
echo "  Driver Service: http://localhost:3002"
echo "  Trip Service: http://localhost:3003"
echo "  Payment Service: http://localhost:3004"

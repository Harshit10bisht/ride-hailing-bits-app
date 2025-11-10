# Quick Start Guide

## 🚀 Get Started in 5 Minutes

### Option 1: Docker Compose (Easiest)

```bash
# 1. Start all services
docker-compose up -d --build

# 2. Wait for services to be ready (30 seconds)
sleep 30

# 3. Test the system
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
curl http://localhost:3004/health

# 4. Create a rider
curl -X POST http://localhost:3001/v1/riders \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com"}'

# Done! 🎉
```

### Option 2: Kubernetes with Minikube

```bash
# 1. Start Minikube
minikube start --memory=4096 --cpus=2

# 2. Configure Docker
eval $(minikube docker-env)

# 3. Build images
docker build -t rider-service:latest ./rider-service
docker build -t driver-service:latest ./driver-service
docker build -t trip-service:latest ./trip-service
docker build -t payment-service:latest ./payment-service

# 4. Deploy
kubectl apply -f k8s/

# 5. Wait for pods
kubectl wait --for=condition=ready pod --all --timeout=300s

# 6. Port forward
kubectl port-forward svc/rider-service 3001:3001 &
kubectl port-forward svc/driver-service 3002:3002 &
kubectl port-forward svc/trip-service 3003:3003 &
kubectl port-forward svc/payment-service 3004:3004 &

# Done! 🎉
```

## 📝 Test Complete Flow

```bash
# 1. Create Rider
RIDER_ID=$(curl -s -X POST http://localhost:3001/v1/riders \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Rider","email":"rider@test.com"}' \
  | jq -r '.data.id')

# 2. Create Driver
DRIVER_ID=$(curl -s -X POST http://localhost:3002/v1/drivers \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Driver","email":"driver@test.com","license_number":"TEST123","make":"Toyota","model":"Camry","plate_number":"TEST123"}' \
  | jq -r '.data.id')

# 3. Create Trip
TRIP_ID=$(curl -s -X POST http://localhost:3003/v1/trips \
  -H "Content-Type: application/json" \
  -d "{\"rider_id\":$RIDER_ID,\"pickup_latitude\":37.7749,\"pickup_longitude\":-122.4194,\"dropoff_latitude\":37.7849,\"dropoff_longitude\":-122.4094}" \
  | jq -r '.data.id')

# 4. Accept Trip
curl -X POST http://localhost:3003/v1/trips/$TRIP_ID/accept \
  -H "Content-Type: application/json" \
  -d "{\"driver_id\":$DRIVER_ID}"

# 5. Complete Trip (triggers payment)
curl -X POST http://localhost:3003/v1/trips/$TRIP_ID/complete

# 6. Check Payment
curl http://localhost:3004/v1/payments/trip/$TRIP_ID
```

## 🛑 Stop Services

### Docker Compose
```bash
docker-compose down
```

### Kubernetes
```bash
kubectl delete -f k8s/
```

## 📚 Next Steps

- Read the full [README.md](README.md) for detailed documentation
- Explore API endpoints in the README
- Check monitoring and logging sections
- Review database design diagrams

## 🆘 Need Help?

- Check logs: `docker-compose logs -f` or `kubectl logs -l app=rider-service`
- Verify health: `curl http://localhost:3001/health`
- See troubleshooting section in README.md

# Ride-Hailing Microservices Platform

A comprehensive microservices-based ride-hailing platform built with Node.js, implementing the database-per-service pattern with independent, scalable services.

## 📋 Table of Contents

- [Architecture Overview](#architecture-overview)
- [Microservices](#microservices)
- [Database Design](#database-design)
- [Inter-Service Communication](#inter-service-communication)
- [Prerequisites](#prerequisites)
- [Local Development with Docker Compose](#local-development-with-docker-compose)
- [Kubernetes Deployment (Minikube)](#kubernetes-deployment-minikube)
- [Monitoring and Logging](#monitoring-and-logging)
- [API Documentation](#api-documentation)
- [Testing the System](#testing-the-system)

## 🏗️ Architecture Overview

This platform implements a microservices architecture with the following principles:

- **Database-Per-Service Pattern**: Each service owns its independent database
- **Loose Coupling**: Services communicate via REST APIs, no shared database tables
- **Independent Deployment**: Each service can be deployed and scaled independently
- **Horizontal Scaling**: Services support multiple replicas for load distribution
- **Observability**: Structured logging with correlation IDs and health checks

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Ride-Hailing Platform                     │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Rider      │  │   Driver     │  │    Trip      │      │
│  │   Service    │  │   Service    │  │   Service    │      │
│  │   :3001      │  │   :3002      │  │   :3003      │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │               │
│    ┌────▼────┐        ┌────▼────┐       ┌────▼────┐        │
│    │Rider DB │        │Driver DB│       │Trip DB  │        │
│    │(MySQL)  │        │(MySQL)  │       │(MySQL)  │        │
│    └─────────┘        └─────────┘       └─────────┘        │
│                                                               │
│         ┌──────────────────────────────────┐                │
│         │      Payment Service :3004       │                │
│         └──────────────┬───────────────────┘                │
│                        │                                     │
│                   ┌────▼────┐                               │
│                   │Payment  │                               │
│                   │DB (MySQL)│                              │
│                   └─────────┘                               │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

### Context Map

```
Rider Service
  ├─ Owns: rider profiles, payment instruments
  └─ Exposes: /v1/riders endpoints
      └─ Accessed by: Trip Service, Payment Service

Driver Service
  ├─ Owns: driver profiles, vehicles, availability status
  └─ Exposes: /v1/drivers endpoints
      └─ Accessed by: Trip Service

Trip Service
  ├─ Owns: trip lifecycle, routing, driver assignment
  ├─ Exposes: /v1/trips endpoints
  ├─ Calls: Driver Service (driver info), Rider Service (rider validation)
  └─ Calls: Payment Service (charge payment on completion)

Payment Service
  ├─ Owns: payments, receipts, refunds, transaction records
  ├─ Exposes: /v1/payments endpoints
  ├─ Calls: Trip Service (validate trip completion)
  └─ Calls: Rider Service (rider validation)
```

## 🔧 Microservices

### 1. Rider Service (Port 3001)

Manages rider profiles, registration, and account management.

**Endpoints:**
- `GET /v1/riders` - List all riders
- `GET /v1/riders/:id` - Get rider by ID
- `POST /v1/riders` - Create new rider
- `PUT /v1/riders/:id` - Update rider
- `DELETE /v1/riders/:id` - Delete rider
- `GET /health` - Health check

**Database:** `rider_db`
- Tables: `riders`, `payment_instruments`

### 2. Driver Service (Port 3002)

Handles driver registration, vehicle information, and active/inactive status.

**Endpoints:**
- `GET /v1/drivers` - List all drivers
- `GET /v1/drivers/active` - List active drivers
- `GET /v1/drivers/:id` - Get driver by ID
- `POST /v1/drivers` - Create new driver (with vehicle)
- `PUT /v1/drivers/:id` - Update driver
- `PATCH /v1/drivers/:id/status` - Update driver status (is_active)
- `DELETE /v1/drivers/:id` - Delete driver
- `GET /health` - Health check

**Database:** `driver_db`
- Tables: `drivers`, `vehicles`

### 3. Trip Service (Port 3003)

Manages trip lifecycle from request to completion, driver assignment, and fare calculation.

**Endpoints:**
- `GET /v1/trips` - List all trips
- `GET /v1/trips/:id` - Get trip by ID
- `POST /v1/trips` - Create trip request
- `POST /v1/trips/:id/accept` - Driver accepts trip
- `POST /v1/trips/:id/complete` - Complete trip (triggers payment)
- `POST /v1/trips/:id/cancel` - Cancel trip
- `PUT /v1/trips/:id` - Update trip details
- `GET /health` - Health check

**Database:** `trip_db`
- Tables: `trips`

**Business Logic:**
- Only active drivers can be assigned
- Surge multiplier: 1.0, 1.2, or 1.5
- Fare = base_fare + (distance × rate × surge)
- Automatically calls Payment Service on completion

### 4. Payment Service (Port 3004)

Processes payments for completed trips with idempotency support.

**Endpoints:**
- `GET /v1/payments` - List all payments
- `GET /v1/payments/:id` - Get payment by ID
- `GET /v1/payments/trip/:tripId` - Get payments by trip ID
- `POST /v1/payments/charge` - Charge payment (idempotent)
- `POST /v1/payments/:id/refund` - Refund payment
- `GET /health` - Health check

**Database:** `payment_db`
- Tables: `payments`, `receipts`

**Features:**
- Idempotency key support to prevent duplicate charges
- Automatic receipt generation on successful payment
- Validates trip completion before processing

## 🗄️ Database Design

### Database-Per-Service Pattern

Each service maintains its own database with no cross-database joins. Data sharing is achieved through API calls.

### Rider Service Database Schema

```
rider_db
│
├── riders
│   ├── id (PK)
│   ├── name
│   ├── email (UNIQUE)
│   ├── phone
│   ├── created_at
│   └── updated_at
│
└── payment_instruments
    ├── id (PK)
    ├── rider_id (FK → riders.id)
    ├── type (ENUM: CREDIT_CARD, DEBIT_CARD, PAYPAL)
    ├── last_four
    ├── expiry_month
    ├── expiry_year
    ├── is_default
    └── created_at
```

**ER Diagram (Rider Service):**
```
┌──────────────┐
│   riders     │
├──────────────┤
│ id (PK)      │◄────┐
│ name         │     │
│ email (UK)   │     │
│ phone        │     │
│ created_at   │     │
│ updated_at   │     │
└──────────────┘     │
                     │
                     │
┌──────────────────────┐
│ payment_instruments  │
├──────────────────────┤
│ id (PK)              │
│ rider_id (FK) ───────┘
│ type                 │
│ last_four            │
│ expiry_month         │
│ expiry_year          │
│ is_default           │
│ created_at           │
└──────────────────────┘
```

### Driver Service Database Schema

```
driver_db
│
├── drivers
│   ├── id (PK)
│   ├── name
│   ├── email (UNIQUE)
│   ├── phone
│   ├── license_number (UNIQUE)
│   ├── is_active (BOOLEAN)
│   ├── rating
│   ├── total_trips
│   ├── created_at
│   └── updated_at
│
└── vehicles
    ├── id (PK)
    ├── driver_id (FK → drivers.id)
    ├── make
    ├── model
    ├── year
    ├── plate_number (UNIQUE)
    └── color
```

**ER Diagram (Driver Service):**
```
┌──────────────┐
│   drivers    │
├──────────────┤
│ id (PK)      │◄────┐
│ name         │     │
│ email (UK)   │     │
│ phone        │     │
│ license (UK) │     │
│ is_active    │     │
│ rating       │     │
│ total_trips  │     │
└──────────────┘     │
                     │
                     │
┌──────────────────┐
│    vehicles      │
├──────────────────┤
│ id (PK)          │
│ driver_id (FK) ──┘
│ make             │
│ model            │
│ year             │
│ plate_number (UK)│
│ color            │
└──────────────────┘
```

### Trip Service Database Schema

```
trip_db
│
└── trips
    ├── id (PK)
    ├── rider_id (NOT NULL - referenced via API)
    ├── driver_id (NULL initially - referenced via API)
    ├── pickup_latitude
    ├── pickup_longitude
    ├── dropoff_latitude
    ├── dropoff_longitude
    ├── pickup_address
    ├── dropoff_address
    ├── status (ENUM: REQUESTED, ACCEPTED, ONGOING, COMPLETED, CANCELLED)
    ├── distance_km
    ├── base_fare
    ├── surge_multiplier (1.0, 1.2, 1.5)
    ├── total_fare
    ├── estimated_duration_minutes
    ├── actual_duration_minutes
    ├── requested_at
    ├── accepted_at
    ├── started_at
    ├── completed_at
    ├── cancelled_at
    └── cancellation_reason
```

**ER Diagram (Trip Service):**
```
┌─────────────────────────────┐
│          trips              │
├─────────────────────────────┤
│ id (PK)                     │
│ rider_id (NOT NULL)         │  ← Referenced via Rider Service API
│ driver_id (NULLABLE)        │  ← Referenced via Driver Service API
│ pickup_latitude             │
│ pickup_longitude            │
│ dropoff_latitude            │
│ dropoff_longitude           │
│ status (ENUM)               │
│ distance_km                 │
│ base_fare                   │
│ surge_multiplier            │
│ total_fare                  │
│ requested_at                │
│ accepted_at                 │
│ started_at                  │
│ completed_at                │
│ cancelled_at                │
└─────────────────────────────┘
```

### Payment Service Database Schema

```
payment_db
│
├── payments
│   ├── id (PK)
│   ├── trip_id (NOT NULL - referenced via API)
│   ├── rider_id (NOT NULL - referenced via API)
│   ├── amount
│   ├── currency (DEFAULT: USD)
│   ├── status (ENUM: PENDING, SUCCESS, FAILED, REFUNDED)
│   ├── payment_method
│   ├── transaction_id (UNIQUE)
│   ├── idempotency_key (UNIQUE) ← For idempotency
│   ├── failure_reason
│   ├── created_at
│   ├── updated_at
│   └── processed_at
│
└── receipts
    ├── id (PK)
    ├── payment_id (FK → payments.id)
    ├── receipt_number (UNIQUE)
    ├── rider_name (cached)
    ├── driver_name (cached)
    ├── trip_distance
    ├── trip_fare
    ├── payment_amount
    └── created_at
```

**ER Diagram (Payment Service):**
```
┌──────────────┐
│   payments   │
├──────────────┤
│ id (PK)      │◄────┐
│ trip_id      │     │
│ rider_id     │     │
│ amount       │     │
│ status       │     │
│ transaction_id (UK)│
│ idempotency_key (UK)│
└──────────────┘     │
                     │
                     │
┌──────────────────┐
│    receipts      │
├──────────────────┤
│ id (PK)          │
│ payment_id (FK) ─┘
│ receipt_number (UK)│
│ rider_name       │
│ driver_name      │
│ trip_distance    │
│ trip_fare        │
│ payment_amount   │
└──────────────────┘
```

## 🔄 Inter-Service Communication

### Request Flow: Complete Trip Journey

```
1. Rider → Trip Service: POST /v1/trips
   ├─ Trip Service validates rider via: GET /v1/riders/:id
   ├─ Trip Service gets active drivers via: GET /v1/drivers/active
   └─ Trip created with status: REQUESTED

2. Driver → Trip Service: POST /v1/trips/:id/accept
   ├─ Trip Service validates driver via: GET /v1/drivers/:id
   └─ Trip status updated to: ACCEPTED

3. Driver → Trip Service: POST /v1/trips/:id/complete
   ├─ Trip status updated to: COMPLETED
   └─ Trip Service calls Payment Service: POST /v1/payments/charge
       ├─ Payment Service validates trip via: GET /v1/trips/:id
       ├─ Payment Service validates rider via: GET /v1/riders/:id
       └─ Payment processed, receipt generated

4. Optional: Rating submitted via Rating Service (future)
```

### Communication Rules

1. **No Shared Databases**: Services never access another service's database directly
2. **API-Based Communication**: All inter-service communication via REST APIs
3. **Correlation IDs**: All requests include `X-Correlation-Id` header for tracing
4. **Error Handling**: Graceful degradation if dependent service is unavailable
5. **Idempotency**: Payment endpoints support idempotency keys

## 📦 Prerequisites

- **Node.js**: v18 or higher
- **Docker**: v20.10 or higher
- **Docker Compose**: v2.0 or higher
- **Minikube**: v1.28 or higher (for Kubernetes deployment)
- **kubectl**: v1.25 or higher (for Kubernetes management)

## 🐳 Local Development with Docker Compose

### Environment Variables

All services share a single MongoDB cluster connection string via `MONGO_URL` while keeping independent logical databases with `DB_NAME`.

- `MONGO_URL`: Atlas or standalone cluster connection string (e.g. `mongodb+srv://...`). When unset, Docker Compose defaults to the local Mongo containers.
- `DB_NAME`: Logical database name per service (`rider_db`, `driver_db`, `trip_db`, `payment_db`).

Create a `.env` file or export the variable before running Docker Compose if you want to use the shared MongoDB Atlas instance:

```bash
export MONGO_URL='mongodb+srv://harshitbisht1210:kVWvymoBq2ZiBffp@todoapp.uwzwekw.mongodb.net/?retryWrites=true&w=majority'
docker-compose up --build
```

### Step 1: Clone and Navigate

```bash
cd java-bits-ride-sharing-ms
```

### Step 2: Build and Start Services

```bash
# Build and start all services
docker-compose up --build

# Or run in detached mode
docker-compose up -d --build
```

### Step 3: Verify Services

Check running containers:
```bash
docker ps
```

You should see:
- `rider-service` (port 3001)
- `driver-service` (port 3002)
- `trip-service` (port 3003)
- `payment-service` (port 3004)
- 4 MongoDB database containers (unless you are using the shared Atlas cluster)

### Step 4: Check Service Health

```bash
# Rider Service
curl http://localhost:3001/health

# Driver Service
curl http://localhost:3002/health

# Trip Service
curl http://localhost:3003/health

# Payment Service
curl http://localhost:3004/health
```

### Step 5: View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f rider-service
docker-compose logs -f trip-service
```

### Step 6: Stop Services

```bash
# Stop services
docker-compose down

# Stop and remove volumes (clears databases)
docker-compose down -v
```

## ☸️ Kubernetes Deployment (Minikube)

### Step 1: Start Minikube

```bash
# Start Minikube with sufficient resources
minikube start --memory=4096 --cpus=2

# Enable ingress (optional)
minikube addons enable ingress
```

### Step 2: Configure Docker to Use Minikube's Docker

```bash
# Point Docker to Minikube's Docker daemon
eval $(minikube docker-env)
```

### Step 3: Build Docker Images

```bash
# Build all service images
docker build -t rider-service:latest ./rider-service
docker build -t driver-service:latest ./driver-service
docker build -t trip-service:latest ./trip-service
docker build -t payment-service:latest ./payment-service
```

### Step 4: Deploy to Kubernetes

Apply manifests in order:

```bash
# 1. Create secrets and configmaps
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/configmap.yaml

# 2. Deploy MongoDB instances (skip if using external MongoDB Atlas)
kubectl apply -f k8s/mongodb-rider.yaml
kubectl apply -f k8s/mongodb-driver.yaml
kubectl apply -f k8s/mongodb-trip.yaml
kubectl apply -f k8s/mongodb-payment.yaml

# 3. Wait for databases to be ready (skip if using external MongoDB)
kubectl wait --for=condition=ready pod -l app=mongodb-rider --timeout=120s
kubectl wait --for=condition=ready pod -l app=mongodb-driver --timeout=120s
kubectl wait --for=condition=ready pod -l app=mongodb-trip --timeout=120s
kubectl wait --for=condition=ready pod -l app=mongodb-payment --timeout=120s

# 4. Deploy services
kubectl apply -f k8s/rider-service.yaml
kubectl apply -f k8s/driver-service.yaml
kubectl apply -f k8s/trip-service.yaml
kubectl apply -f k8s/payment-service.yaml

# 5. Deploy ingress (optional)
kubectl apply -f k8s/ingress.yaml
```

### Step 5: Verify Deployment

```bash
# Check all pods
kubectl get pods

# Check all services
kubectl get svc

# Check deployments
kubectl get deployments

# Check persistent volumes
kubectl get pvc
```

Expected output should show:
- 4 MongoDB pods (Running) if you deployed the in-cluster databases
- 8 service pods (2 replicas each = Running)
- 4 MongoDB services (ClusterIP) if you deployed the in-cluster databases
- 4 application services (ClusterIP)

### Step 6: Access Services

#### Option 1: Port Forwarding

```bash
# Rider Service
kubectl port-forward svc/rider-service 3001:3001

# Driver Service
kubectl port-forward svc/driver-service 3002:3002

# Trip Service
kubectl port-forward svc/trip-service 3003:3003

# Payment Service
kubectl port-forward svc/payment-service 3004:3004
```

#### Option 2: NodePort (Modify Service Type)

Edit service YAML files to change `type: ClusterIP` to `type: NodePort`, then:

```bash
# Get Minikube IP
minikube ip

# Get NodePort
kubectl get svc rider-service
```

#### Option 3: Minikube Service

```bash
minikube service rider-service
minikube service driver-service
minikube service trip-service
minikube service payment-service
```

### Step 7: View Logs

```bash
# All pods of a service
kubectl logs -l app=rider-service -f

# Specific pod
kubectl get pods
kubectl logs <pod-name> -f

# All containers in a pod
kubectl logs <pod-name> --all-containers=true -f

# Previous crashed container logs
kubectl logs <pod-name> --previous
```

### Step 8: Scale Services

```bash
# Scale rider service to 3 replicas
kubectl scale deployment rider-service --replicas=3

# Check scaling
kubectl get pods -l app=rider-service
```

### Step 9: Cleanup

```bash
# Delete all resources
kubectl delete -f k8s/

# Or delete individually
kubectl delete deployment rider-service driver-service trip-service payment-service
kubectl delete deployment mysql-rider mysql-driver mysql-trip mysql-payment
kubectl delete svc rider-service driver-service trip-service payment-service
kubectl delete svc mysql-rider-service mysql-driver-service mysql-trip-service mysql-payment-service
kubectl delete pvc mysql-rider-pvc mysql-driver-pvc mysql-trip-pvc mysql-payment-pvc
kubectl delete configmap rider-service-config driver-service-config trip-service-config payment-service-config
kubectl delete secret db-secrets
```

## 📊 Monitoring and Logging

### Health Checks

All services expose `/health` endpoints:

```bash
curl http://localhost:3001/health
```

Response:
```json
{
  "status": "healthy",
  "service": "rider-service"
}
```

### Structured Logging

All services use **Winston** for structured JSON logging with correlation IDs.

**Log Format:**
```json
{
  "level": "info",
  "message": "Retrieved 10 riders",
  "correlationId": "abc-123-def",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**View Logs:**
```bash
# Docker Compose
docker-compose logs -f rider-service | grep correlationId

# Kubernetes
kubectl logs -l app=rider-service | jq '.correlationId'
```

### Correlation IDs

Every request generates or uses an existing correlation ID via `X-Correlation-Id` header:

```bash
curl -H "X-Correlation-Id: my-trace-id" http://localhost:3001/v1/riders
```

This ID is propagated across all service calls for end-to-end tracing.

### Metrics (Future Enhancement)

Recommended metrics to implement:

1. **Trip Metrics:**
   - `trips_requested_total` (counter)
   - `trips_completed_total` (counter)
   - `trips_cancelled_total` (counter)
   - `trip_duration_seconds` (histogram)

2. **Payment Metrics:**
   - `payments_processed_total` (counter)
   - `payments_failed_total` (counter)
   - `payment_amount_total` (counter)

3. **Driver Metrics:**
   - `active_drivers_count` (gauge)
   - `avg_driver_rating` (gauge)

4. **Service Metrics:**
   - `http_requests_total` (counter)
   - `http_request_duration_seconds` (histogram)
   - `service_errors_total` (counter)

**Integration with Prometheus:**

Add to each service:
```javascript
const promClient = require('prom-client');
const register = new promClient.Registry();

// Add metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});
```

## 📚 API Documentation

### Rider Service

#### Create Rider
```bash
POST http://localhost:3001/v1/riders
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+1234567890"
}
```

#### Get Rider
```bash
GET http://localhost:3001/v1/riders/1
```

### Driver Service

#### Create Driver
```bash
POST http://localhost:3002/v1/drivers
Content-Type: application/json

{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "phone": "+0987654321",
  "license_number": "DL123456",
  "make": "Toyota",
  "model": "Camry",
  "year": 2020,
  "plate_number": "ABC123",
  "color": "Silver"
}
```

#### Update Driver Status
```bash
PATCH http://localhost:3002/v1/drivers/1/status
Content-Type: application/json

{
  "is_active": true
}
```

### Trip Service

#### Create Trip Request
```bash
POST http://localhost:3003/v1/trips
Content-Type: application/json

{
  "rider_id": 1,
  "pickup_latitude": 37.7749,
  "pickup_longitude": -122.4194,
  "dropoff_latitude": 37.7849,
  "dropoff_longitude": -122.4094,
  "pickup_address": "123 Main St, San Francisco",
  "dropoff_address": "456 Market St, San Francisco"
}
```

#### Accept Trip
```bash
POST http://localhost:3003/v1/trips/1/accept
Content-Type: application/json

{
  "driver_id": 1
}
```

#### Complete Trip
```bash
POST http://localhost:3003/v1/trips/1/complete
```

### Payment Service

#### Charge Payment (Idempotent)
```bash
POST http://localhost:3004/v1/payments/charge
Content-Type: application/json

{
  "trip_id": 1,
  "rider_id": 1,
  "amount": 25.50,
  "currency": "USD",
  "idempotency_key": "unique-key-123"
}
```

#### Refund Payment
```bash
POST http://localhost:3004/v1/payments/1/refund
Content-Type: application/json

{
  "reason": "Customer request"
}
```

## 🧪 Testing the System

### End-to-End Flow Test

```bash
# 1. Create a rider
RIDER_ID=$(curl -s -X POST http://localhost:3001/v1/riders \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Rider","email":"rider@test.com"}' \
  | jq -r '.data.id')

# 2. Create a driver
DRIVER_ID=$(curl -s -X POST http://localhost:3002/v1/drivers \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Driver","email":"driver@test.com","license_number":"TEST123","make":"Toyota","model":"Camry","plate_number":"TEST123"}' \
  | jq -r '.data.id')

# 3. Create a trip
TRIP_ID=$(curl -s -X POST http://localhost:3003/v1/trips \
  -H "Content-Type: application/json" \
  -d "{\"rider_id\":$RIDER_ID,\"pickup_latitude\":37.7749,\"pickup_longitude\":-122.4194,\"dropoff_latitude\":37.7849,\"dropoff_longitude\":-122.4094}" \
  | jq -r '.data.id')

# 4. Accept trip
curl -X POST http://localhost:3003/v1/trips/$TRIP_ID/accept \
  -H "Content-Type: application/json" \
  -d "{\"driver_id\":$DRIVER_ID}"

# 5. Complete trip (automatically triggers payment)
curl -X POST http://localhost:3003/v1/trips/$TRIP_ID/complete

# 6. Check payment
curl http://localhost:3004/v1/payments/trip/$TRIP_ID
```

### Kubernetes Testing

```bash
# Port forward services
kubectl port-forward svc/rider-service 3001:3001 &
kubectl port-forward svc/driver-service 3002:3002 &
kubectl port-forward svc/trip-service 3003:3003 &
kubectl port-forward svc/payment-service 3004:3004 &

# Run the same test flow as above
```

## 🛠️ Troubleshooting

### Docker Compose Issues

**Services won't start:**
```bash
# Check logs
docker-compose logs

# Rebuild images
docker-compose build --no-cache

# Restart services
docker-compose restart
```

**Database connection errors:**
```bash
# Check database is ready
docker-compose exec mysql-rider mysqladmin ping -h localhost -u root -ppassword

# Reset databases
docker-compose down -v
docker-compose up -d
```

### Kubernetes Issues

**Pods in CrashLoopBackOff:**
```bash
# Check pod logs
kubectl logs <pod-name> --previous

# Check pod events
kubectl describe pod <pod-name>

# Check service connectivity
kubectl exec -it <pod-name> -- curl http://mysql-rider-service:3306
```

**Database not ready:**
```bash
# Wait for database
kubectl wait --for=condition=ready pod -l app=mysql-rider --timeout=300s

# Check database logs
kubectl logs -l app=mysql-rider
```

**Image pull errors:**
```bash
# Ensure Minikube Docker is used
eval $(minikube docker-env)

# Rebuild images
docker build -t rider-service:latest ./rider-service
```

## 📝 Notes

- **Development**: Use Docker Compose for local development
- **Production**: Use Kubernetes with proper secrets management
- **Scaling**: Each service can be scaled independently
- **Monitoring**: Implement Prometheus + Grafana for production
- **Security**: Use secrets management (HashiCorp Vault, Kubernetes Secrets)
- **CI/CD**: Integrate with GitHub Actions, GitLab CI, or Jenkins

## 📄 License

This project is created for educational purposes as part of a microservices architecture demonstration.

## 🤝 Contributing

This is a demonstration project. For production use, consider:
- Adding authentication/authorization
- Implementing API rate limiting
- Adding comprehensive test coverage
- Setting up CI/CD pipelines
- Implementing circuit breakers for resilience
- Adding distributed tracing (Jaeger/Zipkin)
- Setting up monitoring dashboards

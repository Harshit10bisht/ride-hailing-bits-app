#!/bin/bash

# Kubernetes Deployment Script for Ride-Hailing Microservices

set -e

echo "🚀 Starting Kubernetes Deployment..."

# Check if Minikube is running
if ! minikube status &> /dev/null; then
    echo "❌ Minikube is not running. Starting Minikube..."
    minikube start --memory=4096 --cpus=2
fi

# Point Docker to Minikube
echo "📦 Configuring Docker to use Minikube..."
eval $(minikube docker-env)

# Build Docker images
echo "🔨 Building Docker images..."
docker build -t rider-service:latest ./rider-service
docker build -t driver-service:latest ./driver-service
docker build -t trip-service:latest ./trip-service
docker build -t payment-service:latest ./payment-service

echo "✅ Images built successfully"

# Apply Kubernetes manifests
echo "📋 Applying Kubernetes manifests..."

# 1. Secrets and ConfigMaps
echo "   Creating secrets and configmaps..."
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/configmap.yaml

# 2. Databases
echo "   Deploying databases..."
kubectl apply -f k8s/mongodb-rider.yaml
kubectl apply -f k8s/mongodb-driver.yaml
kubectl apply -f k8s/mongodb-trip.yaml
kubectl apply -f k8s/mongodb-payment.yaml

# 3. Wait for databases
echo "   Waiting for databases to be ready..."
kubectl wait --for=condition=ready pod -l app=mongodb-rider --timeout=120s || true
kubectl wait --for=condition=ready pod -l app=mongodb-driver --timeout=120s || true
kubectl wait --for=condition=ready pod -l app=mongodb-trip --timeout=120s || true
kubectl wait --for=condition=ready pod -l app=mongodb-payment --timeout=120s || true

# 4. Services
echo "   Deploying microservices..."
kubectl apply -f k8s/rider-service.yaml
kubectl apply -f k8s/driver-service.yaml
kubectl apply -f k8s/trip-service.yaml
kubectl apply -f k8s/payment-service.yaml

# 5. Ingress (optional)
if [ "$1" == "--ingress" ]; then
    echo "   Deploying ingress..."
    kubectl apply -f k8s/ingress.yaml
fi

echo "⏳ Waiting for pods to be ready..."
sleep 10

# Check deployment status
echo ""
echo "📊 Deployment Status:"
echo "===================="
kubectl get pods
kubectl get svc
kubectl get deployments

echo ""
echo "✅ Deployment complete!"
echo ""
echo "🔍 To access services:"
echo "   kubectl port-forward svc/rider-service 3001:3001"
echo "   kubectl port-forward svc/driver-service 3002:3002"
echo "   kubectl port-forward svc/trip-service 3003:3003"
echo "   kubectl port-forward svc/payment-service 3004:3004"
echo ""
echo "📝 View logs:"
echo "   kubectl logs -l app=rider-service -f"

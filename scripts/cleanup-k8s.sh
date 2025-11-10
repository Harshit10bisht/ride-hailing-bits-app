#!/bin/bash

# Kubernetes Cleanup Script

set -e

echo "🧹 Cleaning up Kubernetes resources..."

# Delete deployments
echo "Deleting deployments..."
kubectl delete deployment rider-service driver-service trip-service payment-service 2>/dev/null || true
kubectl delete deployment mysql-rider mysql-driver mysql-trip mysql-payment 2>/dev/null || true

# Delete services
echo "Deleting services..."
kubectl delete svc rider-service driver-service trip-service payment-service 2>/dev/null || true
kubectl delete svc mysql-rider-service mysql-driver-service mysql-trip-service mysql-payment-service 2>/dev/null || true

# Delete PVCs
echo "Deleting persistent volume claims..."
kubectl delete pvc mysql-rider-pvc mysql-driver-pvc mysql-trip-pvc mysql-payment-pvc 2>/dev/null || true

# Delete ConfigMaps
echo "Deleting configmaps..."
kubectl delete configmap rider-service-config driver-service-config trip-service-config payment-service-config 2>/dev/null || true

# Delete Secrets
echo "Deleting secrets..."
kubectl delete secret db-secrets 2>/dev/null || true

# Delete Ingress
echo "Deleting ingress..."
kubectl delete ingress ride-sharing-ingress 2>/dev/null || true

echo "✅ Cleanup complete!"

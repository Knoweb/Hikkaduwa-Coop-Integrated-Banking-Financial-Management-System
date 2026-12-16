#!/bin/bash
set -euo pipefail

# ==============================================================================
# HMCS DR Failover Promotion Script (Run on Bangalore DR: 168.144.216.11)
# Promotes Bangalore Hot Standby Postgres to Read-Write Primary and brings up
# all backend microservices, frontend, and Caddy HTTPS proxy.
# ==============================================================================

HMCS_DIR="${HMCS_DIR:-/root/hmcs}"
cd "$HMCS_DIR"

echo "=================================================================="
echo " PROMOTING BANGALORE DR SERVER TO ACTIVE READ-WRITE PRIMARY"
echo "=================================================================="

if [ -f ".env" ]; then
  set -a && . ./.env && set +a
elif [ -f "hmcs-backend/.env" ]; then
  set -a && . ./hmcs-backend/.env && set +a
fi

echo "[1/4] Stopping replication SSH tunnel service (if present)..."
systemctl stop hmcs-dr-tunnel.service 2>/dev/null || true
systemctl disable hmcs-dr-tunnel.service 2>/dev/null || true

echo "[2/4] Promoting hmcs-postgres to Read-Write Primary..."
if docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -tAc "SELECT pg_is_in_recovery();" | grep -q "t"; then
  docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -c "SELECT pg_promote();"
  for i in $(seq 1 30); do
    if docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -tAc "SELECT pg_is_in_recovery();" | grep -q "f"; then
      echo "      Database promoted to Read-Write Primary!"
      break
    fi
    sleep 1
  done
else
  echo "      Database is already in Read-Write Primary mode."
fi

echo "[3/4] Starting full HMCS banking application stack..."
COMPOSE_PARALLEL_LIMIT=2 FRONTEND_PORT=127.0.0.1:5173 \
  SITE_DOMAIN="${SITE_DOMAIN:-168-144-216-11.sslip.io}" \
  RAW_IP="${RAW_IP:-168.144.216.11}" \
  docker compose -f docker-compose.yml -f docker-compose.ssl.yml -f docker-compose.replication.yml up -d --remove-orphans

echo "[4/4] Verifying container status..."
docker ps --format "table {{.Names}}\t{{.Status}}"

echo ""
echo "=================================================================="
echo " DR Failover Complete!"
echo " Staff can now log in at: https://${SITE_DOMAIN:-168-144-216-11.sslip.io}"
echo "=================================================================="

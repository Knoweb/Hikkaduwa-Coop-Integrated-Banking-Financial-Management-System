#!/bin/bash
set -euo pipefail

# ==============================================================================
# HMCS DR Primary Setup (Run on Singapore Primary: 143.198.211.244)
# Configures async PostgreSQL streaming replication user & pg_hba rules.
# Safe: synchronous_commit=local + max_slot_wal_keep_size=2048MB ensure
# Primary NEVER stalls or fills disk even if Standby is powered off/destroyed.
# ==============================================================================

HMCS_DIR="${HMCS_DIR:-/root/hmcs}"
cd "$HMCS_DIR"

if [ -f ".env" ]; then
  set -a && . ./.env && set +a
elif [ -f "hmcs-backend/.env" ]; then
  set -a && . ./hmcs-backend/.env && set +a
fi

REPL_USER="replicator"
REPL_PASS="${REPLICATOR_PASSWORD:-$(openssl rand -hex 20)}"

echo "[1/4] Ensuring Primary Postgres is running with replication config..."
COMPOSE_PARALLEL_LIMIT=2 FRONTEND_PORT=127.0.0.1:5173 \
  SITE_DOMAIN="${SITE_DOMAIN:-143-198-211-244.sslip.io}" \
  RAW_IP="${RAW_IP:-143.198.211.244}" \
  docker compose -f docker-compose.yml -f docker-compose.ssl.yml -f docker-compose.replication.yml up -d postgres

echo "[2/4] Waiting for hmcs-postgres to become ready..."
until docker exec hmcs-postgres pg_isready -U hmcs_app -d hmcs_db >/dev/null 2>&1; do
  sleep 2
done

echo "[3/4] Creating/updating replication role '$REPL_USER'..."
docker exec -i hmcs-postgres psql -U hmcs_app -d hmcs_db <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${REPL_USER}') THEN
    CREATE ROLE ${REPL_USER} WITH REPLICATION LOGIN ENCRYPTED PASSWORD '${REPL_PASS}';
  ELSE
    ALTER ROLE ${REPL_USER} WITH REPLICATION LOGIN ENCRYPTED PASSWORD '${REPL_PASS}';
  END IF;
END
\$\$;
SQL

echo "[4/4] Allowing tunneled localhost replication in pg_hba.conf..."
docker exec hmcs-postgres sh -c '
  HBA="/var/lib/postgresql/data/pg_hba.conf"
  if ! grep -q "host replication replicator 127.0.0.1/32" "$HBA"; then
    echo "host replication replicator 127.0.0.1/32 scram-sha-256" >> "$HBA"
  fi
  if ! grep -q "host replication replicator 172.0.0.0/8" "$HBA"; then
    echo "host replication replicator 172.0.0.0/8 scram-sha-256" >> "$HBA"
  fi
'
docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -c "SELECT pg_reload_conf();" >/dev/null

echo ""
echo "=================================================================="
echo " Singapore Primary is READY for Async Streaming Replication!"
echo "=================================================================="
echo "Replication User:     $REPL_USER"
echo "Replication Password: $REPL_PASS"
echo ""
echo "Next on Bangalore DR (168.144.216.11), run:"
echo "  cd /root/hmcs && REPLICATOR_PASSWORD='$REPL_PASS' bash scripts/setup_dr_standby.sh"
echo "=================================================================="

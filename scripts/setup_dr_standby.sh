#!/bin/bash
set -euo pipefail

# ==============================================================================
# HMCS DR Standby Setup (Run on Bangalore DR: 168.144.216.11)
# Creates an encrypted SSH tunnel service to Singapore Primary (127.0.0.1:5432),
# clones data via pg_basebackup, and starts hmcs-postgres in Hot Standby mode.
# ==============================================================================

HMCS_DIR="${HMCS_DIR:-/root/hmcs}"
PRIMARY_IP="${PRIMARY_IP:-143.198.211.244}"
REPL_USER="replicator"
SLOT_NAME="dr_bangalore_slot"
TUNNEL_KEY="/root/.ssh/dr_repl_key"
LOCAL_TUNNEL_PORT="15432"

cd "$HMCS_DIR"

if [ -z "${REPLICATOR_PASSWORD:-}" ]; then
  read -rsp "Enter replicator password from Singapore setup: " REPLICATOR_PASSWORD
  echo ""
fi

echo "[1/5] Checking dedicated SSH tunnel key ($TUNNEL_KEY)..."
if [ ! -f "$TUNNEL_KEY" ]; then
  mkdir -p /root/.ssh && chmod 700 /root/.ssh
  ssh-keygen -t ed25519 -N "" -f "$TUNNEL_KEY" -C "hmcs-dr-replication"
  echo ""
  echo "ACTION REQUIRED: Add this restricted key line to Singapore (/root/.ssh/authorized_keys):"
  echo "------------------------------------------------------------------"
  echo "restrict,port-forwarding,permitopen=\"127.0.0.1:5432\" $(cat ${TUNNEL_KEY}.pub)"
  echo "------------------------------------------------------------------"
  read -rp "Press ENTER after adding the key to Singapore..."
fi

echo "[2/5] Installing systemd tunnel service (hmcs-dr-tunnel.service)..."
cat <<'WRAPPER' > /usr/local/bin/hmcs-dr-tunnel.sh
#!/bin/bash
set -euo pipefail
GW_IP=$(ip -4 -o addr show docker0 2>/dev/null | awk '{print $4}' | cut -d/ -f1 || true)
[ -n "$GW_IP" ] || GW_IP="172.17.0.1"
exec ssh -NT \
  -i /root/.ssh/dr_repl_key \
  -o StrictHostKeyChecking=accept-new \
  -o ServerAliveInterval=30 \
  -o ServerAliveCountMax=3 \
  -o ExitOnForwardFailure=yes \
  -L "127.0.0.1:15432:127.0.0.1:5432" \
  -L "${GW_IP}:15432:127.0.0.1:5432" \
  "root@${PRIMARY_IP}"
WRAPPER
chmod +x /usr/local/bin/hmcs-dr-tunnel.sh

cat <<UNIT > /etc/systemd/system/hmcs-dr-tunnel.service
[Unit]
Description=HMCS Encrypted DR Replication SSH Tunnel
After=network-online.target docker.service
Wants=network-online.target

[Service]
Environment=PRIMARY_IP=${PRIMARY_IP}
ExecStart=/usr/local/bin/hmcs-dr-tunnel.sh
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now hmcs-dr-tunnel.service
sleep 3

if ! systemctl is-active --quiet hmcs-dr-tunnel.service; then
  echo "ERROR: hmcs-dr-tunnel.service failed to start. Check: journalctl -u hmcs-dr-tunnel -n 30"
  exit 1
fi

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow from 172.16.0.0/12 to any port "${LOCAL_TUNNEL_PORT}" proto tcp >/dev/null || true
fi

echo "[3/5] Stopping Bangalore containers and backing up existing postgres-data..."
docker compose -f docker-compose.yml -f docker-compose.ssl.yml -f docker-compose.replication.yml down || true
if [ -d "$HMCS_DIR/postgres-data" ] && [ "$(ls -A "$HMCS_DIR/postgres-data" 2>/dev/null || true)" ]; then
  BACKUP_DATA="$HMCS_DIR/postgres-data.pre_dr.$(date +%Y%m%d_%H%M%S)"
  mv "$HMCS_DIR/postgres-data" "$BACKUP_DATA"
  echo "      Existing postgres-data moved to $BACKUP_DATA"
fi
mkdir -p "$HMCS_DIR/postgres-data"

echo "[4/5] Running pg_basebackup from Singapore Primary over encrypted tunnel..."
docker run --rm \
  --add-host=host.docker.internal:host-gateway \
  -e PGPASSWORD="$REPLICATOR_PASSWORD" \
  -v "$HMCS_DIR/postgres-data:/var/lib/postgresql/data" \
  postgres:15-alpine sh -c "
    set -e
    rm -rf /var/lib/postgresql/data/*
    pg_basebackup -h host.docker.internal -p ${LOCAL_TUNNEL_PORT} -U ${REPL_USER} \
      -D /var/lib/postgresql/data -Fp -Xs -P -R -C -S ${SLOT_NAME} || \
    (rm -rf /var/lib/postgresql/data/* && \
     pg_basebackup -h host.docker.internal -p ${LOCAL_TUNNEL_PORT} -U ${REPL_USER} \
       -D /var/lib/postgresql/data -Fp -Xs -P -R -S ${SLOT_NAME})
    chown -R postgres:postgres /var/lib/postgresql/data
    chmod 700 /var/lib/postgresql/data
  "

echo "[5/5] Starting Bangalore Postgres in Hot Standby mode (app stack stays standby until promote_dr.sh)..."
COMPOSE_PARALLEL_LIMIT=2 FRONTEND_PORT=127.0.0.1:5173 \
  SITE_DOMAIN=168-144-216-11.sslip.io RAW_IP=168.144.216.11 \
  docker compose -f docker-compose.yml -f docker-compose.ssl.yml -f docker-compose.replication.yml up -d postgres adminer

sleep 4
IN_RECOVERY=$(docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -tAc "SELECT pg_is_in_recovery();" || echo "err")
echo "      pg_is_in_recovery() = $IN_RECOVERY (expected: t)"
bash "$HMCS_DIR/scripts/check_replication.sh"

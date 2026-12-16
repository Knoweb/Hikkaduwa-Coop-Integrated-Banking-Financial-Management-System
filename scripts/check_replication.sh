#!/bin/bash
set -euo pipefail

# Quick replication status check (run on either Singapore Primary or Bangalore DR)

IN_RECOVERY=$(docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -tAc "SELECT pg_is_in_recovery();" 2>/dev/null || echo "unknown")

if [ "$IN_RECOVERY" = "f" ]; then
  echo "Role: PRIMARY (Read-Write)"
  docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -x -c \
    "SELECT client_addr, application_name, state, sync_state, sent_lsn, write_lsn, flush_lsn, replay_lsn FROM pg_stat_replication;"
  docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -c \
    "SELECT slot_name, active, restart_lsn, wal_status FROM pg_replication_slots;"
elif [ "$IN_RECOVERY" = "t" ]; then
  echo "Role: HOT STANDBY REPLICA (Read-Only)"
  docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -x -c \
    "SELECT status, sender_host, sender_port, slot_name, received_tli, written_lsn, flushed_lsn, latest_end_lsn, last_msg_receipt_time FROM pg_stat_wal_receiver;"
  docker exec hmcs-postgres psql -U hmcs_app -d hmcs_db -c \
    "SELECT now() AS current_time, pg_last_xact_replay_timestamp() AS last_replayed_tx, now() - pg_last_xact_replay_timestamp() AS replication_lag;"
else
  echo "Unable to query hmcs-postgres (status: $IN_RECOVERY)"
  exit 1
fi

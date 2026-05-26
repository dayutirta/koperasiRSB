#!/bin/bash
# Start semua 4 node Besu sekaligus di background
# Usage: bash scripts/start-all.sh
# Stop : bash scripts/stop-all.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$SCRIPT_DIR/../logs"
mkdir -p "$LOG_DIR"

echo "Starting Besu network (4 nodes)..."

# Node 1 — Bootnode (harus jalan duluan)
bash "$SCRIPT_DIR/node1runner.sh" > "$LOG_DIR/node1.log" 2>&1 &
echo $! > "$LOG_DIR/node1.pid"
echo "Node 1 started (PID: $(cat $LOG_DIR/node1.pid)) — RPC: http://127.0.0.1:8545"

sleep 3  # tunggu bootnode ready sebelum node lain join

# Node 2, 3, 4
for i in 2 3 4; do
  PORT=$((8544 + i))
  bash "$SCRIPT_DIR/node${i}runner.sh" > "$LOG_DIR/node${i}.log" 2>&1 &
  echo $! > "$LOG_DIR/node${i}.pid"
  echo "Node $i started (PID: $(cat $LOG_DIR/node${i}.pid)) — RPC: http://127.0.0.1:${PORT}"
done

echo ""
echo "Menunggu node siap..."

# Retry sampai 60 detik
MAX_WAIT=60
WAITED=0
READY=false

while [ $WAITED -lt $MAX_WAIT ]; do
  sleep 2
  WAITED=$((WAITED + 2))

  RESULT=$(curl -s -X POST http://127.0.0.1:8545 \
    -H "Content-Type: application/json" \
    -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null)

  if echo "$RESULT" | grep -q '"result"'; then
    BLOCK=$(echo "$RESULT" | python3 -c "import sys,json; r=json.load(sys.stdin); print(int(r['result'],16))" 2>/dev/null)
    echo ""
    echo "Network ready! (${WAITED}s)"
    echo "Block terkini : $BLOCK"
    echo "RPC utama     : http://127.0.0.1:8545"
    READY=true
    break
  fi

  echo "Menunggu... (${WAITED}s)"
done

if [ "$READY" = false ]; then
  echo ""
  echo "Node belum merespons setelah ${MAX_WAIT}s. Cek log:"
  echo "tail -20 $LOG_DIR/node1.log"
fi

echo ""
echo "Log tersedia di : $LOG_DIR"
echo "Untuk stop      : bash scripts/stop-all.sh"
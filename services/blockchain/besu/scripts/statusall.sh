#!/bin/bash
# Cek status Besu network secara lengkap
# Usage: bash scripts/status.sh

RPC="http://127.0.0.1:8545"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$SCRIPT_DIR/../logs"

echo "Besu Network Status"
# ── Cek node jalan ──
echo ""
echo "Node Status:"
for i in 1 2 3 4; do
  PORT=$((8544 + i))
  RESULT=$(curl -s --max-time 2 -X POST "http://127.0.0.1:${PORT}" \
    -H "Content-Type: application/json" \
    -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null)

  if echo "$RESULT" | grep -q '"result"'; then
    BLOCK_HEX=$(echo "$RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['result'])" 2>/dev/null)
    BLOCK_DEC=$(python3 -c "print(int('$BLOCK_HEX', 16))" 2>/dev/null)
    echo "Node $i  — RPC: http://127.0.0.1:${PORT}  | Block: $BLOCK_DEC"
  else
    echo "Node $i  — Tidak merespons di port $PORT"
  fi
done

# ── Cek koneksi ke RPC ──
echo ""
echo "RPC Connection ($RPC):"
BLOCK_RESULT=$(curl -s -X POST "$RPC" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null)

if echo "$BLOCK_RESULT" | grep -q '"result"'; then
  BLOCK_HEX=$(echo "$BLOCK_RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['result'])" 2>/dev/null)
  BLOCK_DEC=$(python3 -c "print(int('$BLOCK_HEX', 16))" 2>/dev/null)
  echo "Berhasil terhubung"
  echo "Block terkini : $BLOCK_DEC ($BLOCK_HEX)"
else
  echo "Gagal terhubung ke $RPC"
  echo "Jalankan: bash scripts/start-all.sh"
  exit 1
fi

# ── Chain ID ──
CHAIN_RESULT=$(curl -s -X POST "$RPC" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}' 2>/dev/null)
CHAIN_HEX=$(echo "$CHAIN_RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['result'])" 2>/dev/null)
CHAIN_DEC=$(python3 -c "print(int('$CHAIN_HEX', 16))" 2>/dev/null)
echo "Chain ID       : $CHAIN_DEC"

# ── Validator aktif ──
echo ""
echo "Validators:"
VALIDATORS=$(curl -s -X POST "$RPC" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"ibft_getValidatorsByBlockNumber","params":["latest"],"id":1}' 2>/dev/null)

if echo "$VALIDATORS" | grep -q '"result"'; then
  echo "$VALIDATORS" | python3 -c "
import sys, json
data = json.load(sys.stdin)
validators = data.get('result', [])
print(f'  Total: {len(validators)} validator')
for v in validators:
    print(f'  • {v}')
" 2>/dev/null
else
  echo "Tidak bisa ambil data validator"
fi

# ── Peer count ──
PEERS=$(curl -s -X POST "$RPC" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}' 2>/dev/null)
PEER_HEX=$(echo "$PEERS" | python3 -c "import sys,json; print(json.load(sys.stdin)['result'])" 2>/dev/null)
PEER_DEC=$(python3 -c "print(int('$PEER_HEX', 16))" 2>/dev/null)
echo ""
echo "Peers terhubung : $PEER_DEC"

# ── Gas price ──
GAS=$(curl -s -X POST "$RPC" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_gasPrice","params":[],"id":1}' 2>/dev/null)
GAS_HEX=$(echo "$GAS" | python3 -c "import sys,json; print(json.load(sys.stdin)['result'])" 2>/dev/null)
GAS_DEC=$(python3 -c "print(int('$GAS_HEX', 16))" 2>/dev/null)
echo "Gas price        : $GAS_DEC wei"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Log: bash scripts/logs.sh"
echo "Stop: bash scripts/stop-all.sh"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
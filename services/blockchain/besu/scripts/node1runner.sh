#!/bin/bash
# Node 1 — Bootnode + Validator
# RPC: http://127.0.0.1:8545
# P2P: 30303
#
# Jalankan dari folder: services/blockchain/besu/
# Usage: bash scripts/node1runner.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$(dirname "$SCRIPT_DIR")"

besu \
  --data-path="$BASE_DIR/data/node1" \
  --genesis-file="$BASE_DIR/config/genesis.json" \
  --network-id=1337 \
  --node-private-key-file="$BASE_DIR/config/keys/0x12ed906fe3ed864121cfc8dfbc2afe08c648fd59/key" \
  --rpc-http-enabled \
  --host-allowlist="*" \
  --rpc-http-api=ETH,NET,WEB3,IBFT \
  --rpc-http-cors-origins="all" \
  --p2p-port=30303 \
  --rpc-http-port=8545 \
  --rpc-http-host=0.0.0.0 \
  --min-gas-price=0
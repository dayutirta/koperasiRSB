#!/bin/bash
# Node 3 — Validator
# RPC: http://127.0.0.1:8547
# P2P: 30305
#
# Jalankan dari folder: services/blockchain/besu/
# Usage: bash scripts/node3runner.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$(dirname "$SCRIPT_DIR")"

besu \
  --data-path="$BASE_DIR/data/node3" \
  --genesis-file="$BASE_DIR/config/genesis.json" \
  --network-id=1337 \
  --node-private-key-file="$BASE_DIR/config/keys/0x1f3b86367adf52ceb6125ab2b8744c6c4679eaa6/key" \
  --bootnodes="enode://e1341fb94f13707bd5abec23e0f34e3827b1a3996b22e6e366b5a2dbb3bf9a537f87be24e8b744b5b666fdb4c36eaa2f0cb517a49ac1fd95096832794112385f@127.0.0.1:30303" \
  --rpc-http-enabled \
  --host-allowlist="*" \
  --rpc-http-api=ETH,NET,WEB3,IBFT \
  --rpc-http-cors-origins="all" \
  --p2p-port=30305 \
  --rpc-http-port=8547 \
  --min-gas-price=0
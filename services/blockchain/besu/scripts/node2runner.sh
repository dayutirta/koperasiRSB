#!/bin/bash
# Node 2 — Validator
# RPC: http://127.0.0.1:8546
# P2P: 30304
#
# Jalankan dari folder: services/blockchain/besu/
# Usage: bash scripts/node2runner.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$(dirname "$SCRIPT_DIR")"

besu \
  --data-path="$BASE_DIR/data/node2" \
  --genesis-file="$BASE_DIR/config/genesis.json" \
  --network-id=1337 \
  --node-private-key-file="$BASE_DIR/config/keys/0x23df70f71d0660b58b4f2d38d1c123c1583f217e/key" \
  --bootnodes="enode://e1341fb94f13707bd5abec23e0f34e3827b1a3996b22e6e366b5a2dbb3bf9a537f87be24e8b744b5b666fdb4c36eaa2f0cb517a49ac1fd95096832794112385f@127.0.0.1:30303" \
  --rpc-http-enabled \
  --host-allowlist="*" \
  --rpc-http-api=ETH,NET,WEB3,IBFT \
  --rpc-http-cors-origins="all" \
  --p2p-port=30304 \
  --rpc-http-port=8546 \
  --min-gas-price=0
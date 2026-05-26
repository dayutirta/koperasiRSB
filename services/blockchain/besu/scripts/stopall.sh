#!/bin/bash
# Stop semua node Besu
# Usage: bash scripts/stop-all.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$SCRIPT_DIR/../logs"

echo "Stopping Besu network..."

# Cek apakah ada proses besu yang jalan
if pgrep -f besu > /dev/null 2>&1; then
  pkill -f besu
  sleep 2

  # Verifikasi benar-benar mati
  if pgrep -f besu > /dev/null 2>&1; then
    echo "Masih ada proses besu, force kill..."
    pkill -9 -f besu
    sleep 1
  fi

  echo "Semua node Besu berhasil dihentikan"
else
  echo "Tidak ada node Besu yang sedang jalan"
fi

# Bersihkan PID files
rm -f "$LOG_DIR"/*.pid

echo ""
echo "Selesai."
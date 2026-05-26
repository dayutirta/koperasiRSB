#!/bin/bash
# Lihat log Besu secara realtime
# Usage:
#   bash scripts/logs.sh        → semua node (split view)
#   bash scripts/logs.sh 1      → node 1 saja
#   bash scripts/logs.sh 1 2    → node 1 dan 2

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$SCRIPT_DIR/../logs"

# Cek apakah ada log sama sekali
if [ ! -d "$LOG_DIR" ] || [ -z "$(ls -A $LOG_DIR/*.log 2>/dev/null)" ]; then
  echo "Tidak ada log ditemukan di: $LOG_DIR"
  echo "Jalankan start-all.sh terlebih dahulu."
  exit 1
fi

# Kalau ada argument spesifik (misal: bash logs.sh 1 2)
if [ $# -gt 0 ]; then
  FILES=()
  for NODE in "$@"; do
    LOG_FILE="$LOG_DIR/node${NODE}.log"
    if [ -f "$LOG_FILE" ]; then
      FILES+=("$LOG_FILE")
    else
      echo "Log node $NODE tidak ditemukan: $LOG_FILE"
    fi
  done

  if [ ${#FILES[@]} -eq 0 ]; then
    echo "Tidak ada log yang valid."
    exit 1
  fi

  echo "Menampilkan log: ${FILES[*]}"
  echo "(Ctrl+C untuk keluar)"
  echo ""
  tail -f "${FILES[@]}"
  exit 0
fi

# Cek apakah tmux tersedia untuk split view
if command -v tmux &>/dev/null; then
  echo "Membuka log semua node di tmux..."
  echo "(Ctrl+B lalu D untuk detach, Ctrl+C untuk stop tail)"
  echo ""
  sleep 1

  tmux new-session -d -s besu-logs -x "$(tput cols)" -y "$(tput lines)"
  tmux send-keys -t besu-logs "tail -f $LOG_DIR/node1.log" Enter
  tmux split-window -h -t besu-logs
  tmux send-keys -t besu-logs "tail -f $LOG_DIR/node2.log" Enter
  tmux split-window -v -t besu-logs:0.0
  tmux send-keys -t besu-logs "tail -f $LOG_DIR/node3.log" Enter
  tmux split-window -v -t besu-logs:0.2
  tmux send-keys -t besu-logs "tail -f $LOG_DIR/node4.log" Enter
  tmux attach-session -t besu-logs

else
  # Fallback: tail semua sekaligus dengan label
  echo "Menampilkan log semua node (tanpa split — install tmux untuk split view)"
  echo "Hint: sudo apt install tmux"
  echo "(Ctrl+C untuk keluar)"
  echo ""
  tail -f \
    "$LOG_DIR/node1.log" \
    "$LOG_DIR/node2.log" \
    "$LOG_DIR/node3.log" \
    "$LOG_DIR/node4.log"
fi
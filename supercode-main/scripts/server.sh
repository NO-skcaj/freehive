#!/usr/bin/env bash
# SuperCode server lifecycle: start | stop | restart | status
# Detached (nohup), pid in logs/server.pid, output in logs/server.log.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PIDFILE="$ROOT/logs/server.pid"
LOGFILE="$ROOT/logs/server.log"
PORT="${PORT:-7777}"
HOST="${HOST:-127.0.0.1}"
PROBE_HOST="$HOST"
[[ "$HOST" == "0.0.0.0" || "$HOST" == "::" ]] && PROBE_HOST="127.0.0.1"

usage() {
  echo "usage: $0 {start|stop|restart|status}" >&2
  exit 2
}

# Pid listening on $PORT, else the pidfile pid if alive, else (only when `ss`
# is unavailable) a /proc scan for `node server.js` with cwd == ROOT.
port_pid() {
  command -v ss >/dev/null 2>&1 || return 1
  ss -tlnpH "sport = :$PORT" 2>/dev/null | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2
}

find_pid() {
  local pid
  pid="$(port_pid 2>/dev/null || true)"
  if [[ "$pid" =~ ^[0-9]+$ ]]; then
    echo "$pid"
    return 0
  fi
  if [[ -f "$PIDFILE" ]]; then
    pid="$(cat "$PIDFILE" 2>/dev/null || true)"
    if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null; then
      echo "$pid"
      return 0
    fi
  fi
  command -v ss >/dev/null 2>&1 && return 1
  local proc
  for proc in /proc/[0-9]*; do
    pid="${proc#/proc/}"
    [[ "$(readlink "$proc/cwd" 2>/dev/null || true)" == "$ROOT" ]] || continue
    local -a args=()
    mapfile -d '' -t args < "$proc/cmdline" 2>/dev/null || continue
    [[ "${args[0]:-}" == */node || "${args[0]:-}" == node ]] || continue
    [[ "${args[-1]:-}" == server.js || "${args[-1]:-}" == */server.js ]] || continue
    echo "$pid"
    return 0
  done
  return 1
}

start() {
  if pid="$(find_pid 2>/dev/null || true)" && [[ -n "$pid" ]]; then
    echo "already running (pid $pid)"
    exit 0
  fi
  mkdir -p "$ROOT/logs"
  rm -f "$PIDFILE"
  HOST="$HOST" PORT="$PORT" nohup node server.js >>"$LOGFILE" 2>&1 </dev/null &
  local pid=$!
  echo "$pid" >"$PIDFILE"

  # Wait up to ~5s for the HTTP port to answer.
  local i
  for i in $(seq 1 50); do
    kill -0 "$pid" 2>/dev/null || break
    if curl -fsS --max-time 1 "http://$PROBE_HOST:$PORT/" >/dev/null 2>&1; then
      echo "started (pid $pid) → http://$PROBE_HOST:$PORT/  log: $LOGFILE"
      return 0
    fi
    sleep 0.1
  done
  if ! kill -0 "$pid" 2>/dev/null; then
    rm -f "$PIDFILE"
    echo "server exited during startup; last log lines:" >&2
    tail -n 20 "$LOGFILE" >&2
    exit 1
  fi
  echo "started (pid $pid) but port $PORT not answering yet — see $LOGFILE"
}

# Stop every pid tied to this instance: the port listener AND the pidfile pid
# (which may differ if the server was started by hand, e.g. `node server.js`).
stop() {
  local pids=()
  local pid
  pid="$(port_pid 2>/dev/null || true)"
  [[ "$pid" =~ ^[0-9]+$ ]] && pids+=("$pid")
  if [[ -f "$PIDFILE" ]]; then
    pid="$(cat "$PIDFILE" 2>/dev/null || true)"
    [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null && [[ " ${pids[*]} " != *" $pid "* ]] && pids+=("$pid")
  fi
  if [[ ${#pids[@]} -eq 0 ]]; then
    echo "not running"
    return 0
  fi
  local p
  for p in "${pids[@]}"; do kill -TERM "$p" 2>/dev/null || true; done
  local i
  for i in $(seq 1 100); do
    local alive=0
    for p in "${pids[@]}"; do kill -0 "$p" 2>/dev/null && alive=1; done
    [[ "$alive" -eq 0 ]] && break
    sleep 0.1
  done
  for p in "${pids[@]}"; do kill -0 "$p" 2>/dev/null && kill -KILL "$p" 2>/dev/null || true; done
  rm -f "$PIDFILE"
  echo "stopped (pid${pids[@]:1:+s} ${pids[*]})"
}

status() {
  local pid
  pid="$(find_pid 2>/dev/null || true)"
  if [[ -z "$pid" ]]; then
    echo "not running"
    exit 1
  fi
  echo "running (pid $pid) → http://$PROBE_HOST:$PORT/  log: $LOGFILE"
}

case "${1:-}" in
  start)   start ;;
  stop)    stop ;;
  restart) stop; start ;;
  status)  status ;;
  *)       usage ;;
esac

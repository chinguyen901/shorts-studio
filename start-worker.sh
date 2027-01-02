#!/usr/bin/env bash
# Shorts Studio worker: runs the jobs of the web dashboard (Vercel + Neon) on this computer.
# Needs DATABASE_URL (see README, "Web dashboard"). Exit code 75 = the dashboard code changed: start again with the new code.
cd "$(dirname "$0")"
while true; do
  python3 dashboard/worker.py "$@"
  [ $? -eq 75 ] || break
done

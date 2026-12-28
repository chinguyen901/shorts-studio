#!/usr/bin/env bash
# Shorts Studio worker: runs the jobs of the web dashboard (Vercel + Neon) on this computer.
# Needs DATABASE_URL (see README, "Web dashboard").
cd "$(dirname "$0")" && exec python3 dashboard/worker.py "$@"

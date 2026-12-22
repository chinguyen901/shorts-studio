#!/usr/bin/env bash
# Shorts Studio worker: runs the jobs of the web dashboard (Vercel + Neon + R2) on this computer.
# Needs DATABASE_URL, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (see README, "Web dashboard").
cd "$(dirname "$0")" && exec python3 dashboard/worker.py "$@"

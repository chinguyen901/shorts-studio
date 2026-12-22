#!/usr/bin/env bash
# Media Risk Skill dashboard (http://127.0.0.1:8765)
cd "$(dirname "$0")" && exec python3 dashboard/server.py "$@"

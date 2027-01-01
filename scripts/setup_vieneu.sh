#!/usr/bin/env bash
# Optional: Vietnamese voice (VieNeu-TTS v3 Turbo, Apache-2.0, offline, CPU is enough). Own venv, like Chatterbox.
# Used when spec.json has "lang": "vi". Override the python with env VIENEU_PY.
set -e
VENV="${VIENEU_VENV:-$HOME/.venvs/vieneu}"
PY="$(command -v python3.11 || command -v python3.12 || command -v python3.10 || command -v python3)"
[ -x "$VENV/bin/python" ] || "$PY" -m venv "$VENV"
"$VENV/bin/python" -m pip install --upgrade pip
# faster-whisper: word times for captions (multilingual "base" model, ~150 MB on first run); soundfile/numpy for the worker
"$VENV/bin/python" -m pip install vieneu faster-whisper "av<17" soundfile numpy truststore
echo "Downloading the model once (first run of VieNeu)..."
"$VENV/bin/python" -c "from vieneu import Vieneu; Vieneu(); print('VieNeu OK')"
echo "Done. Python: $VENV/bin/python  (tts.py finds it by itself)"

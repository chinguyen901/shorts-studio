# Optional: Vietnamese voice (VieNeu-TTS v3 Turbo, Apache-2.0, offline, CPU is enough). Own venv, like Chatterbox.
# Used when spec.json has "lang": "vi".   Usage: powershell -ExecutionPolicy Bypass -File scripts\setup_vieneu.ps1 [-DataDir D:\ShortsStudio]
param([string]$DataDir = "$env:USERPROFILE\.shorts-studio")
$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
$Venv = "$DataDir\vieneu-venv"
New-Item -ItemType Directory -Force $DataDir | Out-Null
if (-not (Test-Path "$Venv\Scripts\python.exe")) {
  $ErrorActionPreference = "Continue"
  & python -m venv $Venv
  if ($LASTEXITCODE -ne 0) { & py -3 -m venv $Venv }
}
$Py = "$Venv\Scripts\python.exe"
& $Py -m pip install --upgrade pip
& $Py -m pip install vieneu faster-whisper "av<17" soundfile numpy truststore
$env:HF_HOME = "$DataDir\hf"
Write-Host "... tai model VieNeu mot lan (lan chay dau)"
& $Py -c "from vieneu import Vieneu; Vieneu(); print('VieNeu OK')"
# tell tts.py where it is (same file Chatterbox uses)
$f = "$Root\voice_paths.json"
$j = if (Test-Path $f) { Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } else { [pscustomobject]@{} }
$j | Add-Member -NotePropertyName vieneu_py -NotePropertyValue $Py -Force
if (-not $j.PSObject.Properties["hf_home"]) { $j | Add-Member -NotePropertyName hf_home -NotePropertyValue $env:HF_HOME -Force }
$j | ConvertTo-Json | Set-Content $f -Encoding UTF8
Write-Host "OK  VieNeu: $Py" -ForegroundColor Green

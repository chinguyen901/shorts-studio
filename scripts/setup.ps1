# One-time setup on Windows 10/11 for shorts-studio + the Media Risk Skill dashboard.
# Run in PowerShell (no Administrator needed), from the skill folder:
#   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 [-DataDir D:\ShortsStudio] [-NoKokoro]
#       [-LightAssets]            photos, skies and room models only (without the ~1.5 GB of tree packs)
#       [-ChannelName "@name"]    written into channel.json when the file is created
#       [-CheckOnly]              install nothing, only test that this computer can make a video
# Voices: Chatterbox (default, MIT, offline) in its own venv + Kokoro (draft voice and character dialogue). No key needed.
# Big files (venv, torch, voice models, pip cache) go to -DataDir (default %USERPROFILE%\.shorts-studio);
# the paths are saved in <skill>\voice_paths.json so tts.py and the dashboard find them.
# Keys are never asked for here: ELEVENLABS_API_KEY is optional, set it yourself (see the end).
param([string]$DataDir = "", [switch]$NoKokoro, [switch]$LightAssets, [string]$ChannelName = "", [switch]$CheckOnly)
$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
# run again without -DataDir: keep the folder of the last setup, so nothing is downloaded twice
if (-not $DataDir) {
  try { $DataDir = (Get-Content "$Root\voice_paths.json" -Raw -ErrorAction Stop | ConvertFrom-Json).data_dir } catch {}
  if (-not $DataDir) { $DataDir = "$env:USERPROFILE\.shorts-studio" }
}
New-Item -ItemType Directory -Force "$DataDir\cache\pip", "$DataDir\cache\hf", "$DataDir\cache\torch", "$DataDir\kokoro" | Out-Null
$env:PIP_CACHE_DIR = "$DataDir\cache\pip"; $env:HF_HOME = "$DataDir\cache\hf"; $env:TORCH_HOME = "$DataDir\cache\torch"
Write-Host "Du lieu lon (venv, model giong) luu o: $DataDir" -ForegroundColor Cyan
function Have($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User") + ";$env:USERPROFILE\.local\bin" }
function Need($cmd, $id, $name) {
  if (Have $cmd) { Write-Host "OK  $name" -ForegroundColor Green; return }
  if (Have "winget") { Write-Host "... cai $name (winget $id)"; winget install --id $id -e --accept-source-agreements --accept-package-agreements; RefreshPath }
  if (Have $cmd) { Write-Host "OK  $name" -ForegroundColor Green } else { Write-Host "!!  Chua cai duoc $name - cai tay roi chay lai script" -ForegroundColor Red }
}

# Does this computer make a picture and a voice? Builds the board of the example story in a temporary folder.
function Test-Studio {
  RefreshPath
  $bad = @()
  Write-Host ""; Write-Host "=== Kiem tra may nay ===" -ForegroundColor Cyan
  foreach ($c in @("node", "ffmpeg", "ffprobe", "git", "claude")) { if (-not (Have $c)) { $bad += "thieu lenh $c" } }
  $py = if ((Have "py") -and ((& py -3 -c "print(1)" 2>$null) -eq "1")) { "py" } else { "python" }
  $pa = @(if ($py -eq "py") { "-3" })
  & $py @pa -c "import numpy, scipy, soundfile, requests, PIL" 2>$null; if ($LASTEXITCODE -ne 0) { $bad += "thieu thu vien Python" }
  if (-not (Test-Path "$Root\engine\node_modules\playwright")) { $bad += "chua cai engine (npm)" }
  if (-not (Test-Path "$Root\web\dist\index.html")) { $bad += "chua build giao dien dashboard" }
  if (-not (Get-ChildItem "$Root\engine\assets\textures" -Filter *.jpg -ErrorAction SilentlyContinue)) { $bad += "chua tai anh be mat that (engine\assets\textures)" }
  if (-not (Get-ChildItem "$Root\engine\assets\hdri" -Filter *.hdr -ErrorAction SilentlyContinue)) { $bad += "chua tai anh troi HDR" }
  if (-not (Test-Path "$DataDir\venvs\chatterbox\Scripts\python.exe")) { $bad += "chua cai giong Chatterbox" }
  if (-not $bad) {
    $tmp = Join-Path $env:TEMP ("shorts-check-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
    Copy-Item "$Root\examples\junes-cake" $tmp -Recurse
    Write-Host "... dung thu mot video mau (1-3 phut)"
    $voice = @(if (-not $NoKokoro) { "--voice"; "kokoro" })
    $log = & $py @pa "$Root\scripts\build.py" $tmp --board @voice 2>&1 | Out-String
    if (-not (Test-Path "$tmp\stills\board.jpg")) { $bad += "dung thu that bai"; Write-Host ($log -split "`n" | Select-Object -Last 15 | Out-String) }
    Remove-Item $tmp -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue
  }
  if ($bad) { Write-Host "!!  May nay CHUA san sang:" -ForegroundColor Red; $bad | ForEach-Object { Write-Host "    - $_" -ForegroundColor Red }; return $false }
  Write-Host "OK  May nay da san sang lam video" -ForegroundColor Green
  return $true
}
if ($CheckOnly) { if (Test-Studio) { exit 0 } else { exit 1 } }

Need "node" "OpenJS.NodeJS.LTS" "Node.js"
function PyWorks($c) { if (-not (Have $c)) { return $false }; $o = & $c -c "print(1)" 2>$null; return $o -eq "1" }
if (-not (PyWorks "py") -and -not (PyWorks "python")) { Need "py" "Python.Python.3.12" "Python 3" } else { Write-Host "OK  Python" -ForegroundColor Green }
Need "ffmpeg" "Gyan.FFmpeg" "ffmpeg"
Need "git" "Git.Git" "Git for Windows (Claude Code dung Git Bash de chay lenh)"

if (-not (Have "claude")) {
  Write-Host "... cai Claude Code (installer chinh thuc)"
  irm https://claude.ai/install.ps1 | iex
  RefreshPath
}
# the Claude installer puts claude.exe in ~/.local/bin but may not add it to the saved PATH: add it once
$LocalBin = "$env:USERPROFILE\.local\bin"; $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ((Test-Path "$LocalBin\claude.exe") -and -not (($UserPath -split ";") -contains $LocalBin)) {
  [Environment]::SetEnvironmentVariable("Path", ($UserPath.TrimEnd(";") + ";" + $LocalBin), "User"); Write-Host "... da them $LocalBin vao PATH"
}
if (Have "claude") { Write-Host "OK  Claude Code" -ForegroundColor Green } else { Write-Host "!!  Chua thay lenh claude - mo terminal moi va chay 'claude --version'" -ForegroundColor Red }

$Py = if (PyWorks "py") { "py" } else { "python" }
# "-3": without it the py launcher follows the scripts' "#!/usr/bin/env python3" line to the Microsoft Store alias
$PyArgs = @(if ($Py -eq "py") { "-3" })
Write-Host "... thu vien engine (three.js, Playwright)"
# "npm ci" installs exactly the locked versions and leaves package-lock.json untouched
Push-Location "$Root\engine"; npm ci; if ($LASTEXITCODE -ne 0) { npm install }; npx playwright install chromium; Pop-Location
Write-Host "... giao dien dashboard (web/)"
Push-Location "$Root\web"; npm ci; if ($LASTEXITCODE -ne 0) { npm install }; npm run build; Pop-Location
Write-Host "... thu vien Python"
& $Py @PyArgs -m pip install --user numpy scipy soundfile requests truststore pillow "psycopg[binary]"
# Asset that (troi HDR, anh chup be mat, model 3D; khoang 2 GB, voi -LightAssets it hon nhieu) nam o DataDir\assets, noi vao engine\assets bang junction.
$EA = "$Root\engine\assets"; $DA = "$DataDir\assets"
if (-not ((Get-Item $EA -ErrorAction SilentlyContinue).LinkType -eq "Junction")) {
  New-Item -ItemType Directory -Force $DA | Out-Null
  if (Test-Path $EA) { robocopy $EA $DA /E /NFL /NDL /NJH /NJS /NP | Out-Null; Remove-Item $EA -Recurse -Force -Confirm:$false }
  cmd /c mklink /J "$EA" "$DA" | Out-Null
}
Write-Host "... asset 3D/HDR va be mat anh that (Poly Haven CC0, co the mat 5-30 phut)"
if ($LightAssets) { & $Py @PyArgs "$Root\scripts\get_assets.py" --polyhaven --packs interior } else { & $Py @PyArgs "$Root\scripts\get_assets.py" --polyhaven }

# ---- Giong doc Chatterbox (MIT, offline, dung thuong mai duoc) - venv rieng vi can dung Python 3.11 + torch
Write-Host "... giong doc Chatterbox (venv rieng, lan dau tai ~3-4 GB, co the mat 10-20 phut)"
$Venv = "$DataDir\venvs\chatterbox"
$VPy = "$Venv\Scripts\python.exe"
function Find-Py311 {
  if (Have "py") { $o = & py -3.11 -c "print(1)" 2>$null; if ($o -eq "1") { return ,@("py", "-3.11") } }
  foreach ($c in @("python", "python3.11", "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe")) {
    if ((Have $c) -or (Test-Path $c)) { $ver = & $c -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null; if ($ver -eq "3.11") { return ,@($c) } }   # leading comma: keep a 1-item array an array
  }
  return $null
}
if (-not (Test-Path $VPy)) {
  $P311 = Find-Py311
  if (-not $P311 -and (Have "winget")) { Write-Host "... cai Python 3.11 (winget)"; winget install --id Python.Python.3.11 -e --accept-source-agreements --accept-package-agreements; RefreshPath; $P311 = Find-Py311 }
  if ($P311) { $exe = $P311[0]; $rest = @($P311 | Select-Object -Skip 1); Write-Host "    tao venv bang $($P311 -join ' ')"; & $exe @rest -m venv $Venv } else { Write-Host "!!  Khong tim thay Python 3.11 - cai tay roi chay lai script" -ForegroundColor Red }
}
if (Test-Path $VPy) {
  & $VPy -m pip install --upgrade pip
  $gpu = (Have "nvidia-smi") -and ((& nvidia-smi -L 2>$null) -match "GPU")
  if ($gpu) {
    $drv = (& nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>$null | Select-Object -First 1)
    if ($drv -and ([double]($drv.Split(".")[0])) -lt 551) { Write-Host "!!  Driver NVIDIA $drv qua cu: giong se chay bang CPU (cham). Cap nhat driver tu nvidia.com roi chay lai." -ForegroundColor Yellow }
  }
  if ($gpu) { Write-Host "... thay card NVIDIA: cai torch ban CUDA"; & $VPy -m pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124 }
  else { Write-Host "... khong thay card NVIDIA: torch ban CPU (giong tao cham hon, van chay duoc)" }
  & $VPy -m pip install chatterbox-tts faster-whisper soundfile truststore
  & $VPy -c "import chatterbox, faster_whisper; print('chatterbox ok')"
  if ($LASTEXITCODE -eq 0) { Write-Host "OK  Chatterbox" -ForegroundColor Green } else { Write-Host "!!  Chatterbox chua cai xong - xem loi o tren" -ForegroundColor Red }
}

# ---- Giong nhap Kokoro (Apache-2.0, nhanh, ~330 MB model)
if (-not $NoKokoro) {
  Write-Host "... giong nhap Kokoro"
  & $Py @PyArgs -m pip install --user kokoro-onnx
  $kb = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
  foreach ($f in @("kokoro-v1.0.onnx", "voices-v1.0.bin")) {
    if (-not (Test-Path "$DataDir\kokoro\$f")) {
      Write-Host "    tai $f"; $ProgressPreference = "SilentlyContinue"
      try { Invoke-WebRequest -UseBasicParsing -Uri "$kb/$f" -OutFile "$DataDir\kokoro\$f.part"; Move-Item -Force "$DataDir\kokoro\$f.part" "$DataDir\kokoro\$f" }
      catch { Write-Host "!!  Tai $f that bai: $_" -ForegroundColor Red }
    }
  }
  & $Py @PyArgs -c "import kokoro_onnx; print('kokoro ok')"
  if ($LASTEXITCODE -eq 0 -and (Test-Path "$DataDir\kokoro\voices-v1.0.bin")) { Write-Host "OK  Kokoro" -ForegroundColor Green } else { Write-Host "!!  Kokoro chua cai xong - xem loi o tren" -ForegroundColor Red }
}

# ---- Font: Poppins (phu de) + Archivo Black (bien hieu trong canh 3D). SIL OFL, mien phi thuong mai.
# Tai vao engine\assets\fonts (build.py dua thang cho ffmpeg) va cai cho user hien tai (khong can Admin; Chrome/engine dung).
Write-Host "... font Poppins + Archivo Black"
$FontDir = "$Root\engine\assets\fonts"; New-Item -ItemType Directory -Force $FontDir | Out-Null
$gf = "https://github.com/google/fonts/raw/main/ofl"
$fonts = [ordered]@{ "Poppins-Regular.ttf" = "$gf/poppins/Poppins-Regular.ttf"; "Poppins-Bold.ttf" = "$gf/poppins/Poppins-Bold.ttf";
  "Poppins-ExtraBold.ttf" = "$gf/poppins/Poppins-ExtraBold.ttf"; "ArchivoBlack-Regular.ttf" = "$gf/archivoblack/ArchivoBlack-Regular.ttf";
  "BeVietnamPro-Regular.ttf" = "$gf/bevietnampro/BeVietnamPro-Regular.ttf"; "BeVietnamPro-Bold.ttf" = "$gf/bevietnampro/BeVietnamPro-Bold.ttf";
  "BeVietnamPro-ExtraBold.ttf" = "$gf/bevietnampro/BeVietnamPro-ExtraBold.ttf"; "BeVietnamPro-Black.ttf" = "$gf/bevietnampro/BeVietnamPro-Black.ttf" }
$UserFonts = "$env:LOCALAPPDATA\Microsoft\Windows\Fonts"; New-Item -ItemType Directory -Force $UserFonts | Out-Null
$RegKey = "HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts"
$fontOk = $true
foreach ($f in $fonts.Keys) {
  if (-not (Test-Path "$FontDir\$f")) {
    $ProgressPreference = "SilentlyContinue"
    try { Invoke-WebRequest -UseBasicParsing -Uri $fonts[$f] -OutFile "$FontDir\$f.part"; Move-Item -Force "$FontDir\$f.part" "$FontDir\$f" }
    catch { Write-Host "!!  Tai font $f that bai: $_" -ForegroundColor Red; $fontOk = $false; continue }
  }
  if (-not (Test-Path "$env:WINDIR\Fonts\$f") -and -not (Test-Path "$UserFonts\$f")) {
    Copy-Item "$FontDir\$f" "$UserFonts\$f"
    $name = ($f -replace "\.ttf$", "" -replace "-Regular$", "" -replace "-", " ") + " (TrueType)"
    New-ItemProperty -Path $RegKey -Name $name -Value "$UserFonts\$f" -PropertyType String -Force | Out-Null
  }
}
if ($fontOk) { Write-Host "OK  Font (mo lai Chrome/dashboard neu dang mo de nhan font moi)" -ForegroundColor Green }

# where tts.py / the dashboard find the voices (no secrets in here)
@{ chatterbox_py = $VPy; hf_home = $env:HF_HOME; torch_home = $env:TORCH_HOME; kokoro_dir = "$DataDir\kokoro"; data_dir = "$DataDir" } | ConvertTo-Json | ForEach-Object { [IO.File]::WriteAllText("$Root\voice_paths.json", $_) }   # UTF-8 without BOM
Write-Host "OK  Da luu duong dan giong vao voice_paths.json" -ForegroundColor Green
if (-not (Test-Path "$Root\channel.json")) {
  $ch = Get-Content "$Root\channel.example.json" -Raw
  if ($ChannelName) { $ch = $ch.Replace("@yourchannel", $ChannelName) }
  [IO.File]::WriteAllText("$Root\channel.json", $ch)
  Write-Host "... da tao channel.json (kiem tra ten kenh + avatar)"
}

[void](Test-Studio)

Write-Host ""
Write-Host "Xong. Con 3 viec anh tu lam:" -ForegroundColor Cyan
Write-Host " 1. Mo terminal MOI, chay:  claude   (dang nhap bang tai khoan Claude Pro, roi go /exit)"
Write-Host " 2. (Tuy chon) Giong mac dinh la Chatterbox, khong can khoa. Chi khi muon dung ElevenLabs: setx ELEVENLABS_API_KEY `"khoa-cua-anh`""
Write-Host " 3. Mo dashboard: double-click start-dashboard.bat  (hoac: $Py dashboard\server.py)"

$ErrorActionPreference = 'Continue'
$logPath = Join-Path $env:TEMP 'customkreokontrol-spicetify-setup.log'
"Starting Spicetify/Spicy Lyrics setup $(Get-Date)" | Out-File -FilePath $logPath

function Write-Log($msg) {
  $msg | Out-File -FilePath $logPath -Append
}

function Show-Message($text) {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show($text, 'Custom Kreo Kontrol - Spicetify Setup', 'OK', 'Information') | Out-Null
}

$spotifyExe = Join-Path $env:APPDATA 'Spotify\Spotify.exe'
if (-not (Test-Path $spotifyExe)) {
  Write-Log "Spotify not found at $spotifyExe"
  Show-Message 'Spotify was not found on this computer. Install Spotify first, then run the setup again from the app Lyrics tab.'
  exit 1
}

try {
  Write-Log 'Installing Spicetify CLI...'
  Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/spicetify/cli/main/install.ps1' | Invoke-Expression
} catch {
  Write-Log "Spicetify CLI install failed: $_"
}

$spicetifyExe = Join-Path $env:LOCALAPPDATA 'spicetify\spicetify.exe'
if (-not (Test-Path $spicetifyExe)) {
  Write-Log 'spicetify.exe not found after install attempt'
  Show-Message 'Spicetify installation failed. Install it manually from spicetify.app, then run the setup again.'
  exit 1
}

try {
  Write-Log 'Installing Spicetify Marketplace...'
  Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/spicetify/marketplace/main/resources/install.ps1' | Invoke-Expression
} catch {
  Write-Log "Marketplace install failed: $_"
}

$extDir = Join-Path $env:LOCALAPPDATA 'spicetify\Extensions'
New-Item -ItemType Directory -Force -Path $extDir | Out-Null

try {
  Write-Log 'Downloading Spicy Lyrics extension...'
  Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/spikerko/spicy-lyrics/main/builds/spicy-lyrics.mjs' -OutFile (Join-Path $extDir 'spicy-lyrics.mjs')
} catch {
  Write-Log "Spicy Lyrics download failed: $_"
}

$ourExtSource = Join-Path $PSScriptRoot 'kreoLyricsBridge.js'
if (Test-Path $ourExtSource) {
  Copy-Item $ourExtSource (Join-Path $extDir 'kreoLyricsBridge.js') -Force
  Write-Log 'Copied kreoLyricsBridge.js'
} else {
  Write-Log 'Bundled kreoLyricsBridge.js not found next to script'
}

& $spicetifyExe config extensions spicy-lyrics.mjs 2>&1 | Out-File -FilePath $logPath -Append
& $spicetifyExe config extensions kreoLyricsBridge.js 2>&1 | Out-File -FilePath $logPath -Append
& $spicetifyExe backup apply 2>&1 | Out-File -FilePath $logPath -Append
& $spicetifyExe apply 2>&1 | Out-File -FilePath $logPath -Append

Write-Log 'Setup complete'
Show-Message 'Spicetify, Spicy Lyrics, and the keyboard lyrics extension are set up. Restarting Spotify now.'

Stop-Process -Name Spotify -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Start-Process $spotifyExe

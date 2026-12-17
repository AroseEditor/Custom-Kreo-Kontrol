$ErrorActionPreference = 'Continue'
$logPath = Join-Path $env:TEMP 'customkreokontrol-wallpaper-setup.log'
"Starting Wallpaper Engine wallpaper setup $(Get-Date)" | Out-File -FilePath $logPath

function Write-Log($msg) {
  $msg | Out-File -FilePath $logPath -Append
}

function Show-Message($text) {
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show($text, 'Custom Kreo Kontrol - Wallpaper Setup', 'OK', 'Information') | Out-Null
}

function Find-SteamLibraries {
  $steamPath = $null
  try {
    $steamPath = (Get-ItemProperty -Path 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam' -ErrorAction Stop).InstallPath
  } catch {}
  if (-not $steamPath) {
    try {
      $steamPath = (Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -ErrorAction Stop).SteamPath
    } catch {}
  }
  if (-not $steamPath -or -not (Test-Path $steamPath)) { return @() }

  $libs = @($steamPath)
  $vdf = Join-Path $steamPath 'steamapps\libraryfolders.vdf'
  if (Test-Path $vdf) {
    $content = Get-Content $vdf -Raw
    $matches = [regex]::Matches($content, '"path"\s*"([^"]+)"')
    foreach ($m in $matches) {
      $p = $m.Groups[1].Value -replace '\\\\', '\'
      if ($p -and (Test-Path $p)) { $libs += $p }
    }
  }
  return $libs | Select-Object -Unique
}

$weDir = $null
foreach ($lib in (Find-SteamLibraries)) {
  $candidate = Join-Path $lib 'steamapps\common\wallpaper_engine'
  if (Test-Path $candidate) {
    $weDir = $candidate
    break
  }
}

if (-not $weDir) {
  Write-Log 'Wallpaper Engine installation not found'
  Show-Message 'Wallpaper Engine was not found on this computer. Install it from Steam, then copy the "wallpaper" folder from the app into its projects\myprojects folder manually.'
  exit 1
}

$myprojects = Join-Path $weDir 'projects\myprojects'
New-Item -ItemType Directory -Force -Path $myprojects | Out-Null

$dest = Join-Path $myprojects 'CustomKreoLyricsWallpaper'
$source = Join-Path $PSScriptRoot 'wallpaper'

try {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  Copy-Item -Path (Join-Path $source '*') -Destination $dest -Recurse -Force
  Write-Log "Copied wallpaper to $dest"
  Show-Message 'The Kreo Lyrics wallpaper has been added to Wallpaper Engine. Open Wallpaper Engine and look under My Wallpapers for "Kreo Lyrics Wallpaper" to apply it.'
} catch {
  Write-Log "Copy failed: $_"
  Show-Message 'Could not copy the wallpaper into Wallpaper Engine automatically. You can copy it manually from the app folder into Wallpaper Engine''s projects\myprojects folder.'
}

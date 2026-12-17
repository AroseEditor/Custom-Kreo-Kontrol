!macro customInstall
  MessageBox MB_YESNO|MB_ICONQUESTION "Automatically install Spicetify + Spicy Lyrics + the keyboard lyrics extension, and patch Spotify?$\r$\n$\r$\nOff by default. Choose No to skip and set it up later from the app's Lyrics tab." IDYES do_spicetify_setup IDNO skip_spicetify_setup

  do_spicetify_setup:
    IfFileExists "$APPDATA\Spotify\Spotify.exe" spicetify_spotify_ok spicetify_spotify_missing

    spicetify_spotify_missing:
      MessageBox MB_OK|MB_ICONEXCLAMATION "No Spotify installation was detected on this computer. Install Spotify first, then run this setup again from the app's Lyrics tab."
      Goto skip_spicetify_setup

    spicetify_spotify_ok:
      DetailPrint "Setting up Spicetify + Spicy Lyrics..."
      SetOutPath "$PLUGINSDIR"
      File "${BUILD_RESOURCES_DIR}\setup-spicetify.ps1"
      File "${BUILD_RESOURCES_DIR}\kreoLyricsBridge.js"
      nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PLUGINSDIR\setup-spicetify.ps1"'

  skip_spicetify_setup:

  MessageBox MB_YESNO|MB_ICONQUESTION "Also install the live lyrics wallpaper into Wallpaper Engine (if installed)?$\r$\n$\r$\nOff by default. Requires Wallpaper Engine from Steam." IDYES do_wallpaper_setup IDNO skip_wallpaper_setup

  do_wallpaper_setup:
    DetailPrint "Setting up the Kreo Lyrics wallpaper..."
    SetOutPath "$PLUGINSDIR"
    File "${BUILD_RESOURCES_DIR}\setup-wallpaper.ps1"
    SetOutPath "$PLUGINSDIR\wallpaper"
    File /r "${BUILD_RESOURCES_DIR}\wallpaper\*.*"
    SetOutPath "$PLUGINSDIR"
    nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PLUGINSDIR\setup-wallpaper.ps1"'

  skip_wallpaper_setup:
!macroend

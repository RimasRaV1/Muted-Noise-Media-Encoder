!include "MUI2.nsh"

!ifndef APP_VERSION
  !define APP_VERSION "2026.12.4"
!endif
!ifndef APP_DISPLAY_VERSION
  !define APP_DISPLAY_VERSION "v2026-12.4"
!endif

Name "Muted Noise Media Encoder ${APP_DISPLAY_VERSION}"
OutFile "..\MutedNoiseMediaEncoder-${APP_DISPLAY_VERSION}-Setup.exe"
Unicode True

VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName" "Muted Noise Media Encoder"
VIAddVersionKey "CompanyName" "Muted Noise"
VIAddVersionKey "FileDescription" "Muted Noise Media Encoder Installer"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "ProductVersion" "${APP_DISPLAY_VERSION}"

; Per-user install into %LOCALAPPDATA% — zero UAC admin prompt and zero Program Files write-protection blocks!
InstallDir "$LOCALAPPDATA\Muted Noise Media Encoder"
InstallDirRegKey HKCU "Software\MutedNoiseMediaEncoder" "InstallDir"
RequestExecutionLevel user

!define MUI_ABORTWARNING
!define MUI_ICON "..\src-tauri\icons\icon.ico"
!define MUI_UNICON "..\src-tauri\icons\icon.ico"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Muted Noise Media Encoder.exe"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Lithuanian"
!insertmacro MUI_LANGUAGE "English"

Section "Muted Noise Media Encoder" SecMain
  SectionIn RO
  SetOutPath "$INSTDIR"

  ; Main Tauri desktop executable
  File "..\release-installer\Muted Noise Media Encoder.exe"

  ; Bundled Node runtime + standalone backend + Vite dist
  SetOutPath "$INSTDIR\runtime"
  File /r "..\release-installer\runtime\*.*"

  ; Save install location & Add/Remove Programs uninstaller entry (HKCU)
  WriteRegStr HKCU "Software\MutedNoiseMediaEncoder" "InstallDir" "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MutedNoiseMediaEncoder" "DisplayName" "Muted Noise Media Encoder"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MutedNoiseMediaEncoder" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MutedNoiseMediaEncoder" "DisplayIcon" "$INSTDIR\Muted Noise Media Encoder.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MutedNoiseMediaEncoder" "Publisher" "Muted Noise"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MutedNoiseMediaEncoder" "DisplayVersion" "${APP_DISPLAY_VERSION}"

  ; Start Menu & Desktop shortcuts
  CreateDirectory "$SMPROGRAMS\Muted Noise Media Encoder"
  CreateShortcut "$SMPROGRAMS\Muted Noise Media Encoder\Muted Noise Media Encoder.lnk" "$INSTDIR\Muted Noise Media Encoder.exe"
  CreateShortcut "$SMPROGRAMS\Muted Noise Media Encoder\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Muted Noise Media Encoder.lnk" "$INSTDIR\Muted Noise Media Encoder.exe"
SectionEnd

Section "Uninstall"
  ; Remove shortcuts
  Delete "$DESKTOP\Muted Noise Media Encoder.lnk"
  RMDir /r "$SMPROGRAMS\Muted Noise Media Encoder"

  ; Remove app binaries & runtime (keep user's ./tools and ./logs unless folder is empty)
  Delete "$INSTDIR\Muted Noise Media Encoder.exe"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir /r "$INSTDIR\runtime"
  RMDir "$INSTDIR"

  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MutedNoiseMediaEncoder"
  DeleteRegKey HKCU "Software\MutedNoiseMediaEncoder"
SectionEnd

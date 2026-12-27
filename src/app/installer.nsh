; What our installer for Windows does beside what electron-builder's does by itself. That one runs the uninstaller of
; the Glopper it replaces, which then knows ${isUpdated}. NSIS checks the whole file before it does anything, so a
; damaged download changes nothing.

; GLOPPER_SAYS, which is what this Glopper answers to `glopper --version`
!include says.nsh
; GLOPPER_NEEDS, the room it needs on a disk while it is installed, and `compareAll`, which compares each of its files
!include whole.nsh

; Each is a program of Glopper that this one holds until the old Glopper is gone, so that nobody can start it: no app,
; agent or terminal
Var heldNode
Var heldCommand
Var heldApp

; Opens one for writing, which Windows refuses while it runs, so $R0 is -1 then. It can still be moved and deleted
!macro hold HELD PROGRAM
  StrCpy $R0 ${HELD}
  ${if} $R0 == ""
  ${andIf} ${FileExists} "$INSTDIR\${PROGRAM}"
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\${PROGRAM}", i 0x40000000, i 7, p 0, i 3, i 0, p 0) p .R0'
    ${if} $R0 != -1
      StrCpy ${HELD} $R0
    ${endIf}
  ${endIf}
!macroend

!macro letGo HELD
  ${if} ${HELD} != ""
    System::Call 'kernel32::CloseHandle(p ${HELD})'
    StrCpy ${HELD} ""
  ${endIf}
!macroend

!macro letAllGo
  !insertmacro letGo $heldNode
  !insertmacro letGo $heldCommand
  !insertmacro letGo $heldApp
!macroend

; Refuses a disk without enough room. Once the old Glopper is gone, it would be too late
!macro needRoom FOLDER
  ${GetRoot} "${FOLDER}" $R1
  ClearErrors
  ${DriveSpace} "$R1\" "/D=F /S=M" $R0
  ${ifNot} ${errors}
  ${andIf} $R0 < ${GLOPPER_NEEDS}
    MessageBox MB_OK|MB_ICONSTOP "Glopper requires ${GLOPPER_NEEDS} MB of disk space on drive $R1 to install, but only $R0 MB is available. Nothing was changed. Free up disk space and run the installer again." /SD IDOK
    SetErrorLevel 2
    Quit
  ${endIf}
  ClearErrors
!macroend

; Whether a file is there and as large as it was made. $R0 is 1 when one isn't
!macro compare FILE SIZE
  StrCpy $1 ""
  FileOpen $0 "$INSTDIR\${FILE}" r
  FileSeek $0 0 END $1
  FileClose $0
  ${if} $1 != ${SIZE}
    StrCpy $R0 1
  ${endIf}
!macroend

; Before anything changes. Nothing is ended by force, or somebody could lose what they are writing. electron-builder's own way
; does that, and doesn't see a Glopper that runs without a window.
!macro customCheckAppRunning
  !ifndef BUILD_UNINSTALLER
    !insertmacro needRoom $TEMP
    !insertmacro needRoom $INSTDIR
  !endif
  ; It is about the installed Glopper, also in a terminal where somebody uses another home folder
  System::Call 'kernel32::SetEnvironmentVariable(t "GLOPPER_HOME", p 0)'
  ${if} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${do}
      nsExec::Exec /TIMEOUT=30000 `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --quit`
      Pop $R0
      StrCpy $R1 0
      ${if} $R0 == 3 ; somebody keeps it open, such as for a comment that can't be saved
        StrCpy $R1 40
      ${endIf}
      ${doWhile} $R1 < 40
        ; The app comes last, or it couldn't be asked again
        !insertmacro hold $heldNode "resources\node.exe"
        ${if} $R0 != -1
          !insertmacro hold $heldCommand "bin\glopper.exe"
        ${endIf}
        ${if} $R0 != -1
          !insertmacro hold $heldApp "${APP_EXECUTABLE_FILENAME}"
        ${endIf}
        ${if} $R0 != -1
          ${break}
        ${endIf}
        IntOp $R1 $R1 + 1
        Sleep 250
      ${loop}
      ${if} $R1 < 40
        ${break}
      ${endIf}
      !insertmacro letAllGo
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY again
      SetErrorLevel 2
      Quit
      again:
    ${loop}
    ClearErrors
  ${endIf}
!macroend

; Once the old Glopper is gone, and before the new one comes. Where nobody could remove the old one, the new one is
; written into the same files. The rest is what electron-builder does without this
!macro customUnInstallCheck
  !insertmacro letAllGo
  ${if} ${errors}
    DetailPrint "Could not start the uninstaller"
  ${elseIf} $R0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0" /SD IDOK
    SetErrorLevel 2
    Quit
  ${endIf}
!macroend

; Windows takes `glopper` and `Glopper` for one name, and electron-builder leaves a shortcut alone whose name is the same for
; Windows. So one that is there gets its name and its description again. One that somebody deleted stays away
!macro respell SHORTCUT
  ${if} ${FileExists} "${SHORTCUT}"
    Rename "${SHORTCUT}" "${SHORTCUT}"
    CreateShortCut "${SHORTCUT}" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "${SHORTCUT}" "${APP_ID}"
  ${endIf}
!macroend

!macro customInstall
  !insertmacro respell "$newStartMenuLink"
  !insertmacro respell "$newDesktopLink"

  ; electron-builder keeps this installer for an updater, which Glopper doesn't have
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  ${StdUtils.GetParentPath} $0 "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  RMDir "$0" ; only when nothing else is in it

  ; Its unpacking goes on when a file can't be written, such as on a full disk
  StrCpy $R0 0
  !insertmacro compareAll
  ClearErrors
  nsExec::ExecToStack /TIMEOUT=60000 `"$INSTDIR\bin\glopper.exe" --version`
  Pop $0
  Pop $1
  ${if} $R0 != 0
  ${orIf} $0 != 0
  ${orIf} $1 != "${GLOPPER_SAYS}$\n"
    MessageBox MB_OK|MB_ICONSTOP "Glopper was not installed completely. Your projects and settings are safe. Run the installer again to repair the installation." /SD IDOK
    SetErrorLevel 2
    Quit
  ${endIf}

  nsExec::ExecToStack /OEM `"$INSTDIR\resources\on-path.exe" add "$INSTDIR\bin"`
  Pop $0
  Pop $1
  ${if} $0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "Glopper is installed, but could not be added to PATH. The app works normally. To use the glopper command in a terminal, add this folder to PATH: $INSTDIR\bin" /SD IDOK
  ${elseIf} $1 != ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "Glopper is installed, but another program named glopper was found at $1. Running glopper in a terminal may start that one instead. Remove it if you want the glopper command to use this version." /SD IDOK
  ${endIf}
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    nsExec::Exec `"$INSTDIR\resources\on-path.exe" remove "$INSTDIR\bin"`
    Pop $0
  ${endIf}
!macroend

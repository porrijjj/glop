; What our installer for Windows does beside what electron-builder's does by itself. That one runs the uninstaller of the glop
; it replaces, which then knows ${isUpdated}. NSIS checks the whole file before it does anything, so a damaged download changes
; nothing.

; GLOP_SAYS, which is what this glop answers to `glop --version`
!include says.nsh

; Each is a program of glop that this one holds, so that nobody can start it: no app, agent or terminal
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
  ${endIf}
!macroend

; Before anything changes. Nothing is ended by force, or somebody could lose what they are writing. electron-builder's own way
; does that, and doesn't see a glop that runs without a window.
!macro customCheckAppRunning
  ; It is about the installed glop, also in a terminal where somebody uses another home folder
  System::Call 'kernel32::SetEnvironmentVariable(t "GLOP_HOME", p 0)'
  ${if} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${do}
      nsExec::Exec /TIMEOUT=30000 `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --quit`
      Pop $R0
      StrCpy $R1 0
      ${do}
        ; The app comes last, or it couldn't be asked again
        !insertmacro hold $heldNode "resources\node.exe"
        ${if} $R0 != -1
          !insertmacro hold $heldCommand "bin\glop.exe"
        ${endIf}
        ${if} $R0 != -1
          !insertmacro hold $heldApp "${APP_EXECUTABLE_FILENAME}"
        ${endIf}
        ${if} $R0 != -1
          ${break}
        ${endIf}
        IntOp $R1 $R1 + 1
        Sleep 250
      ${loopUntil} $R1 >= 40
      ${if} $R1 < 40
        ${break}
      ${endIf}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY +2
      Quit
    ${loop}
    ClearErrors
  ${endIf}
!macroend

!macro customInstall
  ; electron-builder keeps this installer for an updater, which glop doesn't have
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  ${StdUtils.GetParentPath} $0 "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  RMDir "$0" ; only when nothing else is in it

  ; Without an uninstaller of the old glop, the new one was written into the same files
  !insertmacro letGo $heldNode
  !insertmacro letGo $heldCommand
  !insertmacro letGo $heldApp

  ; Its unpacking goes on when a file can't be written, such as on a full disk
  nsExec::ExecToStack /TIMEOUT=60000 `"$INSTDIR\bin\glop.exe" --version`
  Pop $0
  Pop $1
  ${if} $0 != 0
  ${orIf} $1 != "${GLOP_SAYS}$\n"
    MessageBox MB_OK|MB_ICONSTOP "glop was not installed completely. Your projects and settings are safe. Run the installer again to repair the installation." /SD IDOK
    SetErrorLevel 2
    Quit
  ${endIf}

  nsExec::ExecToStack /OEM `"$INSTDIR\resources\on-path.exe" add "$INSTDIR\bin"`
  Pop $0
  Pop $1
  ${if} $0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "glop is installed, but could not be added to PATH. The app works normally. To use the glop command in a terminal, add this folder to PATH: $INSTDIR\bin" /SD IDOK
  ${elseIf} $1 != ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "glop is installed, but another program named glop was found at $1. Running glop in a terminal may start that one instead. Remove it if you want the glop command to use this version." /SD IDOK
  ${endIf}
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    nsExec::Exec `"$INSTDIR\resources\on-path.exe" remove "$INSTDIR\bin"`
    Pop $0
  ${endIf}
!macroend

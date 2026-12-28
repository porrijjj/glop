; What our installer for Windows does beside what electron-builder's does by itself. That one runs the uninstaller of
; the Glopper it replaces, which then knows ${isUpdated}. NSIS checks the whole file before it does anything, so a
; damaged download changes nothing.

; GLOPPER_SAYS, which is what this Glopper answers to `glopper --version`
!include says.nsh
; GLOPPER_NEEDS, the room it needs on a disk while it is installed, and `compareAll`, which compares each of its files
!include whole.nsh
; For what is inside a shortcut
!include Win\COM.nsh
!include Win\Propkey.nsh

; Each is a program of Glopper that this one holds until the old Glopper is gone, so that nobody can start it: no app,
; agent or terminal
Var heldNode
Var heldCommand
Var heldApp

!ifndef BUILD_UNINSTALLER
  ; For each shortcut, 1 when it has to be there and 0 when not
  Var inMenu
  Var onDesktop
  Var menuBox
  Var desktopBox
!endif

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

; An update has no window, so where nothing has changed it opens the old Glopper again, which says WHY in its own words.
; `updating.ts` has them
!macro openOld WHY
  ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "open" "--not-updated=${WHY}"
!macroend

; The one of `updating.cs`, which would go on saying that Glopper opens again
!macro closeSmallWindow
  FindWindow $0 "" "Updating Glopper${U+2026}"
  ${if} $0 != 0
    SendMessage $0 ${WM_CLOSE} 0 0 /TIMEOUT=2000
  ${endIf}
!macroend

; Once no Glopper can start any more. Only a box without /SD shows in an update too, and nobody would know otherwise
!macro sayBroken
  !insertmacro closeSmallWindow
  MessageBox MB_OK|MB_ICONSTOP|MB_TOPMOST|MB_SETFOREGROUND "Glopper could not be updated and cannot start right now. Your projects and settings are safe. To fix this, download the installer from https://github.com/porrijjj/glopper/releases and run it."
!macroend

; Refuses a disk without enough room. Once the old Glopper is gone, it would be too late
!macro needRoom FOLDER
  ${GetRoot} "${FOLDER}" $R1
  ClearErrors
  ${DriveSpace} "$R1\" "/D=F /S=M" $R0
  ${ifNot} ${errors}
  ${andIf} $R0 < ${GLOPPER_NEEDS}
    ${if} ${isUpdated}
      nsExec::Exec /TIMEOUT=30000 `"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --quit` ; it can still be closing, and would only be told
      Pop $0
      !insertmacro openOld room
    ${else}
      MessageBox MB_OK|MB_ICONSTOP "Glopper requires ${GLOPPER_NEEDS} MB of disk space on drive $R1 to install, but only $R0 MB is available. Nothing was changed. Free up disk space and run the installer again." /SD IDOK
    ${endIf}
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
  ; It is about the installed Glopper, also in a terminal where somebody uses another home folder
  System::Call 'kernel32::SetEnvironmentVariable(t "GLOPPER_HOME", p 0)'
  !ifndef BUILD_UNINSTALLER
    !insertmacro needRoom $TEMP
    !insertmacro needRoom $INSTDIR
  !endif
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
      !ifndef BUILD_UNINSTALLER ; which is always told that it is an update
        ${if} ${isUpdated}
          !insertmacro openOld use
        ${endIf}
      !endif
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
    ${if} ${isUpdated}
      ; It has put back what it moved, unless that failed too
      nsExec::Exec /TIMEOUT=60000 `"$INSTDIR\bin\glopper.exe" --version`
      Pop $0
      ${if} $0 == 0
        !insertmacro openOld old
      ${else}
        !insertmacro sayBroken
      ${endIf}
    ${else}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0" /SD IDOK
    ${endIf}
    SetErrorLevel 2
    Quit
  ${endIf}
!macroend

; Gives a shortcut the name by which Windows knows the app, so its windows stand at its icon in the taskbar
!macro sayApp SHORTCUT ID
  System::Store S
  !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} R0 ""
  ${if} $R0 P<> 0
    ${IUnknown::QueryInterface} $R0 '("${IID_IPersistFile}", .R1)'
    ${IUnknown::QueryInterface} $R0 '("${IID_IPropertyStore}", .R2)'
    ${if} $R1 P<> 0
    ${andIf} $R2 P<> 0
      ${IPersistFile::Load} $R1 '("${SHORTCUT}", 2).R3' ; 2 to read and write it
      ${if} $R3 == 0
        System::Call '*${SYSSTRUCT_PROPERTYKEY}(${PKEY_AppUserModel_ID})p.R4'
        System::Call '*(&w${NSIS_MAX_STRLEN} "${ID}")p.R5'
        System::Call '*(&i2 ${VT_LPWSTR}, &i6 0, p R5, p 0)p.R6'
        ${IPropertyStore::SetValue} $R2 '($R4, $R6)'
        ${IPropertyStore::Commit} $R2 ""
        ${IPersistFile::Save} $R1 '("${SHORTCUT}", 1)'
        System::Free $R6
        System::Free $R5
        System::Free $R4
      ${endIf}
    ${endIf}
    !insertmacro ComHlpr_SafeRelease $R2
    !insertmacro ComHlpr_SafeRelease $R1
    ${IUnknown::Release} $R0 ""
  ${endIf}
  System::Store L
!macroend

; Takes a shortcut out of the taskbar and the start menu, where somebody can have pinned it
!macro unpin SHORTCUT
  System::Store S
  System::Call 'shell32::SHCreateItemFromParsingName(w "${SHORTCUT}", p 0, g "{43826D1E-E718-42EE-BC55-A1E261C37BFE}", *p 0 .R0)'
  ${if} $R0 P<> 0
    !insertmacro ComHlpr_CreateInProcInstance ${CLSID_StartMenuPin} ${IID_IStartMenuPinnedList} R1 ""
    ${if} $R1 P<> 0
      ${IStartMenuPinnedList::RemoveFromList} $R1 '($R0)'
      ${IUnknown::Release} $R1 ""
    ${endIf}
    ${IUnknown::Release} $R0 ""
  ${endIf}
  System::Store L
!macroend

; Windows takes `glopper` and `Glopper` for one name, so electron-builder leaves a shortcut with the old spelling alone. This
; gives it the new one, also in its description, and keeps everything somebody set in it, such as a hotkey. It does
; nothing to one that is spelled right, and one that somebody deleted stays away
!macro respell SHORTCUT
  FindFirst $R0 $R1 "${SHORTCUT}"
  FindClose $R0
  ${if} $R1 != ""
  ${andIf} $R1 S!= "${SHORTCUT_NAME}.lnk"
    Rename "${SHORTCUT}" "${SHORTCUT}"
    !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} R0 ""
    ${if} $R0 P<> 0
      ${IUnknown::QueryInterface} $R0 '("${IID_IPersistFile}", .R1)'
      ${if} $R1 P<> 0
        ${IPersistFile::Load} $R1 '("${SHORTCUT}", 2).R2' ; 2 to read and write it
        ${if} $R2 == 0 ; otherwise it would be saved empty
          ${IShellLink::SetDescription} $R0 '("${APP_DESCRIPTION}")'
          ${IPersistFile::Save} $R1 '("${SHORTCUT}.new", 0).R2' ; so a full disk leaves the shortcut as it was
          ${if} $R2 == 0
            System::Call 'kernel32::MoveFileExW(w "${SHORTCUT}.new", w "${SHORTCUT}", i 1)' ; 1 to replace it
          ${endIf}
          Delete "${SHORTCUT}.new"
        ${endIf}
        ${IUnknown::Release} $R1 ""
      ${endIf}
      ${IUnknown::Release} $R0 ""
    ${endIf}
    ClearErrors
  ${endIf}
!macroend

; What the boxes show at first, and what counts without a window: a shortcut in the start menu, or over an installed Glopper
; those that are there now
!macro customInit
  ; The app says /S too, which also hides the window that checks this file. One before 0.1.0-beta.3 doesn't
  ${if} ${isUpdated}
    SetSilent silent
  ${endIf}
  StrCpy $inMenu 1
  StrCpy $onDesktop 0
  ${if} $perUserInstallationFolder != ""
    !insertmacro setLinkVars
    ${ifNot} ${FileExists} "$newStartMenuLink"
      StrCpy $inMenu 0
    ${endIf}
    ${if} ${FileExists} "$newDesktopLink"
      StrCpy $onDesktop 1
    ${endIf}
  ${endIf}
!macroend

; electron-builder shows this page before it installs, by this name. Its own function leaves it out for an update. That has to
; be for this page alone, or the next one wouldn't install anything
!macro licensePage
  !define SKIP_WHEN_UPDATED ${MUI_PAGE_CUSTOMFUNCTION_PRE}
  !undef MUI_PAGE_CUSTOMFUNCTION_PRE
  Page custom askForShortcuts keepAnswers

  Function askForShortcuts
    Call ${SKIP_WHEN_UPDATED}
    !insertmacro MUI_HEADER_TEXT "Install Glopper" "Choose which shortcuts you want."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateCheckbox} 0 0 100% 12u "Start menu"
    Pop $menuBox
    ${NSD_SetState} $menuBox $inMenu
    ${NSD_CreateCheckbox} 0 18u 100% 12u "Desktop"
    Pop $desktopBox
    ${NSD_SetState} $desktopBox $onDesktop
    nsDialogs::Show
  FunctionEnd

  Function keepAnswers
    ${NSD_GetState} $menuBox $inMenu
    ${NSD_GetState} $desktopBox $onDesktop
  FunctionEnd
!macroend

; One that is there already keeps everything somebody set in it. One that goes stays pinned in the taskbar
!macro putShortcut SHORTCUT WANTED
  ${if} ${WANTED} == 0
    Delete "${SHORTCUT}"
  ${elseIfNot} ${FileExists} "${SHORTCUT}"
    CreateShortCut "${SHORTCUT}" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    !insertmacro sayApp "${SHORTCUT}" "${APP_ID}"
  ${endIf}
  ClearErrors
!macroend

!macro putShortcuts
  ${ifNot} ${isUpdated}
    !insertmacro putShortcut "$newStartMenuLink" $inMenu
    !insertmacro putShortcut "$newDesktopLink" $onDesktop
    StrCpy $launchLink "$appExe" ; not one that is gone now
  ${endIf}
  !insertmacro respell "$newStartMenuLink"
  !insertmacro respell "$newDesktopLink"
!macroend

!macro customInstall
  !insertmacro putShortcuts

  ; electron-builder keeps this installer for the next update, which would then only download what changed. Glopper
  ; downloads all of it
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
    ${if} ${isUpdated}
      !insertmacro sayBroken
    ${else}
      MessageBox MB_OK|MB_ICONSTOP "Glopper was not installed completely. Your projects and settings are safe. Run the installer again to repair the installation." /SD IDOK
    ${endIf}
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
    !insertmacro unpin "$oldStartMenuLink"
    Delete "$oldStartMenuLink"
    !insertmacro unpin "$oldDesktopLink"
    Delete "$oldDesktopLink"
    nsExec::Exec `"$INSTDIR\resources\on-path.exe" remove "$INSTDIR\bin"`
    Pop $0
    !searchparse "${APP_INSTALLER_STORE_FILE}" "" UPDATES "\"
    !if "${UPDATES}" == ""
      !error "Without its name, everything in the folder around it would be deleted."
    !endif
    RMDir /r "$LOCALAPPDATA\${UPDATES}" ; an update that was downloaded
  ${endIf}
!macroend

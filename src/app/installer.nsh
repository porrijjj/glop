; What our installer for Windows does beside what electron-builder's does by itself. That one runs the uninstaller of
; the Glopper it replaces, which then knows ${isUpdated}. NSIS checks the whole file before it does anything, so a
; damaged download changes nothing. What takes longest comes first, while Glopper can still be open: the new one is
; unpacked and checked. Then Glopper is closed, and the new one only has to be moved.

; GLOPPER_SAYS, which is what this Glopper answers to `glopper --version`, and GLOPPER_LIGHT and GLOPPER_DARK, the colors of
; the small window
!include says.nsh
; GLOPPER_NEEDS, the room it needs on a disk while it is installed, and `compareAll`, which compares each of its files in a
; folder
!include whole.nsh
; For what is inside a shortcut
!include Win\COM.nsh
!include Win\Propkey.nsh
; For `takeTurn`
!include WordFunc.nsh

; Each is a program of Glopper that this one holds until the old Glopper is gone, so that nobody can start it: no app,
; agent or terminal
Var heldNode
Var heldApp

; What says that it is the turn of this one, while it is
Var turn
; The folder of Glopper as `command.cs` writes it in names
Var itsName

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
  !insertmacro letGo $heldApp
!macroend

; Commands and an installer take turns, by two signs that `command.cs` has too. While it is the turn of this one, a new command
; waits and starts nothing. Those that run already go on, and `resources\node.exe` can't be held before the last of them has
; ended. Windows takes the turn back from an installer that ends in any way
!macro takeTurn
  ${if} $turn == ""
    ${WordReplace} "$INSTDIR" "\" "/" "+" $itsName
    System::Call '*(&w${NSIS_MAX_STRLEN} "$itsName") p .R0'
    System::Call 'user32::CharLowerW(p R0)'
    System::Call '*$R0(&w${NSIS_MAX_STRLEN} .s)'
    Pop $itsName
    System::Free $R0
    System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\Glopper updates $itsName") p .s'
    Pop $turn
    System::Call 'kernel32::WaitForSingleObject(p $turn, i 1000)' ; a command only has it for a moment
  ${endIf}
!macroend

!macro giveTurn
  ${if} $turn != ""
    System::Call 'kernel32::ReleaseMutex(p $turn)'
    System::Call 'kernel32::CloseHandle(p $turn)'
    StrCpy $turn ""
  ${endIf}
!macroend

; electron-builder puts this where functions can stand, once it has said the names of all programs
!macro customHeader
  !ifndef BUILD_UNINSTALLER
    ; In an update, and called again and again while the new Glopper is unpacked. As soon as the old one is closed, this holds
    ; it, or somebody could open it again although it is about to go, and shows the small window unless the app has. One before
    ; 0.1.0-beta.4 is closed from the start
    Function holdOnceClosed
      ${if} $heldApp != ""
        Return
      ${endIf}
      !insertmacro hold $heldApp "${APP_EXECUTABLE_FILENAME}"
      ${if} $heldApp == ""
        Return
      ${endIf}
      FindWindow $0 "" "Updating Glopper${U+2026}"
      ${if} $0 == 0
        StrCpy $1 "${GLOPPER_DARK}"
        ReadRegDWORD $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Themes\Personalize" "AppsUseLightTheme"
        ${if} $0 != 0
          StrCpy $1 "${GLOPPER_LIGHT}"
        ${endIf}
        System::Call 'kernel32::GetCurrentProcessId() i .r0'
        Exec `"$EXEDIR\updating.exe" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "${APP_ID}" $1 $0`
      ${endIf}
      ClearErrors
    FunctionEnd

    ; The plug-in for 7z hands over how much it has unpacked and how much there is
    Function whileUnpacking
      Pop $0
      Pop $0
      Call holdOnceClosed
    FunctionEnd
  !endif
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

; With these numbers an update ends that has too little room, or waited for a command for too long
!define NO_ROOM 3
!define IN_USE 4
!define STOPPED 2

; Ends an update before anything has changed. The Glopper that started it is still open and says so itself. One before
; 0.1.0-beta.4 has closed first, or is still about to, so it is opened again
!macro stopUpdate WHY NUMBER
  StrCpy $R1 0
  ${doWhile} $R1 < 20
    !insertmacro hold $heldApp "${APP_EXECUTABLE_FILENAME}"
    ${if} $R0 != -1
      !insertmacro letGo $heldApp
      !insertmacro openOld ${WHY}
      ${break}
    ${endIf}
    IntOp $R1 $R1 + 1
    Sleep 250
  ${loop}
  SetErrorLevel ${NUMBER}
  Quit
!macroend

; Refuses a disk without enough room. Once the old Glopper is gone, it would be too late
!macro needRoom FOLDER
  ${GetRoot} "${FOLDER}" $R1
  ClearErrors
  ${DriveSpace} "$R1\" "/D=F /S=M" $R0
  ${ifNot} ${errors}
  ${andIf} $R0 < ${GLOPPER_NEEDS}
    ${if} ${isUpdated}
      !insertmacro stopUpdate room ${NO_ROOM}
    ${else}
      MessageBox MB_OK|MB_ICONSTOP "Glopper requires ${GLOPPER_NEEDS} MB of disk space on drive $R1 to install, but only $R0 MB is available. Nothing was changed. Free up disk space and run the installer again." /SD IDOK
    ${endIf}
    SetErrorLevel ${STOPPED}
    Quit
  ${endIf}
  ClearErrors
!macroend

; Whether a file is there and as large as it was made. $R0 is 1 when one isn't
!macro compare FILE SIZE
  StrCpy $1 ""
  FileOpen $0 "${FILE}" r
  FileSeek $0 0 END $1
  FileClose $0
  ${if} $1 != ${SIZE}
    StrCpy $R0 1
  ${endIf}
!macroend

; Whether all of the new Glopper is in a folder and can start. $R0 is 1 when not. Unpacking goes on when a file can't be
; written, such as on a full disk
!macro check FOLDER
  StrCpy $R0 0
  !insertmacro compareAll "${FOLDER}"
  ClearErrors
  nsExec::ExecToStack /TIMEOUT=60000 `"${FOLDER}\bin\glopper.exe" --version`
  Pop $0
  Pop $1
  ${if} $0 != 0
  ${orIf} $1 != "${GLOPPER_SAYS}$\n"
    StrCpy $R0 1
  ${endIf}
!macroend

; Puts all of the new Glopper into a folder of its own
!macro unpack
  SetCompress off ; it is compressed already
  File "/oname=$PLUGINSDIR\app.7z" "${APP_64}"
  SetCompress "${COMPRESS}"
  SetOutPath "$PLUGINSDIR\new"
  ${if} ${isUpdated}
    GetFunctionAddress $0 whileUnpacking
    Nsis7z::ExtractWithCallback "$PLUGINSDIR\app.7z" $0
  ${else}
    Nsis7z::Extract "$PLUGINSDIR\app.7z"
  ${endIf}
  SetOutPath $INSTDIR
  Delete "$PLUGINSDIR\app.7z"
  !insertmacro check "$PLUGINSDIR\new"
  ${if} $R0 != 0
    ${if} ${isUpdated}
      !insertmacro stopUpdate old ${STOPPED}
    ${endIf}
    MessageBox MB_OK|MB_ICONSTOP "Glopper could not be installed. Nothing was changed. Make sure you have free disk space, or download the installer again and run it." /SD IDOK
    SetErrorLevel ${STOPPED}
    Quit
  ${endIf}
!macroend

!macro putOne NAME
  ClearErrors
  Rename "$PLUGINSDIR\new\${NAME}" "$INSTDIR\${NAME}"
  ${if} ${errors} ; such as on another drive, or over an old one that nobody could remove
    StrCpy $R1 0
    ${doWhile} $R1 < 5
      ClearErrors
      CopyFiles /SILENT "$PLUGINSDIR\new\${NAME}" $INSTDIR
      ${ifNot} ${errors}
        ${break}
      ${endIf}
      IntOp $R1 $R1 + 1
      Sleep 1000
    ${loop}
  ${endIf}
!macroend

; In the place of what electron-builder does, which unpacks only now and then copies. Windows would look for viruses in each
; copy once more. The app comes last, or somebody could open it before the rest is there
!macro putInPlace
  ; With $TEMP on another drive, a command that waits right now is still there, since nobody can delete what runs. It can be
  ; moved, and goes with the next update
  Rename "$INSTDIR\bin\glopper.exe" "$INSTDIR\waited.exe"
  RMDir "$INSTDIR\bin"
  FindFirst $0 $1 "$PLUGINSDIR\new\*.*"
  ${doWhile} $1 != ""
    ${if} $1 != "."
    ${andIf} $1 != ".."
    ${andIf} $1 != "${APP_EXECUTABLE_FILENAME}"
      !insertmacro putOne $1
    ${endIf}
    FindNext $0 $1
  ${loop}
  FindClose $0
  !insertmacro putOne "${APP_EXECUTABLE_FILENAME}"
  ClearErrors
!macroend

; When somebody doesn't want the update any more, which `installing.ts` says
!macro endIfStays
  ${if} ${FileExists} "$EXEDIR\stays"
    SetErrorLevel ${STOPPED}
    Quit
  ${endIf}
!macroend

; Waits until no command runs, while Glopper is still open. It has the turn for 10 seconds at most, and then the others have
; 20, so no command waits for long because another one takes minutes. `waits` says so to `installing.ts`. It ends with the turn
; or, after half an hour, the update. Once Glopper is closed nobody would see that it waits, so then this ends right away.
; All of it counts in quarters of a second
!macro waitForCommands
  StrCpy $R1 0
  ${do}
    !insertmacro endIfStays
    Call holdOnceClosed
    ${if} $heldApp != ""
      ${break}
    ${endIf}
    IntOp $R2 $R1 % 120
    ${if} $R2 < 40
      !insertmacro takeTurn
      System::Call 'kernel32::OpenEventW(i 0x100000, i 0, w "Local\Glopper runs $itsName") p .R0'
      ${if} $R0 P= 0
        ${break}
      ${endIf}
      System::Call 'kernel32::CloseHandle(p R0)'
    ${else}
      !insertmacro giveTurn
      CreateDirectory "$EXEDIR\waits"
    ${endIf}
    ${if} $R1 > 7200
      !insertmacro giveTurn
      !insertmacro stopUpdate use ${IN_USE}
    ${endIf}
    IntOp $R1 $R1 + 1
    Sleep 250
  ${loop}
  RMDir "$EXEDIR\waits"
  ClearErrors
!macroend

; Waits until the Glopper that started this has closed itself, for as long as somebody there thinks about it. It takes
; `ready` away once it has seen that, and leaves `stays` when somebody keeps it open. `installing.ts` does that. Another
; one doesn't, such as when somebody has opened it again meanwhile, and is asked to close like any other. Commands get the
; turn back when that takes long
!macro waitUntilClosed
  CreateDirectory "$EXEDIR\ready"
  StrCpy $R1 0
  StrCpy $R2 0
  ${do}
    !insertmacro hold $heldApp "${APP_EXECUTABLE_FILENAME}"
    ${if} $R0 != -1 ; and it stays held, or somebody could open it before the new one is there
      ${break}
    ${endIf}
    !insertmacro endIfStays
    IntOp $R2 $R2 + 1
    ${if} $R2 == 100
      !insertmacro giveTurn
    ${endIf}
    ${if} ${FileExists} "$EXEDIR\ready"
      IntOp $R1 $R1 + 1
      ${if} $R1 > 50
        ${break}
      ${endIf}
    ${endIf}
    Sleep 100
  ${loop}
  RMDir "$EXEDIR\ready"
  ClearErrors
!macroend

; The Glopper that asks the open one to close, and ends what runs behind it. The old one can't start while it is held, so an
; installer has the new one do it
!ifdef BUILD_UNINSTALLER
  !define ASKS "$INSTDIR"
!else
  !define ASKS "$PLUGINSDIR\new"
!endif

; Before anything changes. Nothing is ended by force, or somebody could lose what they are writing. electron-builder's own way
; does that, and doesn't see a Glopper that runs without a window.
!macro customCheckAppRunning
  ; It is about the installed Glopper, also in a terminal where somebody uses another home folder
  System::Call 'kernel32::SetEnvironmentVariable(t "GLOPPER_HOME", p 0)'
  !ifndef BUILD_UNINSTALLER
    !insertmacro needRoom $TEMP
    !insertmacro needRoom $INSTDIR
    ${if} ${isUpdated}
      SetOverwrite try ; the app has one there that runs, if it is still open
      File "/oname=$EXEDIR\updating.exe" "${BUILD_RESOURCES_DIR}\updating.exe"
      SetOverwrite on
      Call holdOnceClosed
    ${endIf}
    !insertmacro unpack
    ${if} ${isUpdated}
      !insertmacro waitForCommands
      !insertmacro waitUntilClosed
    ${endIf}
  !endif
  ${if} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${do}
      !ifdef BUILD_UNINSTALLER
        ${ifNot} ${isUpdated} ; where the installer has it
          !insertmacro takeTurn
        ${endIf}
      !else
        !insertmacro takeTurn
      !endif
      StrCpy $R1 0
      ${doWhile} $R1 < 40
        ; Again every two seconds, since somebody can open it until it is held
        IntOp $R0 $R1 % 8
        ${if} $R0 == 0
          nsExec::Exec /TIMEOUT=30000 `"${ASKS}\${APP_EXECUTABLE_FILENAME}" --quit`
          Pop $R0
          ${if} $R0 == 3 ; somebody keeps it open, such as for a comment that can't be saved
            StrCpy $R1 40
            ${break}
          ${endIf}
        ${endIf}
        ; The app comes first, or somebody could open one that can't start what runs behind it
        !ifndef BUILD_UNINSTALLER
          ${if} ${isUpdated}
            Call holdOnceClosed ; the small window has gone when somebody opened Glopper meanwhile
          ${endIf}
        !endif
        !insertmacro hold $heldApp "${APP_EXECUTABLE_FILENAME}"
        ${if} $R0 != -1
          !insertmacro hold $heldNode "resources\node.exe"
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
      !insertmacro giveTurn
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY again
      !ifndef BUILD_UNINSTALLER ; which is always told that it is an update
        ${if} ${isUpdated}
          !insertmacro openOld use
        ${endIf}
      !endif
      SetErrorLevel ${STOPPED}
      Quit
      again:
    ${loop}
    !ifdef BUILD_UNINSTALLER
      ; Nothing can start any more, and a command that waits for its turn would keep its own program from being deleted
      !insertmacro giveTurn
    !endif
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
    !insertmacro giveTurn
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
    SetErrorLevel ${STOPPED}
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
  !insertmacro giveTurn
  !insertmacro putShortcuts

  ; electron-builder keeps this installer for the next update, which would then only download what changed. Glopper
  ; downloads all of it
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  ${StdUtils.GetParentPath} $0 "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  RMDir "$0" ; only when nothing else is in it

  !insertmacro check $INSTDIR
  ${if} $R0 != 0
    ${if} ${isUpdated}
      !insertmacro sayBroken
    ${else}
      MessageBox MB_OK|MB_ICONSTOP "Glopper was not installed completely. Your projects and settings are safe. Run the installer again to repair the installation." /SD IDOK
    ${endIf}
    SetErrorLevel ${STOPPED}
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

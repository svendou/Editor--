!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\*\shell\NotePad" "" "Edit with NotePad"
  WriteRegStr SHCTX "Software\Classes\*\shell\NotePad" "Icon" "$INSTDIR\notepad.exe,0"
  WriteRegStr SHCTX "Software\Classes\*\shell\NotePad\command" "" '"$INSTDIR\notepad.exe" "%1"'
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey SHCTX "Software\Classes\*\shell\NotePad"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

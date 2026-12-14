!macro NSIS_HOOK_POSTINSTALL
  DeleteRegKey SHCTX "Software\Classes\*\shell\NotePad"
  DeleteRegKey SHCTX "Software\Classes\*\shell\Editor++"
  WriteRegStr SHCTX "Software\Classes\*\shell\Editor--" "" "Edit with Editor--"
  WriteRegStr SHCTX "Software\Classes\*\shell\Editor--" "Icon" "$INSTDIR\editormm.exe,0"
  WriteRegStr SHCTX "Software\Classes\*\shell\Editor--\command" "" '"$INSTDIR\editormm.exe" "%1"'
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey SHCTX "Software\Classes\*\shell\Editor--"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

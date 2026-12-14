!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCR "*\shell\NotePad" "" "使用 NotePad 编辑"
  WriteRegStr HKCR "*\shell\NotePad" "Icon" "$INSTDIR\notepad.exe,0"
  WriteRegStr HKCR "*\shell\NotePad\command" "" '"$INSTDIR\notepad.exe" "%1"'
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCR "*\shell\NotePad"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

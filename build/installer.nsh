; OpenFCAD Electrical Custom NSIS Installer & Uninstaller Hooks
; Saves selected installer language LCID ($LANGUAGE) and registers .ofcade.json cleanly without conflicting with standard OpenFCAD.

!macro customInstall
  FileOpen $0 "$INSTDIR\installer-lang.json" w
  FileWrite $0 '{"lcid": $LANGUAGE}'
  FileClose $0

  WriteRegStr HKCU "Software\Classes\.ofcade.json" "" "OpenFCAD.Electrical.Document"
  WriteRegStr HKCU "Software\Classes\OpenFCAD.Electrical.Document" "" "OpenFCAD Electrical Schematic Project"
  WriteRegStr HKCU "Software\Classes\OpenFCAD.Electrical.Document\DefaultIcon" "" "$INSTDIR\OpenFCAD Electrical.exe,0"
  WriteRegStr HKCU "Software\Classes\OpenFCAD.Electrical.Document\shell\open\command" "" '"$INSTDIR\OpenFCAD Electrical.exe" "%1"'
!macroend

!macro customUnInstall
  Delete "$INSTDIR\installer-lang.json"
  DeleteRegKey HKCU "Software\Classes\OpenFCAD.Electrical.Document"
!macroend

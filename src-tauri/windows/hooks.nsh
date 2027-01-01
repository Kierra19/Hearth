!macro NSIS_HOOK_POSTUNINSTALL
  ; Never wipe saved Hearth decks, scores, or settings during an in-place upgrade or silent update.
  ${If} $UpdateMode <> 1
    ${IfNot} ${Silent}
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 \
        "Also remove all saved Hearth decks, scores, and settings from this PC?" \
        IDNO skip_hearth_data_wipe
        RMDir /r "$LOCALAPPDATA\app.hearth.offline"
      skip_hearth_data_wipe:
    ${EndIf}
  ${EndIf}
!macroend

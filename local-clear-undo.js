/** Quiet secondary action, with destructive hover only while it clears. */
export function updateLocalClearButton(button,{baseClass,clearLabel,clearTitle,undoTitle,canClear,canUndo}){
  button.className=baseClass+" hr-local-clear-action"+(canUndo?"":" hr-destructive-action");
  button.textContent=canUndo?"Undo":clearLabel;
  button.title=canUndo?undoTitle:clearTitle;
  button.disabled=!canUndo&&!canClear;
}

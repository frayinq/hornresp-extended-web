const {createMenuSurface,bindMenuDismissal}=await import(new URL("./menu-surface.js"+new URL(import.meta.url).search,import.meta.url));
/** One menu, two actions. Appearance changes use the same per-mode theme path
 * as Settings, never replace the user's theme profile or color overrides. */
export function bindQuickSettings(trigger,{getTheme,openSettings,setTheme}){
  const doc=trigger.ownerDocument;
  const menu=createMenuSurface(doc,{label:'Quick settings'});
  const popup=menu.element;
  popup.id='quick-settings-menu';
  trigger.setAttribute('aria-haspopup','menu');
  trigger.setAttribute('aria-controls',popup.id);
  trigger.setAttribute('aria-expanded','false');
  let open=false;
  const targetTheme=()=>getTheme()==='dark'?'light':'dark';
  function close(restore=false){
    if(!open)return;
    open=false;menu.close();trigger.setAttribute('aria-expanded','false');
    if(restore)trigger.focus({preventScroll:true});
  }
  function action(fn){close(true);fn();}
  menu.appendItem({label:'Settings…',onSelect:()=>action(openSettings)});
  const theme=menu.appendItem({label:'',onSelect:()=>action(()=>setTheme(targetTheme()))});
  function show(focusItem='first'){
    if(open)return;
    theme.name.textContent=targetTheme()==='light'?'Switch to light theme':'Switch to dark theme';
    open=true;trigger.setAttribute('aria-expanded','true');
    menu.openAt({anchor:trigger},{focusItem});
  }
  trigger.addEventListener('click',()=>open?close(true):show());
  trigger.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();show(event.key==='ArrowUp'?'last':'first');}
    else if(event.key==='Escape'&&open){event.preventDefault();close(true);}
  });
  popup.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
    else if(event.key==='Tab')close(true);
    else menu.navigation(event);
  });
  const unbind=bindMenuDismissal(doc,{isOpen:()=>open,contains:node=>popup.contains(node)||trigger.contains(node),close:()=>close()});
  doc.body.append(popup);
  return {close,show,destroy(){close();unbind();popup.remove();}};
}

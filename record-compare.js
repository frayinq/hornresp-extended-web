/** Record-compare selection view. The controller runs the comparisons. */
let viewCount=0;
const light=["#00729b","#aa4b19","#6b4f9a","#237449","#9a3659","#826200","#315db1","#a32930"];
const el=(tag,cls,text)=>{
  const n=document.createElement(tag);
  if(cls) n.className=cls;
  if(text!==undefined) n.textContent=text;
  return n;
};

export function createRecordCompare({host,onSelection}) {
  const uid="hr-record-compare-"+(++viewCount);
  const panel=el("section","hr-record-compare");
  const heading=el("h3","hr-record-compare-heading","Compare records");
  heading.id=uid+"-heading";
  panel.setAttribute("aria-labelledby",heading.id);
  const subtitle=el("p","hr-record-compare-note","Select two or more open records. Use each graph’s curve controls to show or hide individual traces.");
  const group=el("div","hr-record-compare-list");
  group.setAttribute("role","group");
  group.setAttribute("aria-label","Records to compare");
  const help=el("p","hr-record-compare-note");
  const progress=el("p","hr-record-compare-status");
  progress.setAttribute("role","status");
  const failure=el("p","hr-record-compare-error");
  failure.setAttribute("role","alert");
  panel.append(heading,subtitle,group,help,progress,failure);
  host.replaceChildren(panel);
  const rows=new Map();
  let picked=[];
  let serial=0;

  function makeRow(id) {
    const row=el("label","hr-record-compare-row");
    const toggle=el("input","hr-record-compare-checkbox");
    toggle.type="checkbox";
    toggle.id=uid+"-record-"+(++serial);
    const swatch=el("span","hr-record-compare-swatch");
    swatch.setAttribute("aria-hidden","true");
    const title=el("span","hr-record-compare-record-name");
    row.append(toggle,swatch,title);
    toggle.addEventListener("change",()=>{
      const next=toggle.checked ? [...picked.filter(x=>x!==id),id] : picked.filter(x=>x!==id);
      picked=next;
      onSelection([...next]);
    });
    return {row,toggle,swatch,title};
  }
  function render({records=[],selectedIds=[],status="",error=""}={}) {
    const available=new Set(records.map(r=>r.id));
    picked=[...new Set(selectedIds.filter(id=>typeof id==="string" && available.has(id)))];
    const focused=document.activeElement;
    const hadFocus=group.contains(focused);
    for(const [id,entry] of rows) if(!available.has(id)) {
      entry.row.remove();
      rows.delete(id);
    }
    let position=group.firstElementChild;
    for(const record of records) {
      let entry=rows.get(record.id);
      if(!entry) {
        entry=makeRow(record.id);
        rows.set(record.id,entry);
      }
      if(entry.row!==position) group.insertBefore(entry.row,position);
      position=entry.row.nextElementSibling;
      const i=picked.indexOf(record.id);
      const checked=i>=0;
      const slot=Number.isInteger(record.colorIndex) && record.colorIndex>=0 ? record.colorIndex : Math.max(0,i);
      const color=slot%light.length;
      entry.toggle.checked=checked;
      entry.title.textContent=record.name?.trim() || "Untitled record";
      entry.swatch.style.setProperty("--hr-compare-swatch", "var(--hr-theme-trace-"+(color+1)+",var(--desk-trace-"+(color+1)+","+light[color]+"))");
      entry.swatch.hidden=!checked;
    }
    if(hadFocus && document.activeElement!==focused) {
      const retained=[...rows.values()].find(entry=>entry.toggle===focused)?.toggle;
      const next=retained || rows.get(picked[0])?.toggle || rows.values().next().value?.toggle;
      next?.focus({preventScroll:true});
    }
    group.hidden=records.length===0;
    const hint=records.length<2 ? "Open at least two records to compare them." :
      picked.length<2 ? "Select at least two records to draw an overlay." : "";
    help.textContent=hint;
    help.hidden=!hint;
    const pending=typeof status==="string" ? status : "";
    const issue=typeof error==="string" ? error : "";
    progress.textContent=pending;
    progress.hidden=!pending;
    failure.textContent=issue;
    failure.hidden=!issue;
  }
  render();
  return {render};
}

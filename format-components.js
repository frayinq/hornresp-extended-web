/** Shared Workshop formatting components. They own markup and visual roles,
 * not domain values or solver behavior. No global listener or dependency. */
export function joinedValueField(doc,input,unit,{className=""}={}){
 const entry=doc.createElement("span");entry.className=["hr-unit-entry","hr-format-unit",className].filter(Boolean).join(" ");
 entry.append(input);if(unit)entry.append(unit);return entry;
}
export function experimentalWarning(doc,{label="About this experimental model",text,className=""}={}){
 const details=doc.createElement("details");details.className=["hr-plot-menu","hr-format-experimental-warning",className].filter(Boolean).join(" ");
 const summary=doc.createElement("summary");summary.className="hr-plot-menu-trigger";summary.setAttribute("aria-label",label);summary.title=label;
 const icon=doc.createElement("span");icon.setAttribute("aria-hidden","true");icon.textContent="!";summary.append(icon);
 const body=doc.createElement("div");body.className="hr-plot-menu-body";body.setAttribute("role","note");body.textContent=text;
 details.append(summary,body);return details;
}
export function primaryCommand(button){button.dataset.formatAction="primary";return button;}

export function reorderHandle(doc,{label="Reorder item",index,className=""}={}){
 const button=doc.createElement("button");
 button.type="button";button.className=["hr-format-reorder-handle",className].filter(Boolean).join(" ");
 button.title="Drag to reorder; Up / Down arrows when focused";button.setAttribute("aria-label",label);
 const grip=doc.createElement("span");grip.className="hr-format-reorder-grip";grip.setAttribute("aria-hidden","true");button.append(grip);
 if(index!=null){const number=doc.createElement("span");number.className="hr-format-reorder-index hr-filter-order-number";number.textContent=String(index);button.append(number);}
 return button;
}

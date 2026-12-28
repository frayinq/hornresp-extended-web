/* Run the actual Python copy locally, off the main thread. */
const version = new URL(location.href).searchParams.get("v") || "";
const asset = (path) => {
  const url = new URL(path, location.href);
  url.searchParams.set("v", version);
  return url;
};
let backend,bundle,bundleHash,exchange,portLoss;
function loadBundle(){
  if(!bundle){
    bundle=fetch(asset("solver.zip"),{cache:"force-cache",credentials:"same-origin"}).then(async response=>{
      if(!response.ok)throw new Error("Could not load the Python solver bundle.");
      return new Uint8Array(await response.arrayBuffer());
    });
    // Runtime startup and archive download run in parallel. Observe a
    // rejection even if the other operation fails before awaiting the zip.
    bundle.catch(()=>{});
  }
  return bundle;
}
async function matchesSnapshot(expected){
  if(typeof expected!=="string"||!/^[0-9a-f]{64}$/.test(expected)||!globalThis.crypto?.subtle)return false;
  if(!bundleHash)bundleHash=loadBundle().then(async bytes=>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join(""));
  try{return (await bundleHash)===expected;}catch{return false;}
}
async function start() {
  const bytes=loadBundle();
  const local = new URL("vendor/", location.href).href;
  const hosted = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
  const haveLocal = await fetch(asset("vendor/pyodide.asm.wasm"), { method: "HEAD", cache: "force-cache" })
    .then(response => response.ok && !response.headers.get("content-type")?.includes("text/html"))
    .catch(() => false);
  const indexURL = haveLocal ? local : hosted;
  importScripts(haveLocal ? asset("vendor/pyodide.js").href : new URL("pyodide.js", indexURL).href);
  const python = await loadPyodide({ indexURL });
  python.unpackArchive(await bytes, "zip", { extractDir: "/hornresp" });
  python.runPython("import sys\nsys.path.insert(0, '/hornresp')");
  return { python,bridge:python.pyimport("hr_gui_bridge") };
}
function ensureBackend(){
  if(!backend){
    backend=start();
    // A warmup does not have a caller to reject; actual requests receive
    // the original failure instead of an unhandled rejection.
    backend.catch(()=>{});
  }
  return backend;
}
self.onmessage = async ({ data }) => {
  const { kind, id, payload } = data;
  if(kind==="warmup"){ensureBackend();return;}
  try {
    const ready=ensureBackend();
    // The generated catalog is safe to display before Python is ready only
    // if it was generated from these exact downloaded solver bytes.
    if(kind==="catalog"&&await matchesSnapshot(payload?.bundleSha256)){
      self.postMessage({id,result:{snapshotVerified:true}});return;
    }
    const { python, bridge } = await ready;
    const text = kind === "catalog" ? bridge.catalog_json() :
      kind === "exchange" ? (exchange??=python.pyimport("desktop_exchange")).exchange_json(JSON.stringify(payload)) :
      kind === "port-loss-estimate" ? (portLoss??=python.pyimport("hr_port_loss_estimate")).estimate_port_loss_json(JSON.stringify(payload)) :
      kind === "solve" && Object.values(payload?.portLossEstimate??{}).some(x=>x?.enabled===true) ? (portLoss??=python.pyimport("hr_port_loss_estimate")).solve_with_port_loss_json(JSON.stringify(payload)) :
      bridge.solve_json(JSON.stringify(payload));
    self.postMessage({ id, result: JSON.parse(text) });
  } catch (error) {
    const details = String(error?.message || error).trim();
    self.postMessage({ id, error: details.split("\n").filter(Boolean).at(-1) || "Calculation did not finish." });
  }
};

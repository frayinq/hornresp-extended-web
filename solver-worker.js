/* Run the actual Python copy locally, off the main thread. */
const version = new URL(location.href).searchParams.get("v") || "";
const asset = (path) => {
  const url = new URL(path, location.href);
  url.searchParams.set("v", version);
  return url;
};
let backend;
async function start() {
  const local = new URL("vendor/", location.href).href;
  const hosted = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
  const haveLocal = await fetch(asset("vendor/pyodide.asm.wasm"), { method: "HEAD", cache: "force-cache" })
    .then(response => response.ok && !response.headers.get("content-type")?.includes("text/html"))
    .catch(() => false);
  const indexURL = haveLocal ? local : hosted;
  importScripts(haveLocal ? asset("vendor/pyodide.js").href : new URL("pyodide.js", indexURL).href);
  const python = await loadPyodide({ indexURL });
  const response = await fetch(asset("solver.zip"), { cache: "force-cache", credentials: "same-origin" });
  if (!response.ok) throw new Error("Could not load the Python solver bundle.");
  python.unpackArchive(new Uint8Array(await response.arrayBuffer()), "zip", { extractDir: "/hornresp" });
  python.runPython("import sys\nsys.path.insert(0, '/hornresp')");
  return { bridge: python.pyimport("hr_gui_bridge"), exchange: python.pyimport("desktop_exchange") };
}
self.onmessage = async ({ data }) => {
  const { kind, id, payload } = data;
  try {
    backend ||= start();
    const { bridge, exchange } = await backend;
    const text = kind === "catalog" ? bridge.catalog_json() :
      kind === "exchange" ? exchange.exchange_json(JSON.stringify(payload)) :
      bridge.solve_json(JSON.stringify(payload));
    self.postMessage({ id, result: JSON.parse(text) });
  } catch (error) {
    const details = String(error?.message || error).trim();
    self.postMessage({ id, error: details.split("\n").filter(Boolean).at(-1) || "Calculation did not finish." });
  }
};

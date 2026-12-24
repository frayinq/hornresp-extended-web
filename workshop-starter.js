const moduleUrl = path => new URL(path + new URL(import.meta.url).search,import.meta.url);
const [{BUNDLED_DRIVERS},{applyDriverToRecord}]=await Promise.all([
  import(moduleUrl("./bundled-drivers.js")),
  import(moduleUrl("./desktop-file-actions.js"))
]);

export const WORKSHOP_STARTER_DRIVER = "Dayton UMII-8 D2 (Series) - [SLE]";

// Startup only. Never use this for restored/imported records or every new topology.
export function createWorkshopStarter(catalog,newEditorRecord,units) {
  const template=catalog.templates.find(t=>t.id==="bp6s");
  const preset=BUNDLED_DRIVERS.find(t=>t.name===WORKSHOP_STARTER_DRIVER);
  if(!template || !preset) throw new Error("The default series bandpass or driver preset is unavailable.");
  const starter=applyDriverToRecord(newEditorRecord(template,units),preset.driver);
  return {...starter,nominalLoadOhms:4};
}

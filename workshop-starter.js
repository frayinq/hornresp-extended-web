const moduleUrl = path => new URL(path + new URL(import.meta.url).search,import.meta.url);
const [{BUNDLED_DRIVERS},{applyDriverToRecord}]=await Promise.all([
  import(moduleUrl("./bundled-drivers.js")),
  import(moduleUrl("./desktop-file-actions.js"))
]);

export const WORKSHOP_STARTER_DRIVER = "Sundown Xv3 15 D2 (Series)";
export const WORKSHOP_STARTER_NAMES = ["Example 6th-order series bandpass","Example tapped horn"];

// Measured catalog driver, with intentionally usable sample geometry. The
// examples use fixed physical dimensions in native units, independent of
// display preferences. They are not construction plans or optimized designs.
export function createWorkshopStarter(catalog,newEditorRecord,units) {
  const template=catalog.templates.find(t=>t.id==="bp6s");
  const preset=BUNDLED_DRIVERS.find(t=>t.name===WORKSHOP_STARTER_DRIVER);
  if(!template || !preset) throw new Error("The default series bandpass or driver preset is unavailable.");
  const starter=applyDriverToRecord(newEditorRecord(template,units),preset.driver);
  Object.assign(starter.values,{Vc1:125,Lc1:45,Ap1:250,Lp1:38.4,Vc2:80,Lc2:35,Ap2:300,Lp2:44.7});
  return {...starter,nominalLoadOhms:4};
}
export function createWorkshopRecords(catalog,newEditorRecord,units) {
  const bandpass=createWorkshopStarter(catalog,newEditorRecord,units);
  const template=catalog.templates.find(t=>t.id==="th");
  const preset=BUNDLED_DRIVERS.find(t=>t.name===WORKSHOP_STARTER_DRIVER);
  if(!template || !preset) throw new Error("The default tapped horn or driver preset is unavailable.");
  const horn=applyDriverToRecord(newEditorRecord(template,units),preset.driver);
  Object.assign(horn.values,{Vtc:0,Atc:0,rear_kind:"none",Vrc:0,Lrc:0,Ap1:0,Lp:0,Ap:0,Lpt:0});
  horn.sections.main=[
    {profile:"Con",a:350,b:500,l:25},
    {profile:"Con",a:500,b:650,l:140},
    {profile:"Con",a:650,b:900,l:140},
    {profile:"Con",a:900,b:1200,l:25}
  ];
  horn.taps=[2,4];
  horn.nominalLoadOhms=4;
  return [bandpass,horn];
}

// Only migrate the automatically opened, unlinked and unedited old example.
// Compare the full canonical record, not just its enclosure dimensions.
const ordered=value=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])])):value;
export function isUntouchedSeriesStarter(meta,record,oldStarter){
 return meta?.id==='record-1'&&meta.name===WORKSHOP_STARTER_NAMES[0]&&meta.defaultName===WORKSHOP_STARTER_NAMES[0]&&!meta.comments&&!meta.dirty&&!meta.libraryLink&&!meta.roomGain&&JSON.stringify(ordered(record))===JSON.stringify(ordered(oldStarter));
}

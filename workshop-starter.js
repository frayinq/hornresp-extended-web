const moduleUrl = path => new URL(path + new URL(import.meta.url).search,import.meta.url);
const {applyDriverToRecord}=await import(moduleUrl("./desktop-file-actions.js"));
export const WORKSHOP_STARTER_DRIVER = "Default Driver";
export const WORKSHOP_STARTER_PRESET = {
  "format": "hornresp-driver",
  "version": 1,
  "values": {
    "Sd": 350,
    "Bl": 12,
    "Cms": 0.00052,
    "Rms": 2.2,
    "Mmd": 48,
    "Le": 1,
    "Re": 6
  },
  "hornrespDriver": {
    "name": "Default Driver",
    "extra": {
      "Pmax": 150,
      "Xmax": 8,
      "rePrime": 0,
      "Leb": 0,
      "semiLe": 0,
      "Ke": 0,
      "Rss": 0,
      "dampingRms": 0,
      "Ams": 0,
      "LossyLe": 0,
      "SemiInductance": 0,
      "Damping": 0
    }
  }
};
export const WORKSHOP_STARTER_NAMES = ["Example bass reflex"];

// A synthetic ten-inch-class reference driver in a practical starter box.
// Native units are independent of display preferences. Not a construction plan.
export function createWorkshopStarter(catalog,newEditorRecord,units) {
  const template=catalog.templates.find(t=>t.id==="bass-reflex");
  if(!template) throw new Error("The default bass reflex or driver preset is unavailable.");
  const starter=applyDriverToRecord(newEditorRecord(template,units),WORKSHOP_STARTER_PRESET);
  Object.assign(starter.values,{Vrc:60,Lrc:42,Ap:80,Lpt:26});
  return {...starter,nominalLoadOhms:8};
}
export function createWorkshopRecords(catalog,newEditorRecord,units) {
  return [createWorkshopStarter(catalog,newEditorRecord,units)];
}

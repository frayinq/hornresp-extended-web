import assert from "node:assert/strict";
import {test} from "node:test";
import {driverXmax,setDriverXmax,driverXmech,setDriverXmech,cleanHornrespDriverData,parseHornrespDriver,hornrespDriverDownload} from "../hornresp-driver-file.js";
import {driverClipboardRecord,applyDriverToRecord} from "../desktop-file-actions.js";
import {BUNDLED_DRIVERS} from "../bundled-drivers.js";
test("one-way Xmax is optional driver data and uses native driver file metadata",()=>{
  const d={id:"th",values:{...BUNDLED_DRIVERS.find(d=>d.name==="BC 8FMB51_16O").driver.values},sections:{}};
  assert.equal(driverXmax(d),undefined);
  setDriverXmax(d,12.5);
  assert.equal(driverXmax(d),12.5);
  const text=hornrespDriverDownload(d,"Example driver").text;
  assert.match(text,/Xmax = 12.5/);
  assert.equal(driverXmax(parseHornrespDriver(text)),12.5);
  const clipboard=driverClipboardRecord(d);
  assert.equal(driverXmax(applyDriverToRecord(d,clipboard)),12.5);
  assert.equal(driverXmax(applyDriverToRecord(d,BUNDLED_DRIVERS.find(d=>d.name==="BC 8FMB51_16O").driver)),5.5);
  setDriverXmax(d,null);assert.equal(driverXmax(d),undefined);
  assert.throws(()=>setDriverXmax(d,0));
});

test("Xmech is independent Extended metadata, preserved in projects and driver presets but omitted from native TXT",()=>{
  const d={id:"th",values:{...BUNDLED_DRIVERS.find(d=>d.name==="BC 8FMB51_16O").driver.values},sections:{}};
  setDriverXmax(d,12.5);setDriverXmech(d,30);
  assert.equal(driverXmech(d),30);assert.equal(driverXmax(d),12.5);
  const copy=JSON.parse(JSON.stringify(d));
  copy.hornrespDriver=cleanHornrespDriverData(copy.hornrespDriver);
  assert.equal(driverXmech(copy),30);
  assert.equal(driverXmech(applyDriverToRecord(d,driverClipboardRecord(d))),30);
  const text=hornrespDriverDownload(d,"Example driver").text;
  assert.doesNotMatch(text,/Xmech/i);
  assert.equal(driverXmax(parseHornrespDriver(text)),12.5);
  assert.equal(driverXmech(parseHornrespDriver(text)),undefined);
  assert.throws(()=>setDriverXmech(d,0));setDriverXmech(d,null);
  assert.equal(driverXmech(d),undefined);assert.equal(driverXmax(d),12.5);
});

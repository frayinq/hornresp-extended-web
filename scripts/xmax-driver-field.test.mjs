import assert from "node:assert/strict";
import {test} from "node:test";
import {driverXmax,setDriverXmax,parseHornrespDriver,hornrespDriverDownload} from "../hornresp-driver-file.js";
import {driverClipboardRecord,applyDriverToRecord} from "../desktop-file-actions.js";
import {BUNDLED_DRIVERS} from "../bundled-drivers.js";
test("one-way Xmax is optional driver data and uses native driver file metadata",()=>{
  const d={id:"th",values:{...BUNDLED_DRIVERS[0].driver.values},sections:{}};
  assert.equal(driverXmax(d),undefined);
  setDriverXmax(d,12.5);
  assert.equal(driverXmax(d),12.5);
  const text=hornrespDriverDownload(d,"Example driver").text;
  assert.match(text,/Xmax = 12.5/);
  assert.equal(driverXmax(parseHornrespDriver(text)),12.5);
  const clipboard=driverClipboardRecord(d);
  assert.equal(driverXmax(applyDriverToRecord(d,clipboard)),12.5);
  assert.equal(driverXmax(applyDriverToRecord(d,BUNDLED_DRIVERS[0].driver)),5);
  setDriverXmax(d,null);assert.equal(driverXmax(d),undefined);
  assert.throws(()=>setDriverXmax(d,0));
});

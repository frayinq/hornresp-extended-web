import fs from 'node:fs';
import path from 'node:path';
import { parseHornrespDriver } from '../hornresp-driver-file.js';
const roots=process.argv.slice(2);
if(!roots.length) throw new Error('Usage: node scripts/build-driver-catalog.mjs <driver-text-folder> [additional-folder]');
const decoder=new TextDecoder('windows-1252');
const byName=new Map();
for(const root of roots) {
 for(const filename of fs.readdirSync(root).filter(f=>f.toLowerCase().endsWith('.txt')).sort()){
  const bytes=fs.readFileSync(path.join(root,filename));
  const text=bytes.slice(0,3).equals(Buffer.from([0xef,0xbb,0xbf]))?bytes.toString('utf8'):decoder.decode(bytes);
  const driver=parseHornrespDriver(text);
  const original=driver.hornrespDriver.name;
  const name=original==='MASSIVE RETARD DRIVER'?'Massive custom driver (1075 cm² Sd)':original;
  if(!name) throw new Error(filename+': missing display name');
  driver.hornrespDriver.name=name;
  byName.set(name.toLocaleLowerCase('en-US'),{name,driver});
 }
}
const rows=[...byName.values()].sort((a,b)=>a.name.localeCompare(b.name,'en-US',{numeric:true}));
fs.writeFileSync(new URL('../bundled-drivers.js',import.meta.url),
 '// Generated driver catalog. Contains driver parameters only.\nexport const BUNDLED_DRIVERS = '+JSON.stringify(rows,null,2)+';\n');
console.log(rows.length+' driver presets');

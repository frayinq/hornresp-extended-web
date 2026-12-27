import {test} from "node:test";
import assert from "node:assert/strict";
import {createLocalRecordCopy,updateLinkedLocalRecord,recordLibraryLink,setRecordFavourite,RECORD_LIBRARY_KEY} from "../record-library.js";
import {recordLibraryMatches} from "../record-library-detail.js";
import {sortedEntries} from "../desktop-file-actions.js";
import {readRoomProfiles,saveRoomProfile,setRoomFavourite,visibleRoomProfiles,removeRoomProfile,snapshotRoomProfile} from "../room-library.js";
import {favouritesFirst,driverFavouriteKey,driverRowFavourite,readDriverFavourites,setDriverRowFavourite,removeDriverFavourites} from "../library-favourites.js";
import {sortIndividualDrivers,sortGroupedDrivers} from "../driver-library-sort.js";
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const model={id:"bp6s",values:{Vc1:12},sections:{}};
const makeProfile=(name)=>({name,freq:[20,40],gainDb:[0,1]});
test("Record stars preserve ID, revision, metadata, linked saves and stable sorting after search",()=>{
 const s=memory(),a=createLocalRecordCopy(s,{name:"Alpha",state:model},{makeId:()=>"a",now:()=>10}),
 b=createLocalRecordCopy(s,{name:"Beta",state:model},{makeId:()=>"b",now:()=>20}),
 z=createLocalRecordCopy(s,{name:"Zeta",state:model},{makeId:()=>"z",now:()=>30});
 const original=recordLibraryLink(z),f=setRecordFavourite(s,original,true);
 assert.deepEqual(recordLibraryLink(f),original);
 assert.deepEqual(f.state,z.state);
 let entries=JSON.parse(s.getItem(RECORD_LIBRARY_KEY));
 assert.deepEqual(favouritesFirst(sortedEntries(entries,{mode:"name"})).map(e=>e.id),["z","a","b"]);
 assert.deepEqual(favouritesFirst(sortedEntries(entries.filter(e=>recordLibraryMatches(e,"Beta")),{mode:"name"})).map(e=>e.id),["b"]);
 const updated=updateLinkedLocalRecord(s,original,{name:"Renamed",state:{...model,values:{Vc1:30}}},{now:()=>40});
 assert.equal(updated.favourite,true);assert.equal(updated.id,"z");
 assert.throws(()=>setRecordFavourite(s,original,false),/changed elsewhere/);
 assert.equal(setRecordFavourite(s,recordLibraryLink(updated),false).favourite,undefined);
 assert.equal(JSON.parse(s.getItem(RECORD_LIBRARY_KEY)).find(e=>e.id===a.id).favourite,undefined);
 assert.equal(b.favourite,undefined);
});
test("Legacy record favourite survives explicit ID migration without changing version",()=>{
 const s=memory(),entry={name:"Legacy",topology:model.id,state:model,updated:20};s.setItem(RECORD_LIBRARY_KEY,JSON.stringify([entry]));
 const fav=setRecordFavourite(s,recordLibraryLink(entry),true);
 assert.equal(fav.id,undefined);assert.equal(fav.updated,20);
 const next=updateLinkedLocalRecord(s,recordLibraryLink(entry),{name:"New",state:model},{makeId:()=>"id",now:()=>30});
 assert.equal(next.id,"id");assert.equal(next.favourite,true);
});
test("Room favourites persist after edit, filter first and do not enter snapshots or new copies",()=>{
 const s=memory(),a=saveRoomProfile(makeProfile("Alpha"),s,{category:"room"}),z=saveRoomProfile(makeProfile("Zeta"),s,{category:"vehicle"});
 const star=setRoomFavourite(s,z.id,true);
 assert.equal(star.updatedAt,z.updatedAt);
 assert.equal(visibleRoomProfiles(readRoomProfiles(s),"",{})[0].id,z.id);
 assert.equal(visibleRoomProfiles(readRoomProfiles(s),"",{filters:{environment:"room"}})[0].id,a.id);
 assert.deepEqual(visibleRoomProfiles(readRoomProfiles(s),"Alpha",{}).map(e=>e.id),[a.id]);
 assert.equal(snapshotRoomProfile(star).favourite,undefined);
 const renamed=saveRoomProfile(star,s,{id:z.id,name:"Renamed",category:"vehicle"});
 assert.equal(renamed.favourite,true);
 assert.equal(saveRoomProfile(star,s,{name:"Copy"}).favourite,undefined);
 assert.ok(removeRoomProfile(z.id,s));assert.ok(!readRoomProfiles(s).some(e=>e.id===z.id));
});
test("Driver favourites distinguish local and bundled copies, keep grouped filtered members and stable order",()=>{
 const s=memory(),a={name:"Alpha",builtIn:true},z={name:"Zeta",builtIn:true},
 localz={name:"Zeta",builtIn:false,updated:20},newz={...localz,updated:21};
 setDriverRowFavourite(s,localz,true);let favourites=readDriverFavourites(s);
 assert.notEqual(driverFavouriteKey(z),driverFavouriteKey(localz));assert.ok(!driverRowFavourite(z,favourites));
 assert.ok(!driverRowFavourite(newz,favourites));
 assert.ok(driverRowFavourite({...localz,driver:{hornrespDriver:{libraryMetadata:{brand:"Renamed"}}}},favourites));
 const rows=sortIndividualDrivers([z,a,localz],{mode:"name"},()=>0);
 assert.deepEqual(favouritesFirst(rows,e=>driverRowFavourite(e,favourites)),[localz,a,z]);
 const groups=[{name:"Alpha",key:"a",variants:[a]},{name:"Zeta",key:"z",variants:[z,localz]}];
 assert.deepEqual(favouritesFirst(groups,g=>driverRowFavourite(g,favourites)).map(g=>g.key),["z","a"]);
 assert.ok(!driverRowFavourite({variants:[z]},favourites)); // nonmatching favourite does not pin a filtered group
 setDriverRowFavourite(s,{variants:[z]},true);
 favourites=readDriverFavourites(s);assert.ok(driverRowFavourite(z,favourites)&&driverRowFavourite(localz,favourites));
 removeDriverFavourites(s,[localz]);
 assert.ok(!driverRowFavourite(localz,readDriverFavourites(s)));assert.ok(driverRowFavourite(z,readDriverFavourites(s)));
 setDriverRowFavourite(s,z,false);assert.equal(readDriverFavourites(s).size,0);
});
test("Stable favourite partition keeps existing reverse, tie and filter order",()=>{
 const a={id:1},b={id:2,favourite:true},c={id:3},d={id:4,favourite:true};
 const rows=[d,c,b,a];assert.deepEqual(favouritesFirst(rows),[d,b,c,a]);assert.deepEqual(rows,[d,c,b,a]);
});

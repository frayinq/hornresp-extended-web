import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contextMenuLabel} from '../web-context-menu.js';

test('all context menu label families use concise names without changing scope',()=>{
 const entries=[
  ['Cut field value','Cut'],['Copy field value','Copy'],['Paste field value','Paste'],
  ['Undo typing','Undo typing'],['Select all','Select all'],
  ['Edit graph axes…','Axes…'],['Graph axes…','Axes…'],['Reset vertical axis','Reset Y axis'],
  ['Copy visible curves (CSV)','Copy CSV'],['Export impedance (.zma)','Export ZMA…'],
  ['Export frequency response (.frd)','Export FRD…'],['Export maximum output response (.csv)','Export CSV…'],
  ['Open in REW','Open in REW'],['Hide this graph','Hide graph'],
  ['Copy selected text','Copy selection'],['Open link in new tab','Open in new tab'],
  ['Copy link address','Copy link'],['Close dialog','Close'],
  ['Switch to this tab','Select'],['Rename','Rename'],['Edit…','Edit…'],['Copy tab name','Copy name'],['Close tab','Close'],
  ['Open record editor…','Record library…'],['Use metric units','Metric'],['Use imperial units','Imperial'],
  ['Undo record edit','Undo edit'],['Redo record edit','Redo edit'],['Copy driver parameters','Copy driver'],
  ['Save record as…','Save As…'],['Compare open records','Compare records'],
  ['New record…','New…'],['Open record…','Open…'],['Keyboard shortcuts','Shortcuts'],['Copy page link','Copy page link'],
  ['Show classic','Show classic'],['Show experimental','Show experimental'],['Hide phase','Hide phase']
 ];
 for(const [before,after] of entries)assert.equal(contextMenuLabel(before),after,before);
});
test('dynamic graph names are compact only for CSV actions, not another export or show command',()=>{
 assert.equal(contextMenuLabel('Export acoustic impedance at S8 (.csv)'),'Export CSV…');
 assert.equal(contextMenuLabel('Export a different format (.json)'),'Export a different format (.json)');
 assert.equal(contextMenuLabel('Show group delay'),'Show group delay');
 assert.equal(contextMenuLabel('Undo typing'),'Undo typing');
 assert.notEqual(contextMenuLabel('Undo typing'),contextMenuLabel('Undo record edit'));
});

test('document context-menu handler defers to badge exclusion gesture',()=>{
 const source=readFileSync(new URL('../web-context-menu.js',import.meta.url),'utf8');
 assert.match(source,/function contextmenu\(event\)\s*\{[\s\S]*?target\.closest\?\.\('\.hr-library-badge-filter'\)\)return;[\s\S]*?event\.preventDefault\(\);/);
});

test("record context menu exposes independent Rename and Edit commands, not a tab-only notes editor",()=>{
 const source=readFileSync(new URL("../web-context-menu.js",import.meta.url),"utf8");
 assert.match(source,/make\('Rename',\(\)=>renameRecordTab\(id\)\),make\('Edit…',\(\)=>editRecordTab\(id\)\)/);
 assert.doesNotMatch(source,/Rename \/ Notes|openRecordInfo/);
});

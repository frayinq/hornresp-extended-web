/** A stock export may use a different *native* preset ID than the open
 * extended record, when the exact geometry is representable by that preset.
 * Never edit or migrate the user's record; Preview JSON and library IDs are
 * untouched. Leave nonrepresentable geometries to existing native validation. */
export function stockExportVariant(record){
 if(!record||record.stockText||record.stockReadOnly)return record;
 const id=record.id,v=record.values||{},s=record.sections||{},n=s.main?.length||0;
 let target=id;
 if(['th','th1'].includes(id)&&[3,4].includes(n)&&record.taps?.[0]===2){
  if(n===4&&record.taps[1]===3)target='th1';
  else if(record.taps[1]===n)target='th';
 }else if(['od','od1','od2'].includes(id)&&n>=2&&n<=4&&v.entry_station>=2&&v.entry_station<=n){
  target=({2:'od',3:'od1',4:'od2'})[v.entry_station]||id;
 }else if(['sh1','sh2','sh3','sh4'].includes(id)&&n>=1&&n<=3&&s.stub?.length===1&&
  Number.isInteger(v.stub_station)&&v.stub_station>=1&&v.stub_station<=n+1){
  target='sh'+v.stub_station;
 }else if(['ch1','ch2'].includes(id)&&v.front_entry_station===2&&v.rear_entry_station==null){
  const front=s.front?.length||0,rear=s.rear?.length||0;
  if(front===2&&rear===2)target='ch2';
  else if(front>=2&&front<=3&&rear===1)target='ch1';
 }
 return target===id?record:{...record,id:target};
}

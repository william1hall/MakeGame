// Release identity, persisted format and workflow compatibility evolve independently.
export const version='1.6.1',schema=1,rulesVersion=2
export function compatible(s){
  if(s.format!==schema||s.pin&&s.pin!==version)return false
  if(s.rulesVersion!==undefined){
    const minor=/^1\.(\d+)\.\d+$/.exec(s.skill)?.[1]
    return s.rulesVersion===rulesVersion&&minor!==undefined&&+minor>=6&&+minor<=Number(version.split('.')[1])
  }
  return s.skill===version||s.skill==='1.5.0'
}
export const stamp=s=>Object.assign(s,{skill:version,format:schema,rulesVersion})

import {text} from './planning.mjs'
const levels={
 L1:'experience loop promise genre tone audience visual business scope majorChange release acceptance',
 L2:'technology balance interaction level copy tests story audio mechanics onboarding',
 L3:'format validate testRun dependencies simulate'
}
export function authority(key){
 if(typeof key!=='string'||!key)return 'L1'
 return Object.keys(levels).find(k=>levels[k].split(' ').includes(key))??'L1'
}
// Read-only resolution. The first two sources must come from verified project state.
export function resolve(key,{user,confirmed,spec,professional,reference,fallback}={}){
 const level=authority(key)
 const rows=Object.entries({user,confirmed,spec,professional,reference,fallback})
   .flatMap(([source,v])=>[v].flat().filter(text).map(value=>({source,value})))
 const first=rows[0],conflict=new Set(rows.map(x=>x.value)).size>1
 const ambiguous=conflict&&rows.some(x=>x.source===first.source&&x.value!==first.value)
 const ask=level==='L1'&&(!['user','confirmed'].includes(first?.source)||ambiguous)
 return {level,conflict,ask,...(ask?{suggestion:first?.value}:first)}
}

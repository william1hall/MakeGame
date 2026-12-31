// Evaluate applicable application rules against trusted approval references.
export const defaults=Object.freeze({
  scope:'APPROVAL',architecture:'APPROVAL',delete:'APPROVAL',override:'APPROVAL',
  dependency:'BLOCK',interview:'BLOCK',conflict:'BLOCK',evidence:'BLOCK',
  risk:'WARNING',progress:'INFO'
})
// Match the full approved payload, including grant scope and manual observations.
function same(a,b){
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
export function confirmed(event,context){
  const c=context.confirmation
  if(!c)return false
  const {role,ref,...payload}=c
  return Boolean(same(payload,event)&&c.role==='user'&&typeof c.ref==='string'&&c.ref.trim()&&c.ref===event.userRef&&
    c.action===event.action&&c.id===event.id&&c.revision===event.revision&&c.build===event.build&&
    c.operation===event.operation&&Array.isArray(context.verifiedUserRefs)&&context.verifiedUserRefs.includes(c.ref))
}
export function evaluate(key,task,state,event,context){
  const verified=ref=>Boolean(ref)&&Array.isArray(context.verifiedUserRefs)&&context.verifiedUserRefs.includes(ref)
  if(!Object.hasOwn(defaults,key))return {key,level:'BLOCK',allow:false,reason:'未知规则'}
  const scopes=[event.operation&&'op:'+event.operation,task&&'task:'+task.id,
    task?.milestone&&'milestone:'+task.milestone,state.game&&'version:'+state.game,'project','global']
  const now=Date.parse(context.time||new Date().toISOString())
  let level=Object.hasOwn(defaults,key)?defaults[key]:'BLOCK',source='default'
  for(const scope of scopes.filter(Boolean)){
    const rows=(state.rules||[]).filter(r=>r.key===key&&r.scope===scope&&!r.used&&!r.revoked&&(!r.until||Date.parse(r.until)>now))
    if(!rows.length)continue
    if(rows.some(r=>!verified(r.userRef)||!r.reason?.trim()||!['BLOCK','APPROVAL','WARNING','INFO'].includes(r.level))||new Set(rows.map(r=>r.level)).size!==1)
      return {key,source:scope,level:'BLOCK',allow:false,reason:'规则冲突或来源待核对'}
    level=rows[0].level;source=scope;break
  }
  return {key,level,source,allow:level==='INFO'||level==='WARNING'||level==='APPROVAL'&&confirmed(event,context)}
}

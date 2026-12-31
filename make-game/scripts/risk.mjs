import {text,id,unique} from './planning.mjs'

const builtins=[
  ['存档与迁移',/存档|数据迁移|savegame|save[._/]|migration|serialize/i],
  ['核心玩法',/核心玩法|核心循环|伤害公式|数值公式|战斗公式|coreloop|damageformula/i],
  ['共享契约',/共享数据|跨系统|公共接口|接口定义|schema|contracts?|interfaces?/i],
  ['公共架构',/底层架构|公共组件|架构重构|framework|shared[./]|architecture/i],
  ['主线与世界观',/主线剧情|世界观|mainquest|mainstory|lore[./]/i]
]

// Only store matching field names, never complete source files.
export function fieldsOf(data){
  const fields=new Set()
  for(const value of Object.values(data)){
    const src=String(value)
    for(const m of src.matchAll(/(?:^|[^\p{L}\p{N}_$])([\p{L}_$][\p{L}\p{N}_$]{0,127})["']?\s*(?=[:=(])/gu))fields.add(m[1])
  }
  return fields
}
export function updateRules(s,e){
  if(!text(e.reason)||!Array.isArray(e.rules)||!unique(e.rules.map(r=>r.id))||
    !e.rules.every(r=>id(r.id)&&['system','file','field'].includes(r.kind)&&text(r.value)))
    throw Error('风险清单缺少编号、类型、匹配值或变更原因')
  s.riskHistory??=[]
  s.riskHistory.push({revision:s.revision+1,reason:e.reason,rules:e.rules})
}
export function risks(s,t){
  const files=[...t.files,...t.outputs,...(t.actualFiles||[])]
  const values=[t.title,...files,...t.systems,...(t.changes||[]),...(t.tags||[]),...(t.signals||[])]
  const hits=builtins.filter(([,re])=>values.some(v=>re.test(v))).map(([name])=>name)
  if(t.important)hits.push('重要任务')
  for(const r of s.riskHistory?.at(-1)?.rules||[]){
    const items=r.kind==='system'?t.systems:r.kind==='file'?files:[...(t.tags||[]),...(t.fields||[])]
    if(items.some(v=>v.toLowerCase()===r.value.toLowerCase()))hits.push('项目/'+r.id)
  }
  return hits
}

export function trackChanges(s,paths,data,external){
  for(const t of s.tasks){
    const files=paths.filter(k=>t.files.includes(k)||t.outputs.includes(k))
    if(!files.length&&!external)continue
    if(external)t.externalRevision=s.revision
    if(!files.length)continue
    const values=data.filter((v,k)=>files.includes(paths[k%paths.length])&&!String(v).includes('\0'))
    const fields=fieldsOf(values)
    const signals=builtins.flatMap(([,re])=>values.flatMap(v=>String(v).match(re)?.[0]||[]))
    t.actualFiles=[...new Set([...(t.actualFiles||[]),...files])]
    t.fields=[...new Set([...(t.fields||[]),...fields])]
    t.signals=[...new Set([...(t.signals||[]),...signals])]
  }
}

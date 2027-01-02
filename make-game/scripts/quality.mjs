import {id,taskCard,text,unique} from './planning.mjs'

const kinds=['正常','边界','失败','重复','恢复']
const columns=['任务ID','里程碑','标题','类型','关联需求','关联系统','前置任务','优先级','期望结果',
  '输入与参考','工作范围','边界','交付物','完成标准','验证方法','状态','粗略规模与依据','使用场景','验收ID','文件','输出路径']
function encode(keys,rows){
  const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"'
  const line=row=>row.map(cell).join(',')
  return '\uFEFF'+[line(keys),...rows.map(row=>line(keys.map(k=>row[k])))].join('\r\n')+'\r\n'
}
export function taskCSV(state){
  return encode(columns,state.tasks.map(t=>{
    const a=taskCard(state,t.id)
    return {...t.source,任务ID:t.id,里程碑:t.milestone,标题:t.title,关联需求:t.requirements.join(' '),
      关联系统:t.systems.join(' '),前置任务:t.deps.join(' '),状态:t.status,验收ID:t.acceptance.join(' '),
      期望结果:a.result??t.source?.期望结果,输入与参考:a.input??t.source?.输入与参考,
      工作范围:a.scope??t.source?.工作范围,边界:a.boundary??t.source?.边界,交付物:a.result??t.source?.交付物,
      完成标准:a.criteria??t.source?.完成标准,验证方法:t.source?.验证方法??a.criteria,
      文件:JSON.stringify(t.files),输出路径:JSON.stringify(t.outputs)}
  }))
}

// A matrix is a view. Missing checks stay unverified, even when a waiver exists.
export function verificationMatrix(state,build){
  return state.tasks.filter(t=>t.status!=='取消').flatMap(t=>t.acceptance.map(check=>{
    const result=(state.results??[]).findLast(r=>r.task===t.id&&r.id===check&&r.build===build)
    const current=text(build)&&text(result?.proof)&&text(result?.actual)&&
      // A failed record invalidates prior evidence in its own revision.
      (!t.invalidAfter||result.revision>t.invalidAfter||result.invalidates===true&&result.status==='失败'&&result.revision===t.invalidAfter)
    return {task:t.id,id:check,requirements:t.requirements.join(' '),build,
      expected:state.sessions?.['task:'+t.id]?.answers?.proof??'',
      status:current?result.status:'未验证',actual:current?result.actual:'',proof:current?result.proof:''}
  }))
}
export function verificationCSV(state,build){
  const labels=['关联任务','验收ID','关联需求','构建','期望结果','结论','实际结果','证据']
  return encode(labels,verificationMatrix(state,build).map(r=>Object.fromEntries(
    labels.map((k,i)=>[k,[r.task,r.id,r.requirements,r.build,r.expected,r.status,r.actual,r.proof][i]]))))
}

export function auditCases(cases,required=kinds){
  const errors=[]
  if(!unique(cases.map(c=>c.id)))errors.push('用例重复')
  for(const c of cases){
    if(!id(c.id)||!id(c.requirement)||!text(c.rule)||!Array.isArray(c.args)||
      !Object.hasOwn(c,'expected')||c.expected===undefined)errors.push('用例不完整 '+c.id)
    if(!kinds.includes(c.kind))errors.push('未知验证类型 '+c.id)
  }
  for(const k of required)if(!cases.some(c=>c.kind===k))errors.push('未覆盖 '+k)
  return {ok:!errors.length,errors}
}

// Compare observable JSON fields; never run expressions supplied by a table.
function canonical(v){
  if(Array.isArray(v))return v.map(canonical)
  if(v!==null&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))
  if(v===undefined||typeof v==='number'&&!Number.isFinite(v))throw Error('状态缺项或数值无效')
  return v
}
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b))
export function compareState(before,after,{unchanged=[],conserved=[],expected={}}){
  const errors=[]
  const keys=[...unchanged,...conserved,...Object.keys(expected)]
  if(!keys.length)throw Error('至少指定一条状态约束')
  for(const k of keys){
    if(!Object.hasOwn(after,k)||((unchanged.includes(k)||conserved.includes(k))&&!Object.hasOwn(before,k))){
      errors.push('缺少字段 '+k);continue
    }
    if(unchanged.includes(k)&&!equal(before[k],after[k]))errors.push('状态变化 '+k)
    if(Object.hasOwn(expected,k)&&!equal(expected[k],after[k]))errors.push('不符预期 '+k)
    if(conserved.includes(k)){
      const a=before[k],b=after[k]
      if(!unique(a)||!unique(b)||!a.every(id)||!b.every(id)||!equal([...a].sort(),[...b].sort()))
        errors.push('实例重复或丢失 '+k)
    }
  }
  return {ok:!errors.length,errors}
}

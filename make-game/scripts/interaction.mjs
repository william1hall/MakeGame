// Pure presentation and reply mapping. Only the host may confirm an answer.
import {text} from './planning.mjs'

const presets={
  'project.platform':['桌面浏览器','Windows 客户端','移动端'],
  'project.limits':['开发时间','美术与音频资源','技术与性能'],
  'change.compatibility':['兼容旧存档','迁移旧存档','开启新存档']
}
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const letter=i=>String.fromCharCode(65+i)
const single=v=>text(v)&&!/[?\n\r？]/.test(v)
export function prepareQuestion(q){
  check(text(q.key)&&text(q.question)&&q.question.split(/[?？]/).filter(text).length===1,'每轮只提一个问题')
  const defaults=presets[q.key]??presets[q.scope?.split(':')[0]+'.'+q.field]??[]
  const raw=q.options===undefined?defaults:q.options
  check(Array.isArray(raw)&&(raw.length===0||raw.length>=2&&raw.length<=26),'须提供 2 至 26 个选项或留空')
  const options=raw.map(o=>{
    const {label,description='',recommended=false}=typeof o==='string'?{label:o}:o
    check(single(label)&&typeof description==='string'&&(!description||single(description))&&typeof recommended==='boolean','无效选项')
    return {label:label.trim(),description:description.trim(),recommended}
  })
  check(new Set(options.map(o=>o.label.toLowerCase())).size===options.length,'选项重复')
  check(options.filter(o=>o.recommended).length<=1,'仅允许一个推荐项')
  options.sort((a,b)=>Number(b.recommended)-Number(a.recommended))
  return {key:q.key,scope:q.scope,field:q.field,question:q.question,options}
}
function labels(q){
  return (q.options||[]).map((o,i)=>letter(i)+'：'+o.label+(o.recommended?'（推荐）':'')+(o.description?' — '+o.description:''))
}
export function questionText(q){
  const list=labels(q)
  return [q.question,...list,...(list.length?['回复字母或直接描述你的想法。']:[])].join('\n')
}
export function parseReply(q,value){
  check(text(value),'等待实际回答')
  const raw=value.trim(), code=raw.normalize('NFKC').toUpperCase()
  const list=labels(q)
  let index=list.indexOf(raw)
  if(index<0)index=(q.options||[]).findIndex((o,i)=>raw===letter(i)+'：'+o.label||raw===letter(i)+'：'+o.label+' (Recommended)'&&o.recommended)
  if(index<0&&list.length&&/^[A-Z][.、)]?$/.test(code)){
    index=code.charCodeAt(0)-65
    check(index<list.length,'选项字母超出范围')
  }
  if(index<0)index=q.options?.findIndex(o=>o.label===raw)??-1
  const selected=q.options?.[index]
  return selected?{value:selected.label,choice:letter(index)}:{value:raw}
}
export function answerEvent(q,reply,userRef,revision){
  return {action:'answer',revision,userRef,scope:q.scope,field:q.field,...parseReply(q,reply)}
}

// Match the host-provided async envelope before interpreting its answer.
export function asyncReply(q,items,receipt){
  check(Array.isArray(items)&&items.length===1&&text(receipt),'缺少单题回执')
  const [item]=items
  check(item?.questionItemId===receipt&&item.question===q.question,'回复与原题不匹配')
  return parseReply(q,item.answer)
}

// Adapter contracts: async cards, Codex Plan or a host-specific single card.
export async function present(q,host={}){
  const fallback=reason=>({kind:'text',key:q.key,reason,text:questionText(q)})
  if(host.textOnly||typeof host.askCard!=='function')return fallback('no-card')
  const list=labels(q),plan=host.format==='plan'
  if(list.length>(host.maxOptions??(plan?3:26))||plan&&(list.length<2||list.length>3)||
    (!list.length&&!host.freeTextCard))return fallback('unsupported-options')
  const id='mg_'+Array.from(q.key,c=>c.codePointAt(0).toString(16)).join('_')
  let item={title:q.question,...(list.length?{options:list}:{})}
  if(plan)item={id,header:'游戏决策',question:q.question,options:q.options.map((o,i)=>({
    label:letter(i)+'：'+o.label+(o.recommended?' (Recommended)':''),
    description:o.description||'选择「'+o.label+'」'
  }))}
  const payload=host.format==='custom'?{...structuredClone(q),labels:list}:{questions:[item]}
  let result
  try{result=await host.askCard(payload)}
  catch(err){
    if(err?.code==='UNAVAILABLE'||err?.code==='UNSUPPORTED')return fallback('unavailable')
    return {kind:'waiting',key:q.key,error:String(err)}
  }
  if(result?.unsupported||result?.accepted===false)return fallback('unavailable')
  const reply=plan?result?.answers?.[id]?.answers?.[0]??result?.answer:result?.answer
  if(!text(reply))return {kind:'waiting',key:q.key,receipt:result?.questionItemId}
  const index=plan?item.options.findIndex(o=>o.label===reply):-1
  return {kind:'reply',key:q.key,raw:reply,...parseReply(q,index<0?reply:list[index])}
}

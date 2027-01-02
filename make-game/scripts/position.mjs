import {resolve} from './authority.mjs'
import {text,unique} from './planning.mjs'

const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const short=(v,n=100)=>text(v)&&v.trim().length<=n
const kinds=['通用机制','借鉴改良','组合创新','原创机制候选']
export const decisions=['认可方向，进入原型设计','保留题材，调整玩法','重新定位']
export const positionKey=s=>JSON.stringify(['experience','loop',...(s.baselineRequired?['visual','business','promise','genre','audience','tone']:[])].map(k=>s.sessions?.project?.answers?.[k]))
export function positionStatus(s){
  const item=s.position
  if(!item)return s.newProduct?'待分析':'已有项目'
  return item.basis!==positionKey(s)?'需重评':item.status
}

// The host supplies investigated candidates. A score selects coverage, never originality.
export const baselineFields=['mechanics','visual','interaction','audio','story','technology','business','exclude','later','similarity','adaptation','creator']
export function positioning(p,{strict=false}={}){
  if(strict||p?.baseline){
    check(baselineFields.every(k=>short(p?.baseline?.[k])),'创作基准缺项或超过100字')
  }
  check(!/(行业首创|全球首创|世界首创|史无前例)/.test(String(JSON.stringify(p)).replace(/(?:不能证明|不得宣称|无法证明|并非)(?:行业|全球|世界)首创/g,'')),'请用有证据的样本差异代替首创断言')
  check(p&&['audience','promise','risk','prototype','success','stop','cost','recommendation'].every(k=>short(p[k])),'缺少定位、成本、验证方案或取舍，每项最多100字')
  check(Array.isArray(p.references)&&p.references.length<=12&&unique(p.references.map(x=>x.game.trim().toLowerCase())),'参考作品重复或过多')
  const refs=p.references.map(r=>{
    check(['game','axis','lesson','difference','source'].every(k=>short(r[k],k==='source'?300:80)),'作品须注明对比维度、借鉴方法、区别和出处')
    check(['玩法','操作','成长','视听','叙事','规模'].includes(r.axis),'未知对比维度')
    return {game:r.game,team:short(r.team)?r.team:'归属待核',axis:r.axis,lesson:r.lesson,difference:r.difference,source:r.source}
  })
  const selected=[],covered=new Set()
  while(refs.length&&selected.length<5){
    const score=r=>(covered.has(r.axis)?0:4)+(r.axis==='玩法'?2:0)+(r.source==='待核实'?0:1)
    refs.sort((a,b)=>score(b)-score(a))
    const item=refs.shift()
    covered.add(item.axis);selected.push(item)
  }
  check((selected.length>=3&&covered.has('玩法'))||short(p.limits),'少于三款或缺玩法参照时请标明检索局限')
  check(Array.isArray(p.ideas)&&p.ideas.length>0&&p.ideas.length<=5,'请比较一到五项机制')
  const warnings=[]
  if(selected.some(r=>r.source==='待核实')||!covered.has('玩法')||selected.length<3)warnings.push('参考有限，补核来源与相似玩法')
  const ideas=p.ideas.map(i=>{
    check(kinds.includes(i.kind)&&short(i.rule)&&short(i.without),'需分类、描述机制并说明移除后的影响')
    const changed=short(i.decision)&&short(i.test)
    if(!changed&&kinds.indexOf(i.kind)>=2)warnings.push(i.rule+' 尚未说明决策变化和验证方法，暂不计为创新')
    return {rule:i.rule,kind:!changed&&kinds.indexOf(i.kind)>=2?'差异待证':i.kind,without:i.without,
      ...(changed?{decision:i.decision,test:i.test}:{})}
  })
  if(!ideas.some(i=>kinds.indexOf(i.kind)>=2))warnings.push('尚无可验证的独特机制，先做小样或重新定位')
  const fields=['genre','tone','audience','promise','risk','prototype','success','stop','cost','recommendation','limits']
  return {...Object.fromEntries(fields.filter(k=>short(p[k])).map(k=>[k,p[k]])),references:selected,ideas,warnings,
    ...(p.baseline?{baseline:Object.fromEntries(baselineFields.map(k=>[k,p.baseline[k]]))}:{}),
    caveat:'仅对所列样本作比较，创新候选仍需验证。'}
}
export function positionEvent(s,e){
  check(!s.pending,'请先回答当前问题')
  if(e.action==='propose'){
    check(['experience','loop'].every(k=>text(s.sessions?.project?.answers?.[k])),'先确认核心体验与循环')
    check(!['待判断','已认可'].includes(positionStatus(s)),'已有定位，请先处理当前决定')
    const answers=s.sessions.project.answers
    for(const key of ['visual','business','promise','genre','tone','audience']){
      if(text(answers[key]))check(answers[key]===(e.report.baseline?.[key]??e.report[key]),'方案与已确认方向冲突 '+key)
    }
    s.position={basis:positionKey(s),report:positioning(e.report,{strict:s.baselineRequired}),revision:s.revision+1,status:'待判断'}
  }else{
    check(positionStatus(s)==='待判断'&&e.proposal===s.position.revision&&short(e.decision),'须绑定当前定位单和真实决定')
    Object.assign(s.position,{decision:e.decision,ref:e.userRef,status:e.decision===decisions[0]?'已认可':'待调整'})
  }
}

export function projectBrief(s,extra={}){
  const r=positionStatus(s)==='已认可'?s.position.report:{}
  const user=s.sessions?.project?.answers??{}
  const confirmed={...r.baseline,genre:r.genre,tone:r.tone,audience:r.audience,promise:r.promise}
  const out={...extra,...user}
  for(const key of Object.keys(confirmed)){
    const pick=resolve(key,{user:user[key],confirmed:confirmed[key],professional:extra[key]})
    if(pick.value)out[key]=pick.value
  }
  return out
}

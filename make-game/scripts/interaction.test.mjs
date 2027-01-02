import {version} from './version.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {studio,prepareQuestion,questionText,parseReply,answerEvent,present} from './studio.mjs'
import {project} from './project.mjs'
import {asyncReply} from './studio.mjs'

const ask={scope:'project',key:'project.mode',field:'mode',question:'如何实施？',critical:true,
  impact:'决定开发顺序',basis:'测试',requirement:'R01',revision:0,
  options:['先不改，我要补充要求',{label:'批准，按此方案实施',recommended:true,description:'按已确认方案开始'}]}
const q=prepareQuestion(ask)
test('异步问题卡片的实际回复格式，拒绝错题回执',()=>{
  const items=[{questionItemId:'card1',question:q.question,answer:'A：批准，按此方案实施'}]
  assert.deepEqual(asyncReply(q,items,'card1'),{choice:'A',value:q.options[0].label})
  assert.throws(()=>asyncReply(q,items,'card2'),/不匹配/)
})
function fixture(t){
  const root=fs.mkdtempSync(path.join(process.env.MAKEGAME_TEST_ROOT||tmpdir(),'mg-question-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const p=project(root)
  p.init({name:'访谈',owner:'host',lead:'lead',game:'1',requirements:['R01']})
  const host={owner:'host',actor:'lead',allow:true}
  const verify=e=>e.userRef==='user-message'?{...host,verifiedUserRefs:[e.userRef],
    confirmation:{...e,ref:e.userRef,role:'user'}}:host
  return {p,app:h=>studio(root,verify,h),root}
}
test('原生异步卡片每轮一题，接收回执不代表选择',async()=>{
  const r=await present(q,{askCard:({questions})=>{
    assert.equal(questions.length,1)
    assert.equal(questions[0].title,q.question)
    assert.match(questions[0].options[0],/^A：批准/)
    return {accepted:true}
  }})
  assert.equal(r.kind,'waiting')
  assert.equal(r.value,undefined)
})
test('Codex Plan 选项与回答映射',async()=>{
  const r=await present(q,{format:'plan',askCard:({questions:[item]})=>{
    assert.match(item.options[0].label,/Recommended/)
    return {answers:{[item.id]:{answers:[item.options[1].label]}}}
  }})
  assert.equal(r.choice,'B')
  assert.equal(r.value,ask.options[0])
})
test('自定义原生卡片回调支持自由回答',async()=>{
  const r=await present(q,{format:'custom',askCard:packet=>({answer:packet.key+' 暂缓测试'})})
  assert.equal(r.value,'project.mode 暂缓测试')
})
test('无工具、明确不可用、用户要求文字或选项过多均保留原题',async()=>{
  for(const host of [{},{askCard:()=>({accepted:false})},{askCard:()=>{throw Object.assign(Error(),{code:'UNAVAILABLE'})}},
    {textOnly:true,askCard:assert.fail},{maxOptions:1,askCard:assert.fail}]){
    assert.equal((await present(q,host)).text,questionText(q))
  }
})
test('投递结果不确定时避免双发',async()=>{
  assert.equal((await present(q,{askCard(){throw Error('timeout')}})).kind,'waiting')
})
test('中文、全角字母、点击文本与无效字母',()=>{
  assert.equal(parseReply(q,'ｂ').value,ask.options[0])
  assert.equal(parseReply(q,'A：批准，按此方案实施（推荐） — 按已确认方案开始').choice,'A')
  assert.equal(parseReply(q,'想先验证原型').value,'想先验证原型')
  assert.throws(()=>parseReply(q,'C'),/超出/)
  assert.throws(()=>parseReply(q,''),/等待/)
})
test('题库预设、开放题和错误选项',async()=>{
  const platform=prepareQuestion({...ask,key:'project.platform',field:'platform',options:undefined})
  assert.equal(platform.options.length,3)
  const open=prepareQuestion({...ask,options:[]})
  assert.equal((await present(open,{format:'plan',askCard:assert.fail})).text,ask.question)
  assert.equal(parseReply(open,'A').value,'A')
  for(const options of [['甲'],['甲','甲'],[q.options[0],{label:'乙',recommended:true}]])
    assert.throws(()=>prepareQuestion({...ask,options}))
})
test('持久化续问不重复投递、拒绝跳题、错误映射及无真人来源的选择',async t=>{
  const {app,p}=fixture(t)
  let calls=0
  const h={askCard(){calls++;return {accepted:true}}}
  assert.equal((await app(h).ask(ask)).kind,'waiting')
  assert.equal((await app(h).ask()).kind,'waiting')
  assert.equal(calls,1)
  assert.equal((await app(h).ask(undefined,{textOnly:true})).text,questionText(q))
  assert.equal(calls,1)
  const a=answerEvent(q,'B','user-message',1)
  for(const bad of [{...a,field:'loop'},{...a,userRef:'ai'},{...a,choice:'A'}])
    assert.equal((await app().submit(bad)).allow,false)
  assert.ok((await app().submit(a)).allow)
  assert.equal(p.status().state.answers[q.key],ask.options[0])
  assert.equal(p.status().state.pending,undefined)
  assert.equal((await app().submit(a)).allow,false)
})
test('1.1 迁移保留原待答题和历史，旧题无选项时不猜字母含义',async t=>{
  const {p,app,root}=fixture(t)
  await app().ask(ask)
  const {state,build}=p.status()
  state.skill='1.1.0'
  delete state.pending.options
  fs.writeFileSync(path.join(root,'.makegame/state.json'),JSON.stringify(state))
  await app().submit({action:'migrate',userRef:'user-message',reason:'升级',revision:1,build})
  assert.equal((await app().ask(undefined,{textOnly:true})).text,ask.question)
  assert.equal(p.status().state.skill,version)
})

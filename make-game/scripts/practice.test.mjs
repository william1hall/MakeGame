import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate,probe,diagnose,engineProbe,transition} from './studio.mjs'
import {scheduler} from './knowledge.mjs'
import {creatorMethods} from './creators.mjs'
import {example} from './examples.mjs'
import {compatible} from './version.mjs'
const model={initial:5,target:20,rounds:6,scenarios:[{name:'淡季',income:1,upkeep:2},{name:'旺季',income:6,upkeep:2}],strategies:[{name:'保守',cost:0,gain:1},{name:'扩张',cost:4,gain:7,delay:1}]}
test('经济模拟按结算顺序，局势反转',()=>{
 const {results,dominated}=simulate(model)
 assert.equal(results[0].paths[1].failed,2)
 assert.equal(results[1].paths[1].first,4)
 assert.equal(results[1].paths[1].cash,40)
 assert.deepEqual(dominated,[])
 assert.deepEqual(simulate(model),simulate(model))
})
test('输入和溢出保护',()=>{
 for(const rounds of [-1,0,0.5,10001])assert.throws(()=>simulate({...model,rounds}))
 assert.throws(()=>simulate({...model,initial:Number.MAX_SAFE_INTEGER}))
 assert.throws(()=>simulate({...model,strategies:model.strategies.slice(1)}))
})
for(const area of ['visual','audio','technology','onboarding'])test(area+' 缺证据和失败分开',()=>{
 const items=probe(area).missing
 const obs=Object.fromEntries(items.map(k=>[k,{pass:true,proof:'截图'}]))
 assert.ok(probe(area,obs).ready)
 obs[items[0]].pass=false
 obs[items[1]].proof=''
 const r=probe(area,obs)
 assert.deepEqual(r.failed,[items[0]])
 assert.deepEqual(r.missing,[items[1]])
 assert.ok(!r.ready)
})
test('诊断一次一个变量，区分越低越好',()=>{
 const {variable}=diagnose('操作迟滞')
 assert.equal(diagnose('操作迟滞',{changes:[variable],before:5,after:4}).status,'本次改善')
 assert.throws(()=>diagnose('操作迟滞',{changes:[variable,'颜色'],before:5,after:4}))
 assert.equal(diagnose('打击无力').status,'待对照')
})
test('四种工程路线与未知引擎',()=>{
 assert.equal(new Set(['Godot','Unity','Unreal','Web','未知'].map(engineProbe)).size,5)
})
test('新领域只读对应资料，回归不触发创意分析与审查',()=>{
 const {state}=example(),load=scheduler()
 for(const [task,file] of Object.entries({配色:'art',音效:'audio',经济:'balance',新手:'onboarding',试玩:'feedback'})){
   assert.deepEqual(Object.keys(load(state,{task}).notes),[file])
   assert.equal(load(state,{task}).usage.bytes,0)
 }
 assert.equal(load(state,{task:'修复音效',creators:true}).usage.bytes,0)
 assert.deepEqual(state.reviews,[])
})
test('玩法创作者三种方法，自动选择和缓存',async()=>{
 for(const [task,key] of [['新手教学','miyamoto'],['多路径关卡','spector'],['策略玩法','meier']]){
   assert.equal((await creatorMethods({},{task}))[0].key,key)
   const load=scheduler(),{state}=example(),opt={task,creators:true,budget:5000}
   assert.ok(load(state,opt).notes[key+'.play'])
   assert.equal(load(state,opt).usage.bytes,0)
 }
})
test('1.6.0 旧档无须补填基准，锁定时只读',()=>{
 const {state,event,context}=example()
 Object.assign(state,{skill:'1.6.0',rulesVersion:2})
 assert.ok(compatible(state))
 assert.ok(transition(state,event,context).allow)
 assert.ok(!compatible({...state,pin:'1.6.0'}))
})

test('真人改向使旧证据失效并阻止直接开工',()=>{
 const {state,event,context}=example()
 const e={action:'redirect',reason:'改变产品定位',revision:1,userRef:'real'}
 const r=transition(state,e,{...context,verifiedUserRefs:['real'],confirmation:{...e,role:'user',ref:'real'}})
 assert.ok(r.allow,r.reasons.join())
 assert.ok(r.state.tasks[0].invalidated)
 assert.ok(!transition(r.state,{...event,revision:2},context).allow)
 assert.deepEqual(r.state.reviews,[])
})
test('旧方向不可覆盖新指令，换基准后资料可再读',()=>{
 const {state}=example(),load=scheduler()
 state.sessions.project.answers.visual='低饱和'
 assert.equal(load(state,{task:'美术'}).base.visual,'低饱和')
 assert.deepEqual(load(state,{task:'美术'}).notes,{})
 state.sessions.project.answers.visual='高饱和'
 const now=load(state,{task:'美术'})
 assert.equal(now.base.visual,'高饱和')
 assert.ok(now.notes.art)
 assert.deepEqual(load(state,{task:'build'}).fields,[])
})

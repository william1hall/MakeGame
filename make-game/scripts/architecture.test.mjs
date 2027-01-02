import test from 'node:test'
import assert from 'node:assert/strict'
import {authority,resolve,transition,positioning,nextQuestion} from './studio.mjs'
import {projectBrief,positionKey} from './position.mjs'
import {scheduler} from './knowledge.mjs'
import {example} from './examples.mjs'
test('三档决策与六层来源',()=>{
 assert.deepEqual(['visual','copy','simulate','unknown'].map(authority),['L1','L2','L3','L1'])
 const all={user:'1',confirmed:'2',spec:'3',professional:'4',reference:'5',fallback:'6'}
 for(const k of Object.keys(all)){
   assert.equal(resolve('copy',all).value,all[k]);delete all[k]
 }
 assert.ok(resolve('visual',{user:['明亮','阴暗']}).ask)
 assert.ok(resolve('visual',{professional:'灰'}).ask)
 assert.equal(resolve('visual',{confirmed:'红',reference:'蓝'}).value,'红')
})
test('立项拒绝缺项及首创断言',()=>{
 assert.throws(()=>positioning({},{strict:true}),/基准/)
 assert.throws(()=>positioning({promise:'行业首创'}),/断言/)
})
test('方向覆盖建议，失效的真人来源禁止执行',()=>{
 const {state:s,event,context}=example()
 s.position={status:'已认可',basis:positionKey(s),report:{baseline:{visual:'黑白'}},ref:'u'}
 assert.equal(projectBrief(s,{visual:'彩色'}).visual,'黑白')
 assert.equal(transition(s,event,context).allow,false)
 assert.equal(transition(s,{action:'redirect',reason:'改向',revision:1},context).allow,false)
})
test('知识按需去重、限额、扩展、刷新，测试不读创意库',()=>{
 const {state:s}=example(),load=scheduler()
 assert.equal(load(s,{task:'测试界面'}).usage.bytes,0)
 assert.ok(load(s,{task:'菜单',budget:2}).deferred.length)
 const a=load(s,{task:'菜单',budget:5000})
 assert.ok(a.notes.interface)
 assert.equal(load(s,{task:'菜单'}).usage.bytes,0)
 assert.ok(load(s,{task:'菜单',refresh:true,budget:5000}).usage.bytes)
 assert.ok(load(s,{expand:['story'],budget:5000}).notes.story)
 assert.throws(()=>load(s,{expand:['../story']}))
 assert.deepEqual(s.reviews,[])
})
test('专业任务继承输入，不代替真人验收，不产生审查',()=>{
 const {state:s,context}=example()
 const add=domain=>transition(s,{action:'plan',revision:1,tasks:[{...s.tasks[0],manual:true,id:'T02',domain}]},context)
 assert.ok(!add('visual').allow)
 const r=add('copy')
 assert.ok(r.allow,r.reasons.join())
 assert.equal(nextQuestion(r.state,'T02'),null)
 assert.equal(r.state.tasks[1].manual,true)
 assert.deepEqual(r.state.reviews,[])
})

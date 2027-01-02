import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {direction,craftPlan,scopePlan,compareChoices,auditRun,auditUI,auditStory,studio} from './studio.mjs'
import {project} from './project.mjs'

for(const genre of ['二次元RPG','科幻RPG','开放世界','黑暗幻想','机甲','军事射击','悬疑推理','文字冒险','Roguelike','末日生存','治愈休闲','艺术独立','卡牌','剧情冒险','钓鱼','经营','解谜','策略','动作','RPG']){
  test('类型方向 '+genre,()=>{
    const d=direction({genre})
    for(const k of ['mechanics','visual','interaction','story']){
      assert.equal(d.basis[k],genre)
      assert.ok(d[k].length>5)
    }
    assert.ok(d.probe)
  })
}
test('混合玩法、气质、双端输入与关闭剧情',()=>{
  const p={genre:'治愈钓鱼',platform:'手机端',input:'手柄',story:false}
  const {direction:d,checks}=craftPlan(p)
  assert.equal(d.basis.mechanics,'钓鱼')
  assert.equal(d.basis.visual,'治愈休闲')
  assert.equal(d.story,null)
  assert.equal(d.controls.length,2)
  assert.match(d.probe,/放线/)
  assert.equal(checks.length,9)
  assert.equal(craftPlan({}).checks.length,10)
  assert.equal(direction({genre:'肉鸽卡牌'}).basis.story,'Roguelike')
})
test('不从排除项推断类型，保留用户指定方向和未知类型回退',()=>{
  const d=direction({scope:'不要卡牌，不做剧情',visual:'纸雕剪影'})
  assert.equal(d.visual,'纸雕剪影')
  assert.equal(d.story,null)
  assert.equal(d.basis.mechanics,'通用')
  const a=direction({genre:'机甲',routes:{story:'悬疑推理'},primary:'动作'})
  assert.equal(a.basis.story,'悬疑推理')
  assert.equal(a.basis.mechanics,'动作')
})
const features=[
  {id:'A',tier:'必要',cost:3,value:4,deps:['B']},
  {id:'B',tier:'可选',cost:1,value:2},
  {id:'C',tier:'增强',cost:3,value:5},
  {id:'D',tier:'增强',cost:2,value:1,experiment:true},
  {id:'E',tier:'可选',cost:1,value:4,deps:['C']}
]
test('必要依赖、实验优先与预算缺口',()=>{
  const p=scopePlan(features,6)
  assert.deepEqual(p.chosen,['B','A','D'])
  assert.equal(p.minimum,4)
  assert.equal(p.later[1].reason,'依赖暂缓')
  assert.equal(scopePlan(features,2).shortfall,2)
  assert.throws(()=>scopePlan([{...features[0],deps:['A']}],1),/循环/)
  assert.throws(()=>scopePlan(features,-1))
})
test('收益比较仅判断样本中的支配与同分',()=>{
  assert.deepEqual(compareChoices([{a:1,b:2},{a:3,b:3}]).dominated,[{weaker:'a',stronger:'b'}])
  assert.deepEqual(compareChoices([{a:1,b:2},{a:3,b:1}]).dominated,[])
  assert.ok(compareChoices([{a:1,b:1},{a:2,b:2}]).flat)
  assert.throws(()=>compareChoices([{a:1,b:2},{b:2}]))
})
test('运行报告拒绝乱序、缺样本、遗漏错误记录与响应超时',()=>{
  const r={device:'mobile',flow:['start','play','end','start'],events:['start','play','move','end','start'],errors:[],fps:60,frames:[16,12,15],inputMs:30,maxInputMs:40}
  assert.ok(auditRun(r).ok)
  assert.equal(auditRun(r).p95,16)
  for(const bad of [{events:['start','end','play','start']},{frames:[]},{frames:[30]},{errors:undefined},{errors:['error']},{inputMs:45}])
    assert.equal(auditRun({...r,...bad}).ok,false)
})
test('文字对比、触控与手柄焦点、控件安全区',()=>{
  const s={id:'small',width:320,height:500,x:10,y:40,w:50,h:50}
  const p={screens:[s],inputs:['touch'],states:['默认','按下','禁用'],foreground:'#ffffff',background:'#000000',minContrast:4,minTarget:40}
  assert.deepEqual(auditUI(p),{ok:true,errors:[],ratio:21})
  for(const bad of [{foreground:'#111111'},{inputs:['gamepad']},{inputs:['mouse']},{screens:[{...s,x:290}]},{screens:[{...s,w:20}]}])
    assert.equal(auditUI({...p,...bad}).ok,false)
})
test('路径分离、信息释放、奖励、选择后果和重复台词',()=>{
  const a={id:'A',gives:['证词'],promises:['信封'],speaker:'甲',line:'笔呢？'}
  const b={id:'B',needs:['证词'],resolves:['信封'],choice:'质疑',consequence:'信任下降',reward:0,actualReward:0}
  assert.ok(auditStory([a,b]).ok)
  assert.equal(auditStory([b]).errors.length,2)
  assert.equal(auditStory([a]).ok,false)
  assert.equal(auditStory([a,{...b,actualReward:2,consequence:'',speaker:'甲',line:'笔呢？'}]).errors.length,3)
  assert.equal(auditStory([{id:'A',needs:'证词'}]).ok,false)
})
test('1.3 项目迁移后建议只读、正式访谈优先，保留原有转段记录',t=>{
  const root=fs.mkdtempSync(path.join(process.env.MAKEGAME_TEST_ROOT||tmpdir(),'mg-craft-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const p=project(root)
  p.init({name:'demo',owner:'host',lead:'lead',game:'1'})
  const {state,build}=p.status()
  state.skill='1.3.0'
  state.sessions.project={answers:{genre:'卡牌'}}
  state.crossings=[{from:'M1',to:'M2'}]
  fs.writeFileSync(path.join(root,'.makegame/state.json'),JSON.stringify(state))
  const e={action:'migrate',revision:0,build,userRef:'user',reason:'升级'}
  p.migrate(e,{actor:'lead',owner:'host',verifiedUserRefs:['user'],confirmation:{...e,role:'user',ref:'user'}})
  const app=studio(root)
  const before=p.status().state
  const r=app.review({craft:{project:{genre:'机甲'},features,budget:6}})
  assert.equal(r.direction.basis.mechanics,'卡牌')
  assert.equal(r.production.scope.used,6)
  assert.equal(app.review().production,undefined)
  assert.deepEqual(p.status().state,before)
  assert.deepEqual(before.crossings,state.crossings)
})

test('科幻推理在窄屏保留证据，已有指定交互优先',()=>{
  const p={genre:'科幻悬疑推理',platform:'手机'}
  const d=direction(p)
  assert.equal(d.basis.visual,'科幻RPG')
  assert.equal(d.basis.mechanics,'悬疑推理')
  assert.match(d.interaction,/窄屏/)
  assert.equal(direction({...p,interaction:'并排平铺'}).interaction,'并排平铺')
})

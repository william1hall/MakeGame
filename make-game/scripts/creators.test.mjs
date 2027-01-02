import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {creatorMethods,matchCreators} from './creators.mjs'
import {project} from './project.mjs'
import {studio} from './studio.mjs'
import {example} from './examples.mjs'

test('全部类型有界面与叙事匹配，13 位创作者的 15 个领域方法均可读取',async()=>{
  const keys=new Set(),areas=new Set()
  for(const genre of ['二次元RPG','科幻RPG','开放世界','黑暗幻想','机甲','军事射击','悬疑推理','文字冒险','Roguelike','末日生存','治愈休闲','艺术独立','卡牌','剧情冒险','钓鱼','经营','解谜','策略','动作','RPG']){
    for(const focus of ['ui','story']){
      const list=await creatorMethods({genre},{focus})
      assert.ok(list.length&&list.length<=2)
      for(const item of list){
        keys.add(item.key)
        areas.add(item.key+item.area)
        assert.equal(item.area,focus)
        assert.match(item.title,/《.+》/)
        for(const k of ['实施','边界','原创','验证'])assert.ok(item.method.includes(k))
        assert.doesNotMatch(item.method,/## |https:/)
      }
    }
  }
  assert.equal(keys.size,13)
  assert.equal(areas.size,15)
})
test('同项目按当前任务排序，混合领域默认各取一条',async()=>{
  const p={genre:'黑暗幻想 Roguelike'}
  for(const [task,key] of [['战斗HUD','yamamura'],['重试条件对白','kasavin'],['遗迹环境叙事','miyazaki'],['道德困境剧情','yoko']])
    assert.equal(matchCreators(p,{task})[0].key,key)
  assert.deepEqual(matchCreators(p,{task:'战斗HUD与失败对白'}).map(x=>x.key),['yamamura','kasavin'])
  assert.equal(matchCreators(p,{focus:'both',limit:99}).length,3)
  assert.ok(matchCreators(p,{focus:'ui',limit:1}).length===1)
  assert.throws(()=>matchCreators(p,{limit:-1}))
})
test('非设计任务、无剧情、零预算与未知方向跳过',async()=>{
  for(const [project,options] of [[{genre:'机甲'},{task:'修复 build 配置'}],[{genre:'RPG',story:false},{task:'对白'}],[{genre:'卡牌'},{focus:'ui',limit:0}],[{},{focus:'story'}]])
    assert.deepEqual(await creatorMethods(project,options),[])
  assert.equal(matchCreators({},{task:'治愈休闲界面'})[0].key,'chen')
})
test('1.4 迁移后按任务读取，不写入历史或自动派单',async t=>{
  const root=fs.mkdtempSync(path.join(process.env.MAKEGAME_TEST_ROOT||tmpdir(),'mg-methods-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const p=project(root)
  p.init({name:'demo',owner:'demo',lead:'main',game:'0.1'})
  const {state,build}=p.status()
  Object.assign(state,example().state,{skill:'1.4.0'})
  state.tasks[0].title='设计界面'
  state.sessions.project.answers.genre='治愈休闲'
  fs.writeFileSync(path.join(root,'.makegame/state.json'),JSON.stringify(state))
  const e={action:'migrate',revision:state.revision,build,userRef:'user',reason:'升级'}
  p.migrate(e,{actor:'main',owner:'demo',verifiedUserRefs:['user'],confirmation:{...e,role:'user',ref:'user'}})
  const app=studio(root),before=p.status().state
  assert.equal(app.review().creators,undefined)
  assert.equal((await app.creators({taskId:'T01',project:{genre:'机甲'}}))[0].key,'chen')
  await assert.rejects(app.creators({taskId:'bad'}))
  assert.deepEqual(p.status().state,before)
})

test('隔离副本只放命中的一份参考，模块导入、工程任务和单条加载均正常',async t=>{
  const root=fs.mkdtempSync(path.join(process.env.MAKEGAME_TEST_ROOT||tmpdir(),'mg-lazy-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const dir=path.join(root,'scripts')
  fs.mkdirSync(dir)
  for(const f of ['creators.mjs','direction.mjs','planning.mjs','questions.mjs'])
    fs.copyFileSync(new URL(f,import.meta.url),path.join(dir,f))
  const m=await import(pathToFileURL(path.join(dir,'creators.mjs')))
  const p={genre:'科幻RPG'}
  assert.deepEqual(await m.creatorMethods(p,{task:'修复存档'}),[])
  fs.mkdirSync(path.join(root,'references/creators'),{recursive:true})
  fs.copyFileSync(new URL('../references/creators/yoko.md',import.meta.url),path.join(root,'references/creators/yoko.md'))
  const [card]=await m.creatorMethods(p,{focus:'ui',limit:1})
  assert.equal(card.key,'yoko')
  assert.doesNotMatch(card.method,/叙事异常和操作故障。.*重新理解/s)
  assert.ok(!card.method.includes('## 叙事'))
})

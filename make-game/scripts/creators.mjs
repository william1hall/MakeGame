import {routine} from './planning.mjs'
import {direction} from './direction.mjs'

// Ordered preferences, independently selected for presentation and narrative.
const routes=new Map([
  ['二次元RPG',['hashino'],['takumi','yoko']],
  ['科幻RPG',['yoko','kojima'],['yoko','lake']],
  ['开放世界',['kojima'],['miyazaki','kojima']],
  ['黑暗幻想',['yoko'],['miyazaki','yoko']],
  ['机甲',['yamamura'],['kojima','yoko']],
  ['军事射击',['yamamura','kojima'],['kojima']],
  ['悬疑推理',['hashino','yoko'],['takumi','uchikoshi']],
  ['文字冒险',['yoko'],['kurvitz']],
  ['Roguelike',['hashino','yoko'],['kasavin']],
  ['末日生存',['kojima'],['druckmann']],
  ['治愈休闲',['chen'],['fox']],
  ['艺术独立',['chen','yoko'],['yoko','lake']],
  ['卡牌',['hashino'],['kasavin']],
  ['剧情冒险',['chen','kojima'],['druckmann']],
  ['钓鱼',['chen'],['fox']],
  ['经营',['kojima'],['kasavin']],
  ['解谜',['chen'],['takumi']],
  ['策略',['yamamura'],['uchikoshi']],
  ['动作',['yamamura'],['kasavin']],
  ['RPG',['yoko'],['druckmann']]
].map(([genre,ui,story])=>[genre,{ui,story}]))
const signals={
  ui:[[/战斗|仪表|hud|警告|过热/i,'yamamura'],[/扫描|设备|数据可视化/,'kojima'],[/地标|环境引导|柔和/,'chen'],[/网格|留白/,'yoko'],[/菜单动效|非对称/,'hashino']],
  story:[[/环境叙事|遗迹|物品叙事/,'miyazaki'],[/失败|重试|条件对白|行为记忆/,'kasavin'],[/时间线|分支/,'uchikoshi'],[/证词|线索|伏笔/,'takumi'],[/内心|声部/,'kurvitz'],[/潜台词|关系/,'druckmann'],[/幽默|笑点/,'fox'],[/多视角|道德困境/,'yoko'],[/跨媒介|超现实/,'lake'],[/世界观|通讯/,'kojima']]
}
export function matchCreators(project={}, {focus='auto',task='',limit=2}={}){
  if(!Number.isInteger(limit)||limit<0||!['auto','ui','story','play','both'].includes(focus))throw Error('无效参考领域或数量')
  if(!limit||focus==='auto'&&routine(task))return []
  const d=direction(project)
  const local=direction({genre:task}).matches.filter(g=>g!=='通用')
  const ui=focus==='ui'||focus==='both'||focus==='auto'&&/界面|交互|视觉|美术|菜单|仪表|警告|布局|配色|按钮|HUD|(?<![a-z])(?:UI|UX)(?![a-z])/i.test(task)
  const story=d.story!==null&&(focus==='story'||focus==='both'||focus==='auto'&&/剧情|叙事|对白|对话|文案|世界观|编剧|台词|故事|角色塑造|伏笔|分支|时间线|潜台词|线索|证词|声部|幽默|跨媒介|多视角/.test(task))
  function rank(area,base){
    const pool=new Map()
    const add=(key,reason)=>{if(!pool.has(key))pool.set(key,{key,area,reason})}
    for(const [re,key] of signals[area]){
      const hit=String(task).match(re)
      if(hit)add(key,hit[0])
    }
    const genres=[...new Set([base,...local,...d.matches])]
    for(const i of [0,1])for(const genre of genres){
      const key=routes.get(genre)?.[area][i]
      if(key)add(key,genre)
    }
    return [...pool.values()]
  }
  const lists=[ui?rank('ui',d.basis.visual):[],story?rank('story',d.basis.story):[]]
  if(focus==='play'||focus==='auto'&&/玩法|关卡|新手|教学|机制设计|立项/.test(task)){
    const hint=task+' '+d.matches.join(' ')
    const key=/新手|教学|平台跳跃|引导/.test(hint)?'miyamoto':/多路径|潜入|开放世界|RPG/.test(hint)?'spector':'meier'
    lists.push([{key,area:'play',reason:task||d.matches[0]}])
  }
  const selected=[]
  for(let i=0;i<Math.max(...lists.map(l=>l.length));i++)for(const list of lists){
    const item=list[i]
    if(item&&selected.length<Math.min(limit,3))selected.push(item)
  }
  return selected
}

// Only internally selected identifiers reach the filesystem.
export async function creatorMethods(project,options){
  const picks=matchCreators(project,options)
  if(!picks.length)return []
  const {readFile}=await import('node:fs/promises')
  const cache=new Map()
  return Promise.all(picks.map(async item=>{
    const {key,area}=item
    const file='references/creators/'+key+'.md'
    if(!cache.has(key))cache.set(key,readFile(new URL('../'+file,import.meta.url),'utf8'))
    return unpack(item,await cache.get(key))
  }))
}
export function unpack(item,data){
    const {key,area}=item
    const file='references/creators/'+key+'.md'
    const [heading,...sections]=data.replaceAll('\r','').split('\n## ')
    const part=sections.find(s=>s.startsWith(area==='play'?'玩法\n':area==='ui'?'界面\n':'叙事\n'))
    if(!part)throw Error('缺少参考方法 '+key+' '+area)
    return {...item,file,title:heading.slice(2).trim(),method:part.split('[作品关联来源]')[0].trim()}
}

import {text} from './planning.mjs'

// One route per decision, no names or imitation targets in generated directions.
const routes=[
 ['二次元RPG',/二次元|动漫风|anime/i,'换位连携，预览下一位队友的收益','角色轮廓与偏轴标题，强调色留给当前指令','轮盘切换，确认前预览连携','队友持不同证词，用行动改变立场','换队后能预判连携对象'],
 ['科幻RPG',/科幻|太空|赛博|sci.fi/i,'用受限能源交换扫描信息和通行能力','低饱和仪器网格，读数区用实底','扫描叠层按需展开，标出能耗','同一事件给出设备记录与人物记忆的分歧','能分辨已知数据与猜测'],
 ['开放世界',/开放世界|open.world/i,'看地标选路线，用发现解锁捷径','远景剪影分层，弱化常驻标记','短按定位，离开地图保留朝向','沿路径散布互证的遗迹和物件','关闭指引仍能找到下一个地标'],
 ['黑暗幻想',/黑暗幻想|黑暗奇幻|暗黑奇幻|dark.fantasy/i,'深入险地或带资源撤退','暗部留层次，危险靠亮边和形状提示','靠近再显示动作与代价','用破损器具和禁忌习俗暗示历史','暗处仍能读出危险和退路'],
 ['机甲',/机甲|机战|mecha/i,'部件重量、散热与机动互相制约','分区仪表与等宽数字，过热用刻度加警示色','换装并排比较，战斗只留临界参数','维修记录反映阵营代价','能从温度和机动推断换装代价'],
 ['军事射击',/军事射击|战术射击|射击|shooter/i,'在暴露风险与射击窗口间取舍','压低背景纹理，威胁方向优先于装备细节','瞄准时收拢信息，受击指向来源','短通讯随目标改变，交火中不播长对白','不打开菜单也能判断威胁方向'],
 ['悬疑推理',/推理|悬疑|侦探|detective/i,'对照证词，提交能排除假设的证据','留白证物板，关键差异用形状和字重标出','并排核对，允许撤回推断','先放可见线索，再以信息差回收伏笔','揭晓前可从已见证据推出结论'],
 ['文字冒险',/文字冒险|视觉小说|互动小说|visual novel/i,'选立场改变后续可用信息','限制行宽，区分叙述、对白和内心声部','逐句推进，回看历史，跳读停在选择','用语气暴露欲望，让选择产生回声','回看不会重复触发选择结果'],
 ['Roguelike',/rogue|肉鸽|肉鸽莱克|随机地牢/i,'随机局势下组合能力，失败后尝试新路线','构筑标签固定位置，稀有度兼用图形','奖励并排比较，展示与现有能力的联动','记住失败原因，重逢时改变一句回应','重开清空局内状态并保留约定记忆'],
 ['末日生存',/末日|废土|生存|survival/i,'在补给消耗与搜寻距离之间抉择','磨损边框配干净读数，突出短缺','操作前预览消耗及剩余生存时间','让一次分配物资改变同伴信任','短缺时仍能识别至少一个应对办法'],
 ['治愈休闲',/治愈|休闲|温馨|舒缓|cozy/i,'短操作引起可见环境变化，随时停下','柔和明暗分区，圆润轮廓，提示避开景物','轻触即反馈，允许撤回或无损重试','让小角色用幽默回应玩家习惯','无倒计时也愿意再尝试一次'],
 ['艺术独立',/艺术独立|艺术向|实验艺术|art game/i,'重复一个动作，逐次改变它的意义','限制色域，用负空间和形状变化引导','以场景变化显露可操作点','同一意象跨声音与画面重现并变义','首次接触能独自发现可用动作'],
 ['卡牌',/卡牌|牌组|构筑牌|deck.?build/i,'在手牌、费用和下一回合之间取舍','卡面统一费用锚点和效果层级','选牌预览目标与结算顺序，可取消','牌面短句随组合或战绩变化','结算顺序符合预览且牌实例守恒'],
 ['剧情冒险',/剧情冒险|叙事冒险|剧情向|story.driven/i,'探索细节影响下一次关系选择','人物与环境为焦点，字幕避开表情与交互点','调查后返回原焦点，过场可回顾','用动作、停顿与潜台词推动关系','选择后可察觉关系变化'],
 ['钓鱼',/钓鱼|垂钓|fishing/i,'根据鱼的挣扎收放线，在脱钩与断线间控制张力','水面留白，用浮漂轮廓和线弧表达张力','按住收线，松开放线，临界点加形状或声音提示','以渔获和水域变化留下游玩记忆','静音时仍能判断何时放线'],
 ['经营',/经营|建造|工厂|种田|management/i,'调整投入与产出，找出瓶颈再扩建','产线网格与趋势条，短缺叠加符号','先预览资源差额，再提交批量操作','居民反应体现供给变化','能追溯停产原因且不会重复扣料'],
 ['解谜',/解谜|益智|puzzle/i,'观察规律，低成本试错，再组合已有规则','用轮廓分组，留白隔开无关信息','试放可撤销，提示按层揭示','用谜题解法揭示世界运行规律','撤销能回到原状态且提示不泄底'],
 ['策略',/策略|战棋|塔防|桌游|strategy/i,'用有限行动点争取位置或未来收益','网格分区，区分可达范围与敌方威胁','预览行动次序与影响范围后确认','战报呈现决策后果','同一局面至少有两种可解释的方案'],
 ['动作',/动作|格斗|平台跳跃|action/i,'读前摇，选择闪避或反击时机','高辨识剪影，危险区域留足明暗差','输入缓冲与取消窗口可验证，命中即时反馈','把背景信息留在战斗间歇','不同帧率下判定窗口一致'],
 ['RPG',/角色扮演|rpg/i,'用能力成长解锁处理冲突的新方法','角色与属性分层，强化前后并排比较','展示装备差值与限制','人物动机驱动任务，选择改变关系','成长带来新选择而非仅提高数值']
]
const fallback=['通用',null,'用一次有代价的行动改变下一次可选动作','先做明暗和轮廓原型，突出操作对象','预览行动，反馈结果，提供恢复路径','仅在有叙事目标时让世界回应行动','玩家能解释操作、结果和下一次打算']
const axes=['mechanics','visual','interaction','story']
const detect=v=>routes.filter(([name,re])=>name===v||re.test(v))
const positive=v=>String(v??'').replace(/(?:不要|不做|不含|排除|去掉|避免|不是|不采用)[^，。；、,\n]*/g,'')
export function direction(p={}){
  const genre=positive(p.genre), loop=positive(p.loop), context=positive([p.experience,p.scope].join('，'))
  const hits=[...new Set([...detect(genre),...detect(loop),...detect(context)])]
  const primary=detect(positive(p.primary))[0]
  const lead=primary??hits[0]??fallback
  const concrete=r=>!['二次元RPG','科幻RPG','黑暗幻想','治愈休闲','艺术独立','RPG','开放世界','Roguelike'].includes(r[0])
  const play=primary??detect(loop).find(concrete)??hits.find(concrete)??lead
  const look=detect(positive(p.tone))[0]??detect(genre)[0]??detect(context)[0]??lead
  const story=hits.find(r=>['悬疑推理','文字冒险','剧情冒险','Roguelike'].includes(r[0]))??look
  const result={mode:'建议',matches:[...new Set([lead,...hits].map(r=>r[0]))],basis:{},probe:play[6]}
  for(const [i,key] of axes.entries()){
    const chosen=[play,look,play,story][i]
    const route=routes.find(r=>r[0]===p.routes?.[key])??chosen
    const off=key==='story'&&(p.story===false||p.story==='关闭'||!text(p.story)&&/无剧情|不做剧情|无叙事|不要剧情|纯玩法/.test([p.genre,p.scope,p.experience,p.loop].join()))
    result[key]=off?null:text(p[key])?p[key]:route[i+2]
    result.basis[key]=off?'关闭':text(p[key])?'指定':route[0]
    if(key==='mechanics')result.probe=text(p[key])?(p.proof||fallback[6]):route[6]
  }
  const input=[p.input,p.platform].join(' ')
  result.controls=[]
  if(/移动|手机|触|安卓|android|ios/i.test(input)){
    result.controls.push('触控检查安全区、手指遮挡与误触，禁用仅悬停提示')
    if(!text(p.interaction)&&/并排/.test(result.interaction))
      result.interaction=result.interaction.replace('并排','窄屏固定一项、切换另一项，宽屏并排')
  }
  if(/手柄|主机|gamepad/i.test(input))result.controls.push('手柄检查焦点可达、返回与弹窗关闭后焦点恢复')
  if(/键|鼠|桌面|windows|pc/i.test(input))result.controls.push('键鼠检查快捷键、悬停与键盘替代路径')
  if(!result.controls.length)result.controls.push('在目标设备验证主要操作与取消路径')
  return result
}

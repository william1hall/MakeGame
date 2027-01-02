# 立项与人工决定

用于新游戏核心访谈后、正式分案前。已有项目仅在用户要求重新定位或核心体验、循环变化时重评。主制作人直接完成，不开新 M 或额外 Agent。

## 交给用户的一页

1. 一句话写明目标玩家、反复做的决定、可感知回报。先按玩家动作、信息限制、失败成本与成长循环找相似作品，再看题材和审美。避免仅因同画风判断玩法相似。
2. 对比 3～5 款作品，优先玩法最接近者，补一款能解决关键难题的跨类型作品。有条件查实际玩法、官方资料或可信访谈，写明作品、团队或设计者、具体做法、出处、本作借鉴点和不采用的部分。无可靠依据标待核实，归属不明就不指定个人。资料不足少列，不凑数。不要复制独特表达。
3. 分清通用机制、借鉴改良、组合创新、原创机制候选。移除差异，比较玩家看到什么信息、承担什么风险、会改选什么。只有换皮的地方直说。设计一个可证伪的对照实验。不能证明全行业首创。
4. 给出最贵或最不确定的环节、预算依据、最小原型、成功观察、止损条件和建议。控制在一屏，完整来源按需展开。用户只判断一次方向，具体制作另行授权。

## 代码路径

只读咨询用 [positioning(report)](../scripts/position.mjs)。AI 提供已调查的候选，代码按玩法优先和维度覆盖筛选最多五款，不自带联网搜索。输入如下。

- audience、promise、risk、cost、prototype、success、stop、recommendation 必填，各不超过 100 字。可加 genre、tone、limits。少于三款或缺玩法参照须用 limits 说明局限。
- references 最多 12 项，含 game、team（可省）、axis（玩法/操作/成长/视听/叙事/规模）、lesson、difference、source。出处不明用“待核实”。
- ideas 一到五项，含 kind（上述四类）、rule、without。组合和原创候选须有 decision、test，否则降为差异待证。

获准建档的新作传 newProduct:true。提交 propose 事件附 report，先看 app.pitch() 的 report 和 warnings。再用 app.askPosition() 或宿主单题原生卡片展示 decisions；同一题不双发。中断后核对原回执和 proposal，再决定是否恢复。用户回复后将实际选项映射为 decisions 中的完整文字，提交 position，含 proposal、decision、userRef 和最新 revision。宿主独立核实原题、方案版本和回复。仅第一项表示认可，自由修改意见按待调整处理。改向后提交新方案。只读会话保留结论和来源，建档后按授权同步，禁止重复要求已给出的决定。

关键体验或循环变化后重新核对方案，获认可的 genre、tone 可用于创作建议。定位记录不得替代开发授权、验收或转段确认。

## 统一决策与基准

新建 newProduct 项目的 report.baseline 必填，每项最多 100 字。mechanics 为玩法原则，visual 为美术方向，interaction 为 UI 与输入，audio 为声音，story 为叙事（可填关闭），technology 为技术路线及可行性，business 为商业模式，exclude 与 later 为禁止与暂缓项，similarity 和 adaptation 写最相似的独特表达与规避方法，creator 写匹配的创作者与可用方法或不适用理由。与 experience、loop、定位单和样本共同形成基准，合并展示后一次确认。参考只借鉴方法，另做角色、资产、剧情和界面。旧项目沿用原决定。用户明确改向才用 redirect 附 reason、userRef，收回在外任务后重评，旧决定可从历史追溯。宿主在执行和审查时持续核验定位 ref。

[authority](../scripts/authority.mjs) 给出 L1 用户、L2 专业和 L3 自动处理的字段。resolve(key,{user,confirmed,spec,professional,reference,fallback}) 按此顺序取首个有效值。user 只填已核实的最新明确指令，同级多值用数组。conflict 表示存在不同值，ask 时单题确认。不得用建议替换安全、授权、可行性检查。普通任务可用 domain 指定 L2/L3 键，继承系统、输出和验收依据，保留 manual 与实际验证要求。L3 由宿主执行对应函数或测试，调用失败保留未验证。

[knowledge](../scripts/knowledge.mjs) 接受 taskId 或 task，creators:true 在同一预算内最多追加两条方法，expand 可指定领域数组，budget 默认 1600、最多 12000 个正文字符。deferred 项需增大预算或拆开处理。同一 studio 实例去重，换上下文用 refresh:true 或新实例。usage 统计本次及累计资料文件读取字节和结果 JSON 字符（不含统计字段、项目状态、其他接口和模型费用）。

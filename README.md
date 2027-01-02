# MakeGame

**用中文和 AI 一起做游戏，从第一次讨论「哪里好玩」到交付一个能试玩、能验证、能继续迭代的版本。**

你可以带着一句想法来，也可以从一个做到一半的游戏项目开始。MakeGame 是一套给 AI 编程助手使用的游戏开发 Skill。你负责创作方向、关键取舍和试玩感受，AI 负责整理方案、拆任务、按授权实现、跑测试和记录进度。

[一句话安装](#一句话安装) · [第一次使用](#第一次使用) · [开发与交付](#开发与交付) · [运行边界](#运行边界)

## 从立项到交付，哪些事需要你决定

- **创作基准只确认一次。** 把目标玩家、核心乐趣、相似作品、差异化实验、画面、声音、技术成本和暂缓内容放在一起判断。改动核心方向时再重评。
- **把专业细节交给 AI。** 你决定核心玩法、美术方向、商业模式和最终体验。AI 在授权内处理实现、数值、交互细节和测试。已有决定优先于参考作品和默认建议。
- **按任务取资料。** 写对白时取叙事方法，修复按钮时沿用已定交互。重复资料在同一会话实例中去重，复杂任务可按需展开并查看读取量。
- **集中审查。** 阶段内自检和修复，确认转段后按需专项审查，再由独立 Agent 总审。重大风险可提前处理。

## v1.6.1 能帮你验证什么

| 开发问题 | 可以尝试的做法 |
| --- | --- |
| 为什么玩家总选同一招？ | 对照资源紧张与宽裕两种局面，计算哪套策略占优、何时断供、多久达标。 |
| 新玩家真的学会了吗？ | 在安全场景学一个动作，换布局、撤提示，观察能否独立完成。 |
| 战斗画面漂亮却看不清？ | 缩小去色检查剪影，逐帧核对预警、特效遮挡和实际命中时间。 |
| 静音会漏掉危险吗？ | 检查关键音效优先级、并发遮蔽、切场残留和非声音替代提示。 |
| 打击感弱，应该先改什么？ | 先分清输入延迟和命中反馈，再单独调整一个变量，对照试玩记录。 |
| 编辑器正常，打包后出错？ | 根据 Unity、Godot、Unreal 或网页项目给出复现路径，结合实际构建记录排查。 |

[实测接口和可运行参数](make-game/references/practice.md) · [创作基准](make-game/references/positioning.md)

## 从一个想法开始

> 我想做一家深夜旅馆。客人里有些不是人，但我又急着付房租。

MakeGame 会先帮你抓住一个值得试玩的决定。比如，**当一个明显可疑的客人愿意付三倍房费时，你会开门吗？**

| 你关心的问题 | 这轮可以拿到的结果 |
| --- | --- |
| 它像哪些游戏？ | 一张定位单，列出类似作品、可借鉴的机制、各自的差别和资料来源。证据不足的地方会标出来。 |
| 有什么独特之处？ | 把识别异常、经营压力和两者结合后的选择分开分析。移除房租压力再试玩，看玩家是否还会冒险。 |
| 第一版做多大？ | 先做一间前台、三次入住和一次房租结算。旅馆装修、多楼层和长剧情可以等手感验证后再加。 |
| 它怎么变成具体任务？ | 例如给入住结算写一条验收条件。同一客人重复点击确认或读档回来，房费只能到账一次。 |
| 怎么知道值得继续？ | 在相同线索下改变现金余量，观察玩家是否改变决策。始终拒绝就先调整风险和回报，再决定要不要扩充客人。 |

这是一个示例。你可以接受方向、保留题材重做玩法，或要求重新定位。**认可一个创意不会自动授权 AI 修改你的文件。**

## 能帮你解决什么

- **想法还不完整**　每轮只讨论一个影响当前开发的决定。能点选时使用宿主原生问题卡片，也可以回复字母或自由描述。常规技术细节从已有规则和任务范围推导。
- **担心做得太像别的游戏**　主制作人先比较同类作品，再区分通用机制、借鉴改良、组合创新和原创候选。把真正改变玩家决策的差异交给你判断。
- **策划、程序和美术各做各的**　结合玩法、气质与设备选择制作方向。覆盖 20 种类型，支持混合题材。界面和叙事按需参考 13 位创作者及团队的方法，玩法另有 3 组参考，保留本作自己的表达。
- **每改一点就要重新审核**　一个里程碑里可以多次试玩、调手感和修 Bug。你确认准备进入下一阶段后，才集中安排常规独立审查。
- **项目越长，对话越重**　日常默认看当前任务，跨系统修改时再读依赖。历史审查和完整设计稿按需展开。修复和测试任务默认跳过创作者资料。
- **换了会话就得从头解释**　接入项目记录后，阶段、任务、待答问题、测试证据和未收回的工作保存在游戏目录。新会话可以从进度摘要接续。

**适合** 个人开发者、小团队、首次制作可玩原型的人，以及想让多个 AI 助手分阶段协作的项目。已有引擎和项目结构可以继续使用。只想先讨论创意，也可以全程只读。

## 一句话安装

### 直接发给 AI 助手

在支持终端操作的 AI 助手中，复制下面这段话。遇到工具授权提示时，请核对安装来源和写入范围。

```text
请把 https://github.com/william1hall/MakeGame 中的 make-game 技能安装到当前 AI 工具的个人技能目录。先检查同名技能，已有版本时先问我。优先使用本仓库 README 对应的一行安装命令，只安装 make-game，不修改游戏项目。完成后检查 SKILL.md、scripts 和 references，告诉我如何在当前工具中启用。
```

### 一行安装命令

已安装 Node.js（含 npx）和 Git、能访问 GitHub 与 npm 时，展开你的工具，复制一行到**终端**运行。使用 [Vercel Skills](https://github.com/vercel-labs/skills) 安装到当前用户目录。命令会跳过安装确认，已有同名技能可能被覆盖。部分工具共享技能目录，通常只需安装一次。

<details>
<summary>DSH（DeepSeek Harness）</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a universal -g -y --copy
```

DSH 支持读取共享技能目录。这里使用 `-a universal` 安装到 `~/.agents/skills/make-game/`。若该目录已有最新版，可直接使用。新开 DSH 会话，输入 `/make-game` 调用。若未显示，请检查 `SKILL.md` 是否在该目录下，以及 [DSH 技能目录配置](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.zh.md)。

</details>

<details>
<summary>Claude Code</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a claude-code -g -y --copy
```

</details>

<details>
<summary>Cursor</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a cursor -g -y --copy
```

</details>

<details>
<summary>Antigravity</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a antigravity -g -y --copy
```

</details>

<details>
<summary>OpenCode</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a opencode -g -y --copy
```

</details>

<details>
<summary>GitHub Copilot</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a github-copilot -g -y --copy
```

</details>

<details>
<summary>Windsurf</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a windsurf -g -y --copy
```

</details>

<details>
<summary>Gemini CLI</summary>

```sh
npx --yes skills@1.13.1 add william1hall/MakeGame --skill make-game -a gemini-cli -g -y --copy
```

</details>

### Codex 对话框

把下面这一行复制到 **Codex 对话框**，发送即可。

```text
$skill-installer install https://github.com/william1hall/MakeGame/tree/main/make-game
```

安装完成后，重新打开 Codex。在游戏项目里输入 `$make-game`，选中技能后描述你想做的游戏。安装指令使用 [Codex 官方 Skill Installer](https://github.com/openai/skills#installing-a-skill)，需要能访问 GitHub。私有仓库需要相应的读取权限。

<details>
<summary>想手动安装到 Codex？</summary>

在 GitHub 上选择 **Code → Download ZIP**，解压后把整个 [make-game](make-game/) 文件夹放到下面任一位置。保留 `SKILL.md`、`scripts/` 和 `references/` 的相对位置。

| 使用范围 | 安装后入口 |
| --- | --- |
| 当前用户 | `~/.agents/skills/make-game/SKILL.md` |
| 单个项目 | `<项目根目录>/.agents/skills/make-game/SKILL.md` |

如果已装过同名技能，先检查实际加载路径，避免新旧版本同时生效。

</details>

## 第一次使用

**优先使用原生问题卡片。** 每次只问一题。Codex Plan、Antigravity Grill Me 或其他会话提供原生卡片时，直接点选。当前会话无法调用卡片时，回复 A、B、C 或自由输入即可，无需手动切换模式。切换为文字时保留原有选项顺序。具体界面由宿主提供。

安装后重新打开工具或新建会话，在技能列表中查找 `make-game`。下面的 `$make-game` 是 Codex 的调用方式。其他工具可使用各自的技能选择器，或直接说「请使用 make-game 技能」再描述需求。若工具找不到技能，先检查其实际加载目录。能安装技能不代表宿主已支持自动派单或身份核验。

**从零立项**

```text
$make-game 我想做一款只靠声音判断方向的探险游戏。先帮我确定第一段可玩的体验，每次只问一个问题，确认方案前不写代码。
```

**接手已有游戏**

```text
$make-game 先只读检查当前项目，告诉我上次停在哪里、哪些功能有验证证据、哪些还没测，以及下一步能做什么。保留现有任务编号。
```

**暂停与交接**

```text
$make-game 暂停派单，记录未完成任务、授权范围、未验证改动和下一步，整理交接摘要。
```

## 开发与交付

### 一份立项单把方向说清楚

先确认希望玩家反复做什么，再由 AI 提供通常 3～5 款作品的对照、具体借鉴点、本作差异、制作风险和最小实验。由你做方向判断。资料不足时可以少列，并说明局限。作品检索依赖宿主可访问的资料，程序负责整理和校验，无法证明全行业首创。详见 [立项与人工决定](make-game/references/positioning.md)。

### 按制作任务选择专业方法

| 本轮任务 | 可用工具与输出 |
| --- | --- |
| 制作人定范围 | 预算缺口、功能依赖、优先验证项和暂缓理由 |
| 策划调玩法 | 核心循环、策略收益对比、挑战节奏和试玩问题 |
| 工程师排错 | 运行流程、输入响应、帧耗时、存档和重复结算检查 |
| 设计 HUD 和菜单 | 视觉焦点、对比度、控件安全区、触控遮挡和手柄焦点 |
| 编写剧情对白 | 角色动机、伏笔、分支已知信息、重复台词和奖励一致性 |

例如，黑暗幻想肉鸽项目在设计战斗 HUD 时可以参考山村胜及团队的信息优先级，重试对白则可以参考 Greg Kasavin 及团队的行为记忆方法。默认每次最多两条。参考 [创作者与作品目录](make-game/references/creators.md) 和 [研发流程](make-game/references/workflow.md)。

### 让里程碑决定审查节奏

一个 M 阶段对应一个可以展示的成果，包含多项 T 任务。你可以在同一阶段连续反馈。

> 攻击还是偏慢。先对比输入到出招的时间和命中反馈，只改最可能影响手感的一项。

> 我确认 M1 可以收尾，审查通过后进入 M2。

日常修改保留自动检查和必要的试玩。转段时按需选择策划、架构、程序、文案专项，再由一位全新的独立 Agent 总审。末阶段一并检查交付范围。严重问题必须修复，自动返工最多两轮。可能损坏存档、破坏兼容或推翻核心玩法的重大风险提前处理。

自动派单依赖 [宿主审查接口](make-game/references/agents.md)。身份不可核实时标明独立性未验证。无法调用其他 Agent 时可以继续自检，独立总审仍待完成。体验和最终交付由你确认。

### v1.6.0 的上下文开销

同一组 50 个模拟任务，原版完整视图的四个主要字段共 49,338 个 JSON 字符。精简接口的进度摘要为 328 个字符，单任务视图为 689 个字符。两种视图服务不同用途，完整接口仍可调用。这里比较的是返回文本大小，实际 Token、缓存和费用由宿主决定。

未锁定的 v1.5.0 和 v1.6.0 项目可继续使用。旧版锁定、数据结构或规则版本不兼容时先只读核对，按需确认迁移并备份。详见 [接口和版本说明](make-game/references/rules.md)。

## 运行边界

只读访谈和策划无需安装额外依赖。文件适配器与自动化测试在 Node.js 24.14.0 上验证。启用项目记录后，正式状态和交接摘要保存在游戏目录的 `.makegame/`。

安装技能不会给 Codex 添加全局写入拦截器。代码检查作用于通过 [宿主接口](make-game/references/rules.md) 发起的操作。宿主负责核实用户授权、隔离环境和证据来源。无法执行的检查保留为未验证，玩法体验由真人试玩确认。

[技能入口](make-game/SKILL.md) · [研发流程](make-game/references/workflow.md) · [平台与接续](make-game/references/platforms.md) · [测试报告](make-game/references/verification.md)

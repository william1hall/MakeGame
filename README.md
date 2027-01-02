# MakeGame

用中文和 AI 助手一起开发游戏。从一句玩法想法开始，每次只讨论一个关键决定，再把决定整理成可执行的任务和可验证的验收条件。换会话时，可以从项目文件找回上次的进度。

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

**1.2.0 支持原生问题卡片优先。** 每次只问一题。Codex Plan、Antigravity Grill Me 或其他会话提供原生卡片时，直接点选。当前会话无法调用卡片时，回复 A、B、C 或自由输入即可，无需手动切换模式。切换为文字时保留原有选项顺序。具体界面由宿主提供。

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

## 可以做什么

| 研发阶段 | 产出与检查 |
| --- | --- |
| 需求与策划 | 分层访谈、开工图、系统职责、里程碑与任务卡 |
| 开发与协作 | 任务依赖、授权范围、文件冲突、暂停与恢复 |
| 配置与验收 | 配表引用、状态一致性、测试生成、当前构建的验收记录 |
| 项目接续 | 交接摘要、历史快照、未登记改动与过期证据 |

## 从游戏类型到可玩原型（1.4.0）

> $make-game 做一款手机端治愈钓鱼游戏，先验证收线手感。请给出最小可玩范围、界面方向和试玩标准，暂时不写代码。

根据玩法、气质和设备分别推荐机制、视觉、操作与叙事。支持混合类型和关闭剧情。可检查预算依赖、策略收益、运行数据、控件布局、对白与剧情路径。专业判断按任务加载，沿用已有 M 阶段审查。详见 [制作流程](make-game/references/workflow.md)。旧记录先经本人确认迁移并备份。

## 按里程碑集中审查（1.3.0）

M 阶段代表一项可展示、可验收的结果。阶段内可以反复试玩、改手感、调数值和修复问题。日常改动只做必要测试和自检。准备好后，直接告诉主制作人。

> $make-game 我确认 M1 可以收尾，审查通过后进入 M2。

主制作人按实际风险选用策划、架构、程序、文案，可不选。每个岗位合并检查本阶段相关任务。专项通过后，由一个全新 Agent 做阶段总审。最后一阶段合并检查交付范围。体验验收和正式发布决定仍由你负责。

存档损坏、不兼容架构、推翻核心玩法等重大风险提前处理。P0、P1 未关闭不能转段。最多自动返工两轮。无法核验身份时标注“独立性未验证”。没有独立 Agent 时可继续自检，阶段初次总审保持待完成。

使用旧版项目记录时，先核对迁移范围并确认备份。安装 Skill 本身不会启动其他进程。启用自动调度需要宿主接入 [审查接口](make-game/references/agents.md)，也可由主制作人通过宿主工具逐单派发。

## 运行边界

只读访谈和策划无需安装额外依赖。文件适配器与自动化测试在 Node.js 24.14.0 上验证。启用项目记录后，正式状态和交接摘要保存在游戏目录的 `.makegame/`。

安装技能不会给 Codex 添加全局写入拦截器。代码检查作用于通过 [宿主接口](make-game/references/rules.md) 发起的操作。宿主负责核实用户授权、隔离环境和证据来源。无法执行的检查保留为未验证，玩法体验由真人试玩确认。

[技能入口](make-game/SKILL.md) · [研发流程](make-game/references/workflow.md) · [平台与接续](make-game/references/platforms.md) · [测试报告](make-game/references/verification.md)

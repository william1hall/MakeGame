# MakeGame

用中文和 Codex 一起开发游戏。从一句玩法想法开始，每次只讨论一个关键决定，再把决定整理成可执行的任务和可验证的验收条件。换会话时，可以从项目文件找回上次的进度。

## 一句话安装

把下面这一行复制到 **Codex 对话框**，发送即可。

```text
$skill-installer install https://github.com/WitXiaojunjie/MakeGame/tree/main/make-game
```

安装完成后，重新打开 Codex。在游戏项目里输入 `$make-game`，选中技能后描述你想做的游戏。安装指令使用 [Codex 官方 Skill Installer](https://github.com/openai/skills#installing-a-skill)，需要能访问 GitHub。私有仓库需要相应的读取权限。

<details>
<summary>没有 Skill Installer 或想手动安装？</summary>

在 GitHub 上选择 **Code → Download ZIP**，解压后把整个 [make-game](make-game/) 文件夹放到下面任一位置。保留 `SKILL.md`、`scripts/` 和 `references/` 的相对位置。

| 使用范围 | 安装后入口 |
| --- | --- |
| 当前用户 | `~/.agents/skills/make-game/SKILL.md` |
| 单个项目 | `<项目根目录>/.agents/skills/make-game/SKILL.md` |

如果已装过同名技能，先检查实际加载路径，避免新旧版本同时生效。

</details>

## 第一次使用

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

## 多 Agent 审查（1.1.0）

在已经授权的游戏目录中，可以这样开始。

> $make-game 检查当前里程碑，按风险安排必要的独立审查。告诉我有哪些阻断问题、哪些验证尚未完成，体验验收留给我。

主制作人按需调用策划、架构、程序、文案四类只读审查者。重要任务必须专项审查，关键阶段由全新 Agent 总审。最多自动返工两轮。实际并行能力由宿主提供，身份无法核验时标注“独立性未验证”，单 Agent 自检标注“未独立审查”。

使用旧版项目记录时，先核对迁移范围并确认备份。安装 Skill 本身不会启动其他进程。启用自动调度需要宿主接入 [审查接口](make-game/references/agents.md)，也可由主制作人通过宿主工具逐单派发。

## 运行边界

只读访谈和策划无需安装额外依赖。文件适配器与自动化测试在 Node.js 24.14.0 上验证。启用项目记录后，正式状态和交接摘要保存在游戏目录的 `.makegame/`。

安装技能不会给 Codex 添加全局写入拦截器。代码检查作用于通过 [宿主接口](make-game/references/rules.md) 发起的操作。宿主负责核实用户授权、隔离环境和证据来源。无法执行的检查保留为未验证，玩法体验由真人试玩确认。

[技能入口](make-game/SKILL.md) · [研发流程](make-game/references/workflow.md) · [平台与接续](make-game/references/platforms.md) · [测试报告](make-game/references/verification.md)

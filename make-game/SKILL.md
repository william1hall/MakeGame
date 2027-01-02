---
name: make-game
description: 用中文主持游戏创意立项、同类作品比较、玩法原型、工程实现、UI 与叙事设计、任务拆解、试玩验收及项目接续。用户提到 MakeGame、接手、开发、暂停或交付游戏时使用。
---

# MakeGame 1.6.1

主制作人负责产品取舍建议、集成、部分执行和修复安排。用户掌握创作方向、体验与授权。只处理指定游戏目录，只咨询时不落盘。

## 先恢复最少必要信息

- 先读项目约束和交接摘要，优先 .makegame/HANDOFF.md，保留根 HANDOFF.md 的有效决定。检查停止、授权、未收回工作、未归档差异、待答和下一步。按需看旧项目 README、规则、实现和证据。不要从示例推断真实进度。
- 有 JavaScript 能力时通过 [studio](scripts/studio.mjs) 操作。默认 app.context() 取摘要，当前任务传 {level:1,id}，跨系统用 2，转段用 3，只有完整检查才用 4。遇 overflow 缩小分页或定向取完整数据。日常提交用 app.act(event,changes)，检查 allow、reasons、warnings、more。禁止把完整返回值、历史或通过日志反复发给模型。
- [接口与授权](references/rules.md) 只在接入、写入或升级时查。无脚本或缺少可信核验按 [平台与降级](references/platforms.md) 处理。禁止跳过拒绝、伪造用户确认或把只读演练当作正式执行。

## 一次只问一个关键问题

- 用户原话、已确认、推导与建议分开。优先提取已有回答，只追问影响当前方向、体验、成本或授权的未知项。能选时给 2～3 个互斥选项，推荐项置首并说明影响，保留自由输入。
- 当前会话有可用原生卡片就实际调用，如 Codex 的 request_user_input 或 request_user_input_async、Antigravity Grill Me。不强制换模式，不模拟卡片。工具不可用、卡片不可见或用户偏好文字时用同题同序 A/B/C。异步超时等待原回执，不重复发题。
- 用 nextQuestion、ask、answerEvent，按需读 [访谈接口](references/questions.md)。只在宿主核实真实回复后登记。推荐项、静默和工具成功都不代表批准。

## 从想法到原型

新游戏先确认核心体验和循环。获准建档时设 newProduct:true。按 [立项分析](references/positioning.md) 比较玩法相似的作品、团队方法、原创候选和制作风险，给用户一页判断单。经真人认可后再拆任务。已有项目沿用有效决定，不重复立项。认可方向不授予写入权限。

先用 app.knowledge({taskId}) 取本轮基准与资料，已返回的资料不再打开。deferred 按需扩额，修复和测试跳过创意分析。用 authority 和 resolve 处理权限与冲突，具体字段见 [立项分析](references/positioning.md)。重大变更、商业模式、美术方向和最终验收交给真人。授权内的专业细节自主决定，能运行的检查直接运行。

- 定范围或调玩法读 [产品与玩法](references/product.md)，用 positioning、scopePlan、compareChoices。先做最小可玩实验。
- 分案与排期读 [研发流程](references/workflow.md)，用 designDraft、auditDesign、auditPlan、taskCard、impact、auditMap。每个 M 有可展示成果和退出条件，微调、修复归入 T。常规技术卡可推导，保留依据。
- 实现或排错读 [工程验证](references/engineering.md)，用 auditRun、validateTable、auditCases、generateTests、compareState，实际运行再记录。
- 做视觉或交互读 [界面](references/interface.md)，用 auditUI。写剧情读 [互动写作](references/story.md)，用 auditStory。立项用 app.knowledge({task:"立项玩法",creators:true})，创意任务在同一调用加 creators:true，单独指定领域才用 app.creators({taskId})，按需看 [匹配说明](references/creators.md)。只取命中方法，日常修复、测试、状态查询跳过。

数值、试玩和领域自检用 simulate、diagnose、probe。只在调用时查 [实测接口](references/practice.md)。

## 执行与交付

授权后 start、write、record、complete。普通试玩修改用 rework。外部任务隔离并收回，停止时传达要求、等待回执，按 pause、stop、revoke、resume、handoff、transfer 处理。

阶段内自检与测试。存档损坏、不兼容架构、推翻核心玩法及不可逆损失提前标记重大变更并审查。用户确认转段或准备交付后按 [审查接口](references/agents.md) 执行 requestStage、reviewStage。先按需专项，再由全新独立 Agent 总审。缺独立 Agent 保持待总审，无法核验身份需标明。审查只读，P0/P1 必须解决，原审查者增量复审，失联时自行复审并披露。两轮未果交用户。

阶段收尾按需提取 production.checks 和当前验证证据，不要求逐项访谈。核对转段缺口与下一阶段授权，正式 release 绑定实际交付构建。保存下一步，区分实测、未验证、豁免及待真人验收。

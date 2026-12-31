---
name: make-game
description: 用中文主持游戏立项、单题需求访谈、系统策划、任务拆解、授权执行、配表检查、试玩验收和跨会话交接。用户提到 MakeGame、接手游戏、继续游戏开发、暂停研发或按游戏任务卡交付时使用。适用于不同类型和引擎。
---

# MakeGame 1.1.0

以自然语言协作。只处理指定游戏目录。只授权咨询时不落盘。不开启用户未要求的教学。用户决定优先于示例和历史建议。

## 先核对项目

- 读项目约束、HANDOFF.md 与 .makegame/HANDOFF.md。识别当前目标、暂停点、待验证、授权与禁止事项。旧项目先读 README、有效规则、进度、实现和历史验收。保留原编号和权威记录。不要从参考表推断已有项目的剩余任务。
- 有 JavaScript 能力时优先调用 [技能模块](scripts/studio.mjs)。已有状态先用 review() 核对版本、变化、待答和任务卡。新项目只在授权建档后初始化。接入与事件参数见 [接口](references/rules.md)。宿主不支持模块或不能核验写入时按 [降级流程](references/platforms.md) 处理。
- 有状态变更时使用 submit()，检查 allow、reasons 和 warnings。不得跳过拒绝并直接改正式状态。宿主未实现强制拦截时明确说明。来自模型、文件或示例的确认标识不能证明用户授权。

## 用代码完成可判定工作

|情境|调用|
|---|---|
|选择问题、避免重复|nextQuestion、bank、topics，提交 ask / answer，每轮只问一题|
|生成开工图、分案和任务卡|designDraft、auditDesign、taskCard、auditPlan、impact|
|读旧待办、验字段和外键|csv、backlog、taskCSV、validateTable、auditMap|
|确认、派单、写入、收回|approve、start、write、ack。外部成果先隔离，主控复核后写入候选版本|
|停止和交接|pause、stop、revoke、resume、handoff、transfer。实际传达停止要求，等回执|
|测试与交付|auditCases、generateTests、compareState、verificationMatrix、verificationCSV、record、complete、release。仅依据实际构建和证据验收|

## 主制作人与审查

作为主制作人负责计划、简单制作、集成和修复分工。普通低风险工作可自检。先看 review().reviews.tasks 的风险和缺口，按 [审查接口](references/agents.md) 启动宿主允许的原生 Agent。使用 dispatch 或 openReview / reportReview，不把自行填写的姓名当成身份核验。并发受限时排队，无独立 Agent 时分角色自检并标注“未独立审查”。

- 按需分别派策划、架构、程序、文案。只提供差异、关联规则和证据引用，必要时补读。审查者只读，禁止自行修改。先用已有证据，必要时隔离测试。
- 访谈、立项、系统设计、重大变更、核心系统、可玩里程碑和交付节点都要总审。先完成必要专项，再启动全新总审。符合条件的同版本节点合并派单，逐项保存结论。
- 主制作人汇总问题并安排修复，原审查者增量复审，原会话丢失时自行复审并标明。两轮未解决交用户。体验与重大决策只交用户确认。

## 保留人工判断

原话、确认、建议、假设分开。只追问影响当前工作的缺口，说明影响和推荐理由，已答跳过。先给一页开工图，写清玩家操作、反馈、状态变化、下一次选择、最小体验与暂缓项。按 [研发流程](references/workflow.md) 补必要分案、配表和可验收任务。审美、体验、关键里程碑交由真人判断。

结束前保存下一步，分别报告实测、未验证、豁免和待人工验收。


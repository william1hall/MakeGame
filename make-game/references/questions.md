# 访谈使用说明

## 从题目到回复

主制作人针对上下文拟定选项。ask 事件可传 options 数组，每项为字符串或 {label, description, recommended}。只标一个推荐项，代码排序后统一分配字母。显式传 [] 表示开放题。省略时平台、资源限制和旧档兼容题提供常用选项，其余题由主制作人结合资料编写。不要为了显示卡片而虚构答案。

- 有写入授权时调用 await app.ask(event)，由 studio 先登记待答题再投递。只读时可直接调用 present(prepareQuestion(event), host)，无需写项目。原生工具不在脚本环境内时，由主制作人直接调用可用工具。
- 宿主提供 askCard(payload) 回调。默认使用单题 questions 数组，每项含 title 和 options。format 为 plan 时生成 Codex Plan 的 header、id、question 和 options；format 为 custom 时把单题及 labels 交给宿主适配。maxOptions 可限制选项数，freeTextCard 表示支持开放题。回调须按当前会话实际权限注册。
- kind 为 text 时发送返回的 text。明确不可用时回调可返回 {unsupported:true}。waiting 表示等待，不重复发卡。回执不确定时先检查投递状态。reply 仅为候选答案，不代表已获得授权。
- 异步回复可用 asyncReply(q, items, receipt) 校验宿主保存的原题回执和题干。宿主应核对真实用户来源、题目版本和答案。按需读取 app.review().pending 后，用 answerEvent(q, 原始回答, userRef, revision) 生成待核验事件，再经 submit 提交。选择题保存语义答案，未列出的字母不推进。
- 恢复时 app.ask() 不重发。原卡片已失效时用 app.ask(undefined,{resume:true}) 重新投递，用户看不到卡片时用 app.ask(undefined,{textOnly:true}) 取原题文字。旧版无选项记录不猜测字母含义。

题目和完成条件统一取自 [问题库](../scripts/questions.mjs)。调用 [nextQuestion](../scripts/planning.mjs) 读取当前范围内第一项未决字段。返回 waiting 时等待该题回答。返回 null 只表示已满足该层输入要求，不会授予执行权。

先提取用户已经明确回答的内容。普通技术任务可按 [接口](rules.md) 传 technical 推导字段，保留来源，不假冒确认。答案只由 answer 记录，建议或延后的非关键项使用 note。项目级、系统级、任务级、变更级按当前任务所需范围展开。类型题按需取一条，不必逐项问完。

动态追问需提供当前需求编号、依据和影响。例如 R03 允许断线重试，R05 限制同一结果只发一次奖励。可以问“断线回来继续原局还是重开一局？”说明它影响结算来源。把关键问题挂在结算系统，避免阻塞无关的界面排版。

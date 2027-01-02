# 多 Agent 接入与交接

通过 [studio](../scripts/studio.mjs) 读写。只有宿主可信端提供 verify、原生调用和回执。宿主不可执行模块时，沿用相同顺序人工记录并披露未强制执行的检查。所有事件都使用最新 revision，拒绝后刷新状态并核对原因。

## 开工与风险

在 plan 中登记任务。重要任务标 important，核心系统完成任务标 core，可玩里程碑标 playable，重大变更标 majorChange，或使用精确 tags 存档损坏风险、不兼容架构、推翻核心玩法、不可逆损失。changes 仅关联访谈。tags 可填如“核心玩法”、字段名。已有 important 和 manual 的真人验收规则仍然有效。

主制作人在立项和系统设计时自动建立项目规则。提交 riskRules，带 reason 和完整 rules 数组。每项包含唯一 id、kind（system、file、field）和 value。系统编号、相对路径或字段名忽略大小写精确匹配。更新后立即重算，允许降低项目风险，不会清除已登记问题或覆盖内置规则。

优先读取 context({level:3})，仅需原始记录时定向取 review().reviews。每项任务的 start、complete、release 为相应动作缺少的检查项。开工时记录 startRisks，写入候选成果后检查实际路径、修改前后文本中的常见字段和通用关键字。文本匹配可能误报或漏报。二进制、引擎专有格式及语义变化需登记文件、系统和 tags，并由主制作人补充判断。风险提示用来选择阶段专项。普通命中不强制派单。

## 转段与派单

纯 M 加整数按数字排序，其他名称按首次登记排序。取消任务不参与。提前登记下一阶段，末阶段登记 releaseIds。读取 context({level:3}).stage 的 from、to、ids、ready、requested 和 gaps。to 为 null 表示准备交付，范围包括最终阶段及 releaseIds。阶段内可以连续开发，重大变更使用 change 在任务开始前单独检查。

确认阶段成果达到退出条件，等待用户表达进入下一阶段或准备交付的意愿。主制作人汇总风险，自主选择 roles，允许空数组。宿主核实完整事件，转段意向不授予额外文件权限。已有 request 时直接接续。计划、需求或外部核对导致范围失效后，重新确认。修复后重新测试并完成任务，再用原单复审。

```js
const app = studio(root, verify, harness)
const {revision,build,stage} = app.context({level:3})
const {from,to,ids} = stage
if (!stage.requested) {
  const r = await app.act({action:'requestStage',revision,build,from,to,ids,roles,userRef})
  if (!r.allow) throw Error(r.reasons.join('、'))
}
const batch = await app.reviewStage()
```

harness.capacity 缺省为 1。harness.run(job) 只读执行并返回结果数组。verify 核对宿主独立保存的调用回执和报告。reviewStage() 只派尚缺的专项，完成后再派一单 stage。没有回调时手动 openReview 取 ids[0] 为 id，专项传 stage 为 true 和单一岗位 nodes，总审用 nodes 为 ['stage']。全新独立 Agent 是初次阶段总审的必要条件。没有独立 Agent 时暂停转段。未核验身份必须如实标注。

每岗优先取任务 reviewRoles，未指定时按标题与标签识别，保留直接依赖、重要与无法判断的任务。手工专项选本岗位覆盖任务的 id。自动派单省略宿主内部快照，总审仍覆盖阶段全体并附专项结论摘要。普通通过简述结论与证据，问题给最小复现和影响。变更范围不清时保守扩大检查。非交付阶段可复用已验收且未受受控改动影响的证据。外部变化先核对，最终交付仍核验当前构建。审查修复后未受影响的专项可沿用，原确认来源必须持续有效。

检查 batch.out 和 waiting。after 是批内依赖，deps 是已通过的审查单编号。失败或依赖不满足时禁止假定完成。调用异常后从 jobs 取回 open 状态原单重试，避免重复派单。宿主没有回调接口时，逐次 submit 发送 openReview（id、nodes、可选 deps），使用返回的 job 调用原生工具，再提交 reportReview（id、job 为审查单编号、results）。不要将项目写权限或 verify 传给审查者。

| nodes | 何时使用 |
| --- | --- |
| change | 重大变更单独提前审查 |
| 策划、架构、程序、文案 | 主制作人按需选择，每岗一单，覆盖阶段范围 |
| stage | 专项通过后一次总审，末阶段同时覆盖交付 |

检查 context({level:3}).stage.gaps 为空再 start 下一阶段首项任务。首次开工记录 crossings，后续构建不重复打开历史转段。末阶段仍需用户确认 release 和当前版本证据。旧节点仅供历史记录与复审。

阶段单中的 direction 是根据已确认答案推导的建议，不得据此推翻明确需求或要求新增玩法。审查者只读，优先复用对应版本证据，额外测试仅在隔离副本运行。无法隔离时要求主制作人补证。报告内容变化后重新核验版本。不得用通过标记代替真人确认。

## 结果与身份

results 每项包含 node、布尔 pass、summary、proof、findings。每个问题使用稳定的 key、level（0 至 3）、detail。复审时 resolved 列出明确关闭的问题编号。宿主 verifiedProofs 含逐项核实的 proof。宿主 reviewReceipt 必须绑定 job 和 build，确认 readOnly 为 true。

- 原生调用使用 mode 为 native、invoked 为 true。可核验时提供 agent、verified 为 true，全新总审另需 fresh 为 true。已知作者或岗位冲突不可降级。
- 已实际调用且身份无法验证时标记 verifiable 为 false。能识别的编号仍应提供。核验失败不可冒充信息缺失。
- 专项无法启动独立 Agent 时由主制作人分角色完成，使用 mode 为 self 和 unavailable 为 true。原审查者失联的增量复审用 originalLost 为 true。交付说明逐单披露独立性。
- 只有非强制或过期的单可 withdrawReview，带 id、job、reason。主制作人按成本决定是否终止，先收回任务并保存已有发现。已发现的严重问题必须登记，不得以撤单代替处理。

## 修复与复审

P0、P1 先修复。P2 默认进入待办，可选择修复。P3 留档。重复发现沿用稳定编号，跨岗位分别保留证据。由主制作人提交 revise，带 id、issue 和 reason，退回修订后仍需原有写入授权。修复并重新测试，openReview 携带 parent（原单编号）和 proof（复测证据），原审查者只复审修改与关联影响。返工两轮仍未解决时交用户，继续返工须有用户明确确认。

arbitrate 记录 id、issue、kind、reason。fact 要有可复现 proof，technical 由主制作人裁决，severity 带 level 并暂取较高严重度。major、experience、exhausted 要有用户确认。裁决不能直接抹去阻断问题。结论、来源、轮次与独立性保存在 .makegame/state.json 中，恢复后先检查 current 和待处理项。

# 多 Agent 接入与交接

通过 [studio](../scripts/studio.mjs) 读写。只有宿主可信端提供 verify、原生调用和回执。宿主不可执行模块时，沿用相同顺序人工记录并披露未强制执行的检查。所有事件都使用最新 revision，拒绝后刷新状态并核对原因。

## 开工与风险

在 plan 中登记任务。重要任务标 important，核心系统完成任务标 core，可玩里程碑标 playable，重大变更标 majorChange 或通过 changes 关联变更访谈。tags 可填如“核心玩法”、字段名。已有 important 和 manual 的真人验收规则仍然有效。

主制作人在立项和系统设计时自动建立项目规则。提交 riskRules，带 reason 和完整 rules 数组。每项包含唯一 id、kind（system、file、field）和 value。系统编号、相对路径或字段名忽略大小写精确匹配。更新后立即重算，允许降低项目风险，不会清除已登记问题或覆盖内置规则。

读取 review().reviews 查看 tasks、jobs、issues。每项任务的 start、complete、release 为相应动作缺少的检查项。开工时记录 startRisks，写入候选成果后检查实际路径、修改前后文本中的常见字段和通用关键字。文本匹配可能误报或漏报。二进制、引擎专有格式及语义变化需登记文件、系统和 tags，并由主制作人补充判断。高风险至少选一个专项岗位。各岗位独立派单，主制作人可追加审查。

## 派单

由主制作人调用 studio(root, verify, harness)。harness.capacity 为可并发数，缺省为 1。harness.run(job) 通过宿主的原生工具启动审查者并返回结果数组。宿主按 job.key 私下保存调用回执与证据，verify 在 reportReview 时独立比对完整报告。不会安装后台服务。

```js
const app = studio(root, verify, harness)
const batch = await app.dispatch([
  {key:'rules',id:'T01',nodes:['策划']},
  {key:'copy',id:'T01',nodes:['文案']},
  {key:'code',id:'T01',nodes:['程序'],after:['rules']}
])
```

检查 batch.out 和 waiting。after 是批内依赖，deps 是已通过的审查单编号。失败或依赖不满足时禁止假定完成。调用异常后从 jobs 取回 open 状态原单重试，避免重复派单。宿主没有回调接口时，逐次 submit 发送 openReview（id、nodes、可选 deps），使用返回的 job 调用原生工具，再提交 reportReview（id、job 为审查单编号、results）。不要将项目写权限或 verify 传给审查者。

| nodes | 何时使用 |
| --- | --- |
| interview、concept、design | 访谈、立项核心循环、系统总案与架构。完成相应准备后在开工前提交，绑定项目计划与需求版本 |
| change | 重大变更开工前，按变更任务登记 |
| 策划、架构、程序、文案 | 每单一个岗位，检查数值规则、数据契约、代码测试、剧情术语等 |
| core、playable、release | 对应核心任务、可玩里程碑与正式交付。交付时覆盖 releaseIds 内全部任务 |

总审必须使用全新 Agent。前置条件均已满足时，同版本节点可合并，例如 ['core','playable','release']。每个节点一项结论。审查者只读，优先复用对应版本证据，额外测试仅在隔离副本运行。无法隔离时要求主制作人补证。报告内容变化后重新核验版本。不得用通过标记代替真人确认。

## 结果与身份

results 每项包含 node、布尔 pass、summary、proof、findings。每个问题使用稳定的 key、level（0 至 3）、detail。复审时 resolved 列出明确关闭的问题编号。宿主 verifiedProofs 含逐项核实的 proof。宿主 reviewReceipt 必须绑定 job 和 build，确认 readOnly 为 true。

- 原生调用使用 mode 为 native、invoked 为 true。可核验时提供 agent、verified 为 true，全新总审另需 fresh 为 true。已知作者或岗位冲突不可降级。
- 已实际调用且身份无法验证时标记 verifiable 为 false。能识别的编号仍应提供。核验失败不可冒充信息缺失。
- 无法启动独立 Agent 时由主制作人分角色完成，使用 mode 为 self 和 unavailable 为 true。原审查者失联的增量复审用 originalLost 为 true。交付说明逐单披露独立性。
- 只有非强制或过期的单可 withdrawReview，带 id、job、reason。主制作人按成本决定是否终止，先收回任务并保存已有发现。已发现的严重问题必须登记，不得以撤单代替处理。

## 修复与复审

P0、P1 先修复。P2 默认进入待办，可选择修复。P3 留档。重复发现沿用稳定编号，跨岗位分别保留证据。由主制作人提交 revise，带 id、issue 和 reason，退回修订后仍需原有写入授权。修复并重新测试，openReview 携带 parent（原单编号）和 proof（复测证据），原审查者只复审修改与关联影响。返工两轮仍未解决时交用户，继续返工须有用户明确确认。

arbitrate 记录 id、issue、kind、reason。fact 要有可复现 proof，technical 由主制作人裁决，severity 带 level 并暂取较高严重度。major、experience、exhausted 要有用户确认。裁决不能直接抹去阻断问题。结论、来源、轮次与独立性保存在 .makegame/state.json 中，恢复后先检查 current 和待处理项。

# 宿主接口

由宿主或技能执行环境导入 [studio.mjs](../scripts/studio.mjs)。不需要用户输入终端命令。文件适配器使用 Node.js，已测版本为 24.14。只有纯 JavaScript 能力时可直接导入 [engine.mjs](../scripts/engine.mjs)、[planning.mjs](../scripts/planning.mjs)、[data.mjs](../scripts/data.mjs)。

## 接入顺序

1. 只在获准建档的游戏根目录调用 project(root).init({name,owner,lead,game,requirements})。project 由 [project.mjs](../scripts/project.mjs) 导出。root 为绝对路径。owner 和 lead 分别为主持工具与主执行者。requirements 为需求编号数组。已有 .makegame 时禁止重新初始化。
2. 用 studio(root, verify) 建立实例。review() 返回 revision、实际构建、未登记变更、暂停、未答题、任务卡及验收状态。读取全量文本使用 project(root).status()。仅在宿主能独立核实请求时提供 verify。无该能力时使用只读功能。
3. 调用 await instance.submit(event, changes)。event 含 action 和刚读取的 revision。changes 仅用于 write。verify 接收本次完整事件、当前快照、拟写内容，核实后返回 allow、owner、actor 和下述适用字段。调用方须同时处理抛错与 allow 为 false。普通提交成功后刷新 review。迁移成功返回备份文件路径。
4. 宿主必须自行提供 verifiedUserRefs，列出当前仍然有效、可溯源且适用于本操作的用户消息引用。涉及人工确认时 event 含 userRef，宿主提供 confirmation，内容为经独立核对的完整原请求，另含 role 为 user 和 ref 为对应消息引用。不得由 Agent 直接复制请求自批。真实工具权限、审批来源、路径隔离与证据真实性需由宿主保障。
5. 代码只约束经过该接口的操作。不能阻止拥有直接写权限的工具改文件。缺少独立宿主时可以用 guard 做预检、transition 在内存演练。不得伪造核验字段把演练当实测。脱离接入环境的代码不自动常驻。

## 事件速查

1.4.0 在用户确认转段或准备交付后集中进行 [阶段审查](agents.md)。1.0.0、1.1.0、1.2.0 和 1.3.0 项目须经用户确认 migrate 到 1.4.0，保留原状态备份。迁移时目标 pin 只能为空或 1.4.0。历史审查不自动充当阶段签收。1.1.0 待答题保留题干，旧记录没有选项时按开放题处理。原生卡片与文字交互见 [访谈接口](questions.md)。

- plan 接收 requirements 增量、tasks 数组和可选 releaseIds。任务含 id、title、milestone、requirements、systems、deps、acceptance、files、outputs，变更编号在 changes。仅纯技术任务指定 manual 为 false。重要里程碑标 important。登记不会授权。旧表用 backlog(csv(text)) 映射并核对缺失字段，保留旧记录和编号。不可用 plan 直接把历史任务标成已完成。
- ask 使用 scope、key、field、question、requirement、impact。scope 为 project、system:S01、task:T01 或 change:C01。key 是 scope 加点号及 field。动态题另填 critical 与 basis。answer 提供 scope、field、value 和用户确认。已有答案修改须有 reason。查看 [题库用法](questions.md)。
- approve 含 reason、grant 和可选 until。grant 指定已批准的 ids、actions、files，特殊授权标 special，单次授权标 once 并绑定 operation。里程碑或项目批准展开成当时的任务清单。单项豁免改传 id、build、waiver，内含 task 和 check。豁免不更改原测试结论。
- start 指定 id，可带 worker。并行须核实 parallel、isolated。子任务只在外部隔离副本工作。收回时主控发 ack，提供 receipt，宿主提供 stoppedWorker。write 指定 id、files，第二参数 changes 为相对路径到完整文件内容的映射。候选文件使用正斜线。每个文件单独原子替换，中断后检查差异。禁止直接覆盖 .makegame。
- pause 可指定 id，dispatchOnly 为 true 时只停全局派单。stop、revoke 优先冻结。resume 需要 id 和用户确认，解除全局冻结还需 global 为 true。block、cancel 保留编号和 reason。transfer 指定 owner、lead、next。handoff、note 记录 next 或 text，交接前收回外部工作。
- record 指定 id。宿主提供 result，含 task、id（验收编号）、build、status、proof、actual。宿主在记录和验收时用 verifiedProofs 提供复核过的证据引用。complete 完成任务，merge 和 release 仅登记决策，不执行版本库合并或外部发布。人工验收、合并和交付都绑定 build。release 按 releaseIds 重新检查覆盖和每个任务。
- 变化未归档时先核对 changes。确认后提交 note，带 reconcile 为 true、build 和 text，宿主传 reviewedBuild。记录损坏或残留 writer.lock 时先核对实际写入者与历史副本，禁止自动夺锁。状态迁移用 migrate，填 build、reason、目标 pin 和用户确认。支持已知格式 0 和 1。未知版本保持只读。可选 rebuildIndex(DatabaseSync) 只重建任务检索索引。
- validateTable(rows,{key,required,numbers,enums,refs}) 检查主键、必填、数值区间、枚举和外部引用，复合键传字段数组。generateTests('./rule.mjs',cases) 返回测试源码，要求默认导出规则函数，各用例含 id、requirement、rule、args、expected。生成后由项目实际测试环境运行。可参考 [含虚构授权的独立测试](../scripts/review.test.mjs)，切勿将样例授权写入真实项目。

## 可配置规则

[policy.mjs](../scripts/policy.mjs) 的 defaults 为唯一默认等级清单。rule 事件填 key、level、scope、reason、until（可选）并绑定人工确认。scope 从具体到通用依次为 op:编号、task:编号、milestone:编号、version:版本、project、global。时限为 ISO 日期时间。冲突阻止，过期后重算。宿主在 risks 中传入已识别的范围调整、架构变化、删除、规则豁免等风险键。业务规则不会解除身份核实、结构校验、暂停、路径和宿主权限约束。

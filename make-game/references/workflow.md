# 从想法到可验收任务

已建档项目调用 review() 自动生成草稿、缺口和当前验收视图。复核填写后的分案使用 review({design})，旧版草稿会标记版本差异。分案缺口用于提示，不会自动改变正式状态。全部函数从 [studio.mjs](../scripts/studio.mjs) 导入。生成结果是可编辑草稿，用户决定、验收记录和执行授权分别保存。具体接口见 [规则与宿主接入](rules.md)。

## 立项与系统

1. 先用 nextQuestion 获取首个关键缺口。用 designDraft(state) 从已确认的访谈和任务生成一页开工图、里程碑、系统分案索引与五项任务卡。只在涉及空间时加选项 {spatial:true}。早期尚无任务时，优先填核心循环和首版边界。
2. 在 project.steps 中按 action、feedback、change、next 描述一次循环。记录首版后续项、排除项和风险。每个里程碑列可展示结果 outcome 与退出条件 exit。
3. 各系统声明有效分案 source、唯一可写状态 writes、数据字段、状态迁移与资源来源。links 说明触发、输入、反馈、重试、重复和保存。由 auditDesign 检查缺失项、冲突与引用。草稿缺项用于定位下一题，避免让后续阶段的空白阻塞无关任务。
4. 双向信息流只描述系统如何协作。用 auditPlan 检查任务依赖是否可排序，用 impact 找变更会影响的任务。验收条件必须可观察，掌握哪些行为由玩家判断。

## 空间与数据

场景以各自的 min 和 max 二维坐标对描述边界。点位使用 scene、id、position。出口使用 from、to、door、interact、target，双向出口还要互相填写 returnId，单向出口设置 oneWay。场景与出口明确标记 active 或 planned。auditMap 单列规划出口，不将其当作可用通路。实际碰撞、导航、镜头、目标提示和真机性能仍要运行验证。

用 validateTable 检查字段、复合主键、数值区间、枚举和引用。只修改正式源表，派生文件由导出器生成。taskCSV(state) 生成带 UTF-8 BOM 的待办表，传入 {tasks:[]} 得空白表。旧项目先通过 backlog(csv(text)) 读取，保留原字段，补足缺失的正式编号、交付范围和验收依据。

## 验证与变更

- 设计独立期望值，输入固定，规则变更后重算。auditCases 默认检查正常、边界、失败、重复和恢复，可按适用范围指定类型子集。generateTests 生成项目专属测试源码，必须运行后才有结果。
- compareState 对照受控字段 unchanged、实例集合 conserved 和指定预期 expected。适合检查重复事件是否增发、交换前后对象是否守恒、读档是否保持零值、比较前后是否只有目标条件发生变化。
- verificationMatrix(state, build) 读取当前构建最新证据，verificationCSV 导出独立验收表。未运行、过期和缺证据的项目保留未验证。人工试玩与里程碑签收单列。

可参考 [设计与地图检查](../scripts/design.mjs)、[任务与验收导出](../scripts/quality.mjs) 和 [自建测试](../scripts/review.test.mjs)。


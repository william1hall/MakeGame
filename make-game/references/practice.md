# 实测接口

从 [studio](../scripts/studio.mjs) 导入。均为本地纯函数，不派单、不替代真实验收。

- simulate({initial:5,target:20,rounds:6,scenarios:[{name:'淡季',income:1,upkeep:2},{name:'旺季',income:6,upkeep:2}],strategies:[{name:'保守',cost:0,gain:1},{name:'扩张',cost:4,gain:7,delay:1}]})。先收收入、扣维持费、扣策略成本，负数即停止，超过延迟回合才收策略收益。first 为首次达标回合，failed 为断供回合，null 表示未发生。仅按期末余额比较支配关系，断供统一记为 -1。
- probe(area) 返回 missing 清单。area 可选 visual、audio、technology、onboarding。第二次传入以检查名为键的 {pass,proof} 记录，缺证据保持未验证。ready 仅表示输入齐全且通过。engineProbe(引擎名) 提醒针对性复现步骤，实际工程仍用 auditRun。
- diagnose('打击无力') 返回 variable 与 metric。对照后第二参数传 {before:0.5,after:0.7,changes:['命中停顿时长']}。其余症状见 [实验表](../scripts/practice.mjs)。不可混用单位、指标或不同玩家群体直接推断因果。

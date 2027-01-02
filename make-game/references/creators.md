# 创作参考按需匹配

已建档时使用 await app.creators({taskId:'T01'})，从当前任务标题识别领域，正式访谈优先。未建档可从 [匹配模块](../scripts/creators.mjs) 调用 await creatorMethods({genre:'黑暗幻想 Roguelike'},{task:'失败后的条件对白'})。无需主动加载整个目录。只有纯 JavaScript 时用 matchCreators(project,options) 取得 key、area、reason，再按 key 读取 creators/ 下对应的同名 Markdown 文件。无脚本时按下表选最相关的文件。

- options.task 只写当前工作，避免混入历史需求。focus 取 auto、ui、story、play 或 both（界面与叙事），标题过于笼统时明确领域。limit 默认 2，0 关闭，最多 3 条。关闭剧情时不推荐叙事。无匹配就沿用项目规范。状态读取、测试、打包均不调用。
- 先取当前具体问题，再看该领域类型、混合类型和备选方法。每条只取命中小节。若主界面和剧情同时设计，两个领域轮流选取。已有方向优先，冲突时舍弃不适用的建议。一个方法足够时传 limit 为 1。
- 把建议落成一项本作独有的设计决定和可操作的验证。优先读 method，不重复读原文件。不得搬用独特图形、角色、台词、剧情或版面。方法是团队作品分析，不能推断某个人独立完成全部设计。无需向用户逐条汇报名单，不能因此新增审查、确认或授权。
- 工具不支持脚本时，按视觉问题选焦点与动效、设备、网格、警报或环境引导。按写作问题选人物声部、关系、证据、重试、时间线、世界痕迹或幽默。无须通读所有方法。

| 创作者与作品 | 领域 |
|---|---|
| [陈星汉及团队 · 《风之旅人》《光·遇》](creators/chen.md) | 界面 |
| [Neil Druckmann及团队 · 《最后生还者》系列](creators/druckmann.md) | 叙事 |
| [Toby Fox及团队 · 《传说之下》](creators/fox.md) | 叙事 |
| [桥野桂及团队 · 《女神异闻录5》](creators/hashino.md) | 界面 |
| [Greg Kasavin及团队 · 《哈迪斯》《堡垒》《晶体管》](creators/kasavin.md) | 叙事 |
| [小岛秀夫及团队 · 《死亡搁浅》《合金装备5》](creators/kojima.md) | 界面、叙事 |
| [Robert Kurvitz及团队 · 《极乐迪斯科》](creators/kurvitz.md) | 叙事 |
| [Sam Lake及团队 · 《心灵杀手》《控制》](creators/lake.md) | 叙事 |
| [宫崎英高及团队 · 《艾尔登法环》](creators/miyazaki.md) | 叙事 |
| [巧舟及团队 · 《逆转裁判》《幽灵诡计》](creators/takumi.md) | 叙事 |
| [打越钢太郎及团队 · 《极限脱出》系列](creators/uchikoshi.md) | 叙事 |
| [山村胜及团队 · 《装甲核心6》](creators/yamamura.md) | 界面 |
| [横尾太郎及团队 · 《尼尔：机械纪元》《尼尔》系列](creators/yoko.md) | 界面、叙事 |

- [宫本茂及团队 · 《超级马力欧兄弟》](creators/miyamoto.md) · 玩法

- [Sid Meier 及团队 · 《文明》](creators/meier.md) · 玩法

- [Warren Spector 及团队 · 《杀出重围》](creators/spector.md) · 玩法

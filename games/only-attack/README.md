# 这一世，我将只攻不防

以年底大厂绩效校准为题材的 2D 平面像素街机小游戏，支持字节、阿里、老铁、腾讯四套绩效阶梯与话术词库。

## 操作

- 桌面端：`↑` `↓` `←` `→`（或 `W` `A` `S` `D`）四向迎击，怒气满时按 `Space`（或连击自动）释放掀桌清屏大招。
- 手机端：底部十字键 + `开大` 键，或直接在画布四向快划。

## 维护与发布

- 源码与测试维护在 `games/only-attack/`，运行 `node --test games/only-attack/tests/rules.test.mjs` 执行规则单测。
- 修改后运行 `python3 scripts/publish-only-attack.py` 同步到 `docs/games/only-attack/`，再运行 `python3 scripts/verify.py` 检查同步与全站约束。
- GitHub Pages 合并至 `main` 后发布地址为 `https://zwhu.github.io/games/only-attack/`（保留 `noindex`，不加入博客首页目录与主导航）。

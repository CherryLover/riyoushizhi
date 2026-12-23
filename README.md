# 日有食之

[![对账](https://github.com/CherryLover/riyoushizhi/actions/workflows/verify.yml/badge.svg)](https://github.com/CherryLover/riyoushizhi/actions/workflows/verify.yml)

在线看：**<https://cherrylover.github.io/riyoushizhi/>**

![网页的第一屏：黑色的地球仪上画着几千道日食的影子走过的路，亮着的是《春秋》写到的；右边是“有食之”三个大字](docs/first-screen.jpg)

一个中文互动网页。它从 2000 年元旦中午十一个天体的位置和速度出发，在读者的浏览器里把太阳系往回倒两千七百多年，找出每一次日食，逐条核对《春秋》里的三十七条日食记录，再反过来用这本书量出地球自转变慢了多少。

`web/` 里是完整的页面，没有打包步骤，也没有外部依赖。在本地打开要先装 Node.js（22 或更新）：

```bash
npm start
```

然后打开 <http://localhost:8080/>。

## 它怎么算

| 文件 | 做什么 |
| --- | --- |
| `engine/engine.c` | N 体积分器。牛顿引力、一阶后牛顿修正、地球扁率、月球形状和天平动、潮汐摩擦。12 阶 Gauss–Jackson，步长 0.2 天。只用加减乘除和开方，所以在哪台机器上结果都逐位相同。编译成两份 WebAssembly（有无 SIMD）。 |
| `web/eclipse.js` | 每次朔前后七个位置插值，加光行时，得到贝塞尔要素；算某地看到的食分、时刻、中心线。历日和干支。 |
| `web/audit.js` | 对账：在那一年里找曲阜看得见的日食，比干支；反推地球自转减慢的范围。 |
| `web/globe.js` | 地球仪。开头那颗把几千条中心线一笔笔画上去；另外四颗没有画“路径”，每个像素自己解一遍日食。 |
| `web/sim.js`、`worker.js`、`runner.js` | 在后台线程里跑引擎，不行就在页面里跑。 |
| `web/main.js` | 页面上的一切交互。 |
| `web/book.js` | 事先算好的答案。页面打开时先显示它，再和现场算出的逐条比较。 |
| `web/cases.js` | 可以从太阳系里拿掉的十样东西。 |
| `web/rotation.js` | 别人量出来的地球自转表（Morrison 等 2021），只给开头那颗球和“你头顶”用；春秋那二百多年用页面自己量出的 1.77。对账不用这张表。 |

改过 `engine.c` 或 `data/` 之后重新生成（要有 clang 和 wasm-ld，这里用的是 18.1.3；全部跑完两三分钟）：

```bash
./build.sh && node tools/make_without.mjs && node tools/make_refit.mjs && node tools/make_book.mjs
```

`make_refit.mjs` 回答一个问题：拿掉木星之后对不上，会不会只是起点没有重新调过？它把地球和月亮的起点用最小二乘法重新调一遍，让最近三百年尽量对得上，再倒回去数。

## 怎么验证

第一次先装测试要用的浏览器：

```bash
npm install && npx playwright install chromium
```

然后：

```bash
npm test
```

推送到 GitHub 之后，`.github/workflows/verify.yml` 每次自动做两件事：跑这一整套测试；再把上面“重新生成”那一行从头跑一遍，要求每个文件逐字节不变。两件都通过，才把 `web/` 更新到 GitHub Pages；没开 Pages 的仓库跳过这一步。

| 测试 | 对照物 | 结果 |
| --- | --- | --- |
| `nasa` | NASA《五千年日食表》，公元前 724 年到公元 3000 年 | 8,869 次一次不漏；多出一次（公元 50 年，半影的边擦着地球过去，进出不到一公里）；时刻最多差 32 秒，γ 最多差 0.0004；三次临界情形的类型不同 |
| `engine` | JPL DE441 | 月球黄经：前推 5 个世纪差 0.9″，倒回 27 个世纪差 57″，相当于日食早到不到两分钟 |
| `places` | 瑞士星历（内置的 Moshier 理论），九个地点；缺口不到 5% 的 21 次擦边不计 | 1900 年以后，初亏和复圆相差 12 秒以内，食甚 23 秒以内，食分差 0.0014 以内；春秋时期时刻差约 150 秒（最多 208 秒），食分差 0.007 以内，来自两种月球理论的潮汐参数不同 |
| `bits-*` | 自己 | 两份 WebAssembly 倒退 4,972,879 步，月球坐标逐位相同 |
| `book` | 页面上的文字 | 对账的统计数字由一次新的计算得出；拿掉一样东西之后，影子确实经过文字里写的地方。拿掉之后还剩几条，在“重新生成”时核对 |
| `refit` | 自己 | 没有木星或没有潮汐，重新调过起点之后，最近三百年的太阳和月亮离原样都不到 30″，倒回去分别对上 28 条和 18 条 |
| `page*` | 真实浏览器 | 主要控件；320 到 768 像素宽，还有横放的手机；没有 WebGL、Worker 或 WebAssembly 时，以及旧浏览器里的表现 |

## 知道的局限

- 起点、质量来自 JPL；潮汐强度这一个参数照 DE441 调过，所以和 DE441 对得上不算独立的证据。
- 1.77 有两个前提：公元前 709 年那次日食真是在曲阜看见的；一天匀速变长，从 1820 年前后正好 86,400 秒算起。月球位置的误差会让 1.73 到 1.81 这条缝整个挪动 0.01 左右。
- 只核对干支，不核对月份。
- 宣公八年（公元前 601 年）也写了“既”，这里算出曲阜只食九成；要它全黑，一天每百年得变长 1.97 到 2.05 毫秒。两条要同时成立，中间一百零八年里一天得和今天差不多一样长（Hayakawa 等 2025 认为可以）；这里信公元前 709 年那条，因为宣公八年那条连月份都写错了。
- 往后的日食受地球自转预报的限制：到 2500 年可能差十分钟，到 3000 年差半小时。页面把经不起一个标准差的日全食标为“说不准”。
- 1582 年 10 月以前的日期都按儒略历。
- 浏览器：2021 年以后的都能完整运行（Chrome 88、Safari 15、Firefox 89 起）。再旧一些的样子会差一点，更旧的会直接说算不了。

## 出处

《春秋》经文：[Kanripo KR1e0001](https://github.com/kanripo/KR1e0001)，校以四库本和四部丛刊本，另与维基文库独立录文逐字比对。前人的对账：《梦溪笔谈》卷十八，[Kanripo KR3j0092](https://github.com/kanripo/KR3j0092)。日食表：Fred Espenak、Jean Meeus，[Five Millennium Catalog of Solar Eclipses](https://eclipse.gsfc.nasa.gov/SEcat5/SEcatalog.html)（NASA/TP-2009-214174），收在 `data/nasa.csv`；Eclipse Predictions by Fred Espenak (NASA's GSFC)。起始状态：[JPL DE441](https://ssd.jpl.nasa.gov/doc/Park.2021.AJ.DE440.pdf)。地球自转：[Stephenson、Morrison、Hohenkerk 2016](https://doi.org/10.1098/rspa.2016.0404)；[Morrison 等 2021](https://doi.org/10.1098/rspa.2020.0776)，其中的 [ΔT 表](https://doi.org/10.6084/m9.figshare.13885863)以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 发布，收在 `data/deltat.json`；[Hayakawa 等 2025](https://doi.org/10.3847/2041-8213/ae0461)。海岸线：Natural Earth（公有领域）。字体：思源宋体、朱雀仿宋，均为 SIL OFL，页面里只带用到的字，许可全文在 `web/fonts/OFL.txt`。

## 许可

代码用 [MIT 许可证](LICENSE)：可以随便用、改、再分发，留着版权声明就行。

下面这些是别人的，不在 MIT 之内，各按各的条款：

- `web/fonts/` 里的两款字体：[SIL OFL 1.1](web/fonts/OFL.txt)。
- `data/deltat.json` 和 `web/rotation.js` 里的 ΔT 表：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，转用时要注明作者。
- `data/nasa.csv`：转用时要写上 “Eclipse Predictions by Fred Espenak (NASA's GSFC)”。
- `web/index.html` 末尾那行脚本：claude.ai 提供的标准脚本。

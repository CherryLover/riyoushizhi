# 日有食之

一个中文互动网页。它只存 2000 年元旦中午十一个天体的位置和速度，在读者的浏览器里把太阳系往回倒两千七百多年，找出每一次日食，逐条核对《春秋》里的三十七条日食记录，再反过来用这本书量出地球自转变慢了多少。

`web/` 里是完整的页面，没有打包步骤，也没有外部依赖：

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
| `web/globe.js` | 地球仪。没有画任何“路径”，每个像素自己解一遍日食。 |
| `web/sim.js`、`worker.js`、`runner.js` | 在后台线程里跑引擎，不行就在页面里跑。 |
| `web/main.js` | 页面上的一切交互。 |
| `web/book.js` | 事先算好的答案。页面打开时先显示它，再和现场算出的逐条比较。 |
| `web/cases.js` | 可以从太阳系里拿掉的十样东西。 |

改过 `engine.c` 或 `data/` 之后重新生成：

```bash
./build.sh && node tools/make_without.mjs && node tools/make_book.mjs
```

## 怎么验证

```bash
npm test
```

| 测试 | 对照物 | 结果 |
| --- | --- | --- |
| `nasa` | NASA《五千年日食典》，公元前 724 年到公元 3000 年 | 8,869 次一次不漏；多出一次（公元 50 年，半影只擦进地球约半公里）；时刻最多差 32 秒，γ 最多差 0.0004；三次临界情形的类型不同 |
| `engine` | JPL DE441 | 月球黄经：前推 5 个世纪差 0.9″，倒回 27 个世纪差 57″，相当于日食早到不到两分钟 |
| `places` | 瑞士星历（内置的 Moshier 理论），九个地点 | 1900 年以后，初亏和复圆相差 12 秒以内，食甚 23 秒以内，食分差 0.0013 以内；春秋时期时刻差约 150 秒（最多 208 秒），食分差 0.007 以内，来自两种月球理论的潮汐参数不同 |
| `bits-*` | 自己 | 两份 WebAssembly 倒退 4,972,879 步，月球坐标逐位相同 |
| `book` | 页面上的文字 | 页面里的统计数字都由一次新的计算得出；拿掉一样东西之后，影子确实经过文字里写的地方 |
| `page*` | 真实浏览器 | 所有控件；320 到 768 像素宽；没有 WebGL、Worker 或 WebAssembly 时的表现 |

## 知道的局限

- 起点、质量来自 JPL；潮汐强度这一个参数照 DE441 调过。
- 只核对干支，不核对月份。
- 假定一天匀速变长。
- 宣公八年（公元前 601 年）也写了“既”，这里算出曲阜只食九成，没有解释。

## 出处

《春秋》经文：[Kanripo KR1e0001](https://github.com/kanripo/KR1e0001)，校以四库本和四部丛刊本，另与维基文库独立录文逐字比对。前人的对账：《梦溪笔谈》卷十八，[Kanripo KR3j0092](https://github.com/kanripo/KR3j0092)。日食表：Fred Espenak、Jean Meeus，[Five Millennium Canon of Solar Eclipses](https://eclipse.gsfc.nasa.gov/SEpubs/5MCSE.html)，NASA/TP-2006-214141。起始状态：JPL DE441。地球自转：Stephenson、Morrison、Hohenkerk 2016；Morrison 等 2021。海岸线：Natural Earth（公有领域）。字体：思源宋体、朱雀仿宋，均为 SIL OFL，页面里只带用到的字。

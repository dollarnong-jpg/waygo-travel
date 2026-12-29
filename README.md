# Waygo 远行

[打开网站](https://dollarnong-jpg.github.io/waygo-travel/) · [下载桌面查价助手](https://dollarnong-jpg.github.io/waygo-travel/waygo-helper.zip)

输入任意目的地、往返日期、成人数、每位儿童出发当天的年龄（0–17 岁）及房间数，进入综合比价或具体分类。可导出包含候选报价、预算、分段导航、每站玩法及预约记录的 HTML，或打印为 PDF。

## 启用自动查价

GitHub Pages 提供静态界面。自动查询需要同一台电脑运行 Waygo 本机服务。使用已配置 Node.js、Playwright 和 Chromium 的 Mac 时，在项目目录双击「启动自动查价.command」并保持窗口打开。其他电脑可下载仓库，安装 Node.js 22.12 以上后在项目根目录运行

```sh
npm ci
npm install --no-save playwright
npx playwright install chromium
node service/server.mjs
```

再访问 [本机版](http://127.0.0.1:47431/) 或使用上面的 GitHub Pages 网站并允许访问本地网络。两者各自保存行程。按 Ctrl+C 可停止服务。服务仅监听本机，使用隔离浏览器，无需提供个人账号。查价失败时仍可使用原站链接或可选桌面扩展。

## 查询范围与价格口径

- 进入行程时自动发起机票、酒店、门票和攻略查询。切换分类时，其他查询继续在后台运行。自动查询包括去哪儿网、携程、Trip.com、Google Flights、Google 酒店、Booking.com、Agoda、Hotels.com、美团、爱彼迎、Klook、Headout 等。展开「平台状态与原站链接」可核对各家进度和结果。成功的结果在本机内存缓存 10 分钟，机票失败结果缓存 20 秒，其他失败结果缓存 90 秒，可手动刷新。
- 平台可能重定向、要求登录、限制访问或忽略部分参数。没有可识别价格时不会生成模拟价格。机票需匹配机场，未识别的城市可尝试机场三字码。可在本机运行服务前设置 WAYGO_SERPAPI_KEY 使用可选的 Google Flights 查询接口，服务商可能按用量收费，密钥不要放进前端或上传仓库。
- 列表中每晚参考价、相关产品起价、往返展示价等分别标注，不能视为对应日期的含税成交价。部分平台无法传入完整儿童信息。请按产品详情核对年龄、人数、机场、房型、税费、行李及退改规则。系统不代下单或付款。
- 选用并确认报价后才计入预算。每人同价乘总人数，成人与儿童可分开计价，每间每晚乘房间数及晚数，全程总价直接计入。按保存时 Frankfurter 参考汇率换算为人民币，其他展示币种按当前参考汇率计算。
- 路线结合内置景点、Google Maps、维基导游和维基百科等可获取的地点，按邻近程度分天。尝试读取小红书、抖音、Instagram 和去哪儿等平台公开内容，匹配到相关标题时附原文。玩法和时间为规划建议，部分根据地点类型生成。地图使用 Leaflet 和 OpenStreetMap，距离为直线估算，不含实时交通及开放时间。请核对营业及班次信息。
- 行程保存在当前浏览器的 localStorage，清空后无法恢复。查价会将搜索条件（可能包括儿童年龄）发送到相应旅行平台。汇率、地图及地理查询也会访问外部服务。导出文件包含备注、价格和链接，请勿存入敏感信息。

## 机票查价及原站核对

- 机票支持城市码与对应机场匹配。部分多机场城市会在首个机场查询失败时尝试另一个机场。FlightConnections 提供去程及返程的参考航线，列出的飞行时间不含中转停留，不能据此确认某日开航或有票。
- 当原站要求验证，展开「平台状态与原站链接」，点「原站核对」。Waygo 在运行查价服务的电脑上打开临时窗口。请本人完成平台验证、核对往返搜索条件。回到可识别的航班结果页后，系统会尝试回读。限时 4 分钟，可以随时停止。不操作验证码，不共享日常浏览器账号，不代下单。
- Google Flights 展示的航班时刻对应去程，往返报价需核对返程组合、行李及税费。最近成功报价以查询条件摘要作为索引，暂存在本机项目目录 .flight-history.local，最多 40 组，24 小时后不再使用，服务启动或写入新报价时清理。可关闭查价服务并删除该文件清空。浏览器内行程和攻略另行保存记录。再次查询未成功时，界面会将历史报价单独标明，不计入预算。

## 桌面查价助手

1. 下载 ZIP 后解压。在 Chrome 的 chrome://extensions 或 Edge 的 edge://extensions 开启开发者模式，选择「加载已解压的扩展程序」，选择含 manifest.json 的目录。
2. 刷新线上 Waygo，进入行程。点击所需类别的「一键查询本组」打开对应标签页。扩展所需的旅行网站访问权限列在 helper/manifest.json。它只在批量查询打开的标签页上尝试识别可见价格，不会操作登录、验证码或付款。
3. 回到原行程核对候选项。价格可能包含折前价、其他产品或广告，务必核对币种、单位、日期和税费。没有抓到报价时，在平台选中单个金额，点扩展图标，或在「已保存报价」中添加。候选价格只有在手动确认后才写入浏览器。返回链接可能省略原页面的查询参数。

## 开发

使用 Node.js 22.12 以上和 npm，执行 `npm ci`、`npm run dev`。运行 `npm test` 检查算法，`npm run build` 输出到 docs。修改 helper 后先在 helper 目录运行 `zip -q ../public/waygo-helper.zip *.js manifest.json` 再构建。GitHub Pages 发布 main 分支的 /docs。

开源组件包括 [Lucide](https://github.com/lucide-icons/lucide)、[React DayPicker](https://github.com/gpbl/react-day-picker) 与 [Leaflet](https://github.com/Leaflet/Leaflet)。见 [图片来源](CREDITS.md) 和 [开源许可](public/NOTICE.txt)。地标补充数据来自 [维基百科](https://zh.wikipedia.org/)。

# Waygo 远行

[打开网站](https://dollarnong-jpg.github.io/waygo-travel/) · [下载桌面查价助手](https://dollarnong-jpg.github.io/waygo-travel/waygo-helper.zip)

一个中文旅行比价与行程规划工具。输入城市、往返日期、人数和房间数，选择机票、酒店或门票平台。可在平台确认价格后录入，或使用下方的可选扩展批量查价。通过「生成攻略」下载含地图、价格明细和预约记录的独立 HTML，也可打印为 PDF。

## 使用范围

- 可从携程、Trip.com、Google Flights、Skyscanner、KAYAK 等入口查票。酒店覆盖 Booking.com、Agoda、Hotels.com、美团、爱彼迎等。门票覆盖 Klook、GetYourGuide、Viator 等。小红书、Instagram 和 Google Maps 用于攻略与地图。
- 跨站传参取决于各平台，可能遇到登录、重定向或需要重新输入条件。京都、因特拉肯等城市使用周边机场代码。请核对出发地、机场、日期、人数及费用条件。网站不含商业库存接口，不承诺全网最低价，不代下单或付款。
- 同类报价按换算后总额排序。每人价乘成人数，每间每晚价乘房间数及晚数，全程总价直接计入。往返机票应填写完整往返价格。相同房型、航班和票种请先核对税费、行李与退改规则。金额按录入时 Frankfurter 汇率换算到人民币，其他展示币种按当前参考汇率计算。
- 内置 15 个目的地。其他目的地尝试从中文维基百科查找地标，也支持自定义地点。景点按邻近程度分组，每天不超过 12 个有坐标的点时，计算最短直线开放路径，更多点使用最近邻近似。未考虑实时路况、开闭园、轮渡及航班时刻。底图来自 OpenStreetMap，地图导航使用 Google Maps。
- 行程保存在当前浏览器的 localStorage，清空浏览器数据后无法恢复。只有公开代码和静态资源发布到 GitHub。地理查询、汇率、地图与外部预订链接会向相应服务发送查询参数。导出文件包含填写的备注、价格和链接，请不要存放敏感信息。

## 桌面查价助手

1. 下载 ZIP 后解压。在 Chrome 的 chrome://extensions 或 Edge 的 edge://extensions 开启开发者模式，选择「加载已解压的扩展程序」，选择含 manifest.json 的目录。
2. 刷新线上 Waygo，进入行程。点击所需类别的「一键查询本组」打开对应标签页。扩展所需的旅行网站访问权限列在 helper/manifest.json。它只在批量查询打开的标签页上尝试识别可见价格，不会操作登录、验证码或付款。
3. 回到原行程核对候选项。价格可能包含折前价、其他产品或广告，务必核对币种、单位、日期和税费。没有抓到报价时，在平台选中单个金额，点扩展图标，或用平台旁的 ＋ 录入。候选价格只有在手动确认后才写入浏览器。返回链接可能省略原页面的查询参数。

## 开发

使用 Node.js 22.12 以上和 npm，执行 `npm ci`、`npm run dev`。运行 `npm test` 检查算法，`npm run build` 输出到 docs。修改 helper 后先在 helper 目录运行 `zip -q ../public/waygo-helper.zip *.js manifest.json` 再构建。GitHub Pages 发布 main 分支的 /docs。

开源组件包括 [Lucide](https://github.com/lucide-icons/lucide)、[React DayPicker](https://github.com/gpbl/react-day-picker) 与 [Leaflet](https://github.com/Leaflet/Leaflet)。见 [图片来源](CREDITS.md) 和 [开源许可](public/NOTICE.txt)。地标补充数据来自 [维基百科](https://zh.wikipedia.org/)。

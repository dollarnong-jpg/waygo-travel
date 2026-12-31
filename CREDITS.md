# 图片来源

首页湖景是 AI 生成的瑞士风光意象图。其他旅行照片来自 [Unsplash](https://unsplash.com/license)。

- [kyoto](https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e)
- [paris](https://images.unsplash.com/photo-1502602898657-3e91760cbb34)
- [bali](https://images.unsplash.com/photo-1537996194471-e657df975ab4)
- [santorini](https://images.unsplash.com/photo-1533105079780-92b9be482077)
- [tokyo](https://images.unsplash.com/photo-1513407030348-c983a97b98d8)
- [bangkok](https://images.unsplash.com/photo-1528181304800-259b08848526)
- [amsterdam](https://images.unsplash.com/photo-1534351590666-13e3e96b5017)
- [venice](https://images.unsplash.com/photo-1523906834658-6e24ef2386f9)
- [dubai](https://images.unsplash.com/photo-1512453979798-5ea266f8880c)
- [nyc](https://images.unsplash.com/photo-1519501025264-65ba15a82390)
- [fuji](https://images.unsplash.com/photo-1490806843957-31f4c9a91c65)
- [cinque](https://images.unsplash.com/photo-1516483638261-f4dbaf036963)
## 目的地与餐厅名单

- [OurAirports](https://ourairports.com/data/) 全球机场开放数据，公共领域。按定期航班及 IATA 代码筛选。
- [GeoNames](https://www.geonames.org/export/) 的 [cities15000](https://download.geonames.org/export/dump/) 数据，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名使用。Waygo 筛选城市，生成简繁别名，坐标取近似值，并依据机场规模、名称、距离计算候选项。
- 餐厅来自 Jerry Ng 的 [Michelin My Maps](https://github.com/ngshiheng/michelin-my-maps/tree/ca4e1828ec4c52803ec1fdc86a9056256a953054)，[MIT 授权](public/michelin-LICENSE.txt)。使用 2026-12-02 版的名称、位置、评级、菜系、相对价位和指南网址等字段，按地区拆分。本项目与米其林无隶属关系。餐厅营业、获奖和订位情况请核对[米其林指南](https://guide.michelin.com/)。

## 查价及地图

- 携程城市查找使用[国内酒店城市目录](https://hotels.ctrip.com/citylist)和[海外酒店目录](https://hotels.ctrip.com/home/)中列出的城市数字编号。用 scripts/hotelCities.py 从保存的公开目录 HTML 更新。
- 中文地图使用 [MapLibre GL JS](https://maplibre.org/)、[OpenFreeMap](https://openfreemap.org/)、[OpenMapTiles](https://openmaptiles.org/) 和 [OpenStreetMap](https://www.openstreetmap.org/copyright)。备用底图为 [CARTO](https://carto.com/attributions)。
- 公开条目的辅助翻译使用 [MyMemory](https://mymemory.translated.net/)。

- 可选本机翻译使用 [Argos Translate 模型目录](https://github.com/argosopentech/argospm-index)、[CTranslate2](https://github.com/OpenNMT/CTranslate2) 和 [SentencePiece](https://github.com/google/sentencepiece)。

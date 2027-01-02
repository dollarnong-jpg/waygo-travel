// Each account opens on one fixed provider domain. The browser owns its storage.
export const platforms=[
 ['ctrip','携程旅行','www.ctrip.com',['机票','酒店','门票']],
 ['qunar','去哪儿网','www.qunar.com',['机票','酒店','门票','攻略']],
 ['meituan','美团','www.meituan.com',['酒店','门票']],
 ['trip','Trip.com','www.trip.com',['机票','酒店','门票'],'携程国际版'],
 ['booking','Booking.com','www.booking.com',['酒店'],'缤客'],
 ['agoda','Agoda','www.agoda.com',['酒店'],'安可达'],
 ['hotels','Hotels.com','www.hotels.com',['酒店'],'好订网'],
 ['airbnb','爱彼迎','www.airbnb.com',['酒店']],
 ['skyscanner','Skyscanner','www.skyscanner.net',['机票'],'天巡'],
 ['kayak','KAYAK','www.kayak.com',['机票'],'客涯'],
 ['klook','Klook 客路','www.klook.com',['门票'],'客路旅行'],
 ['headout','Headout','www.headout.com',['门票'],'当地玩乐平台'],
 ['gyg','GetYourGuide','www.getyourguide.com',['门票'],'当地向导体验'],
 ['viator','Viator','www.viator.com',['门票'],'当地游体验'],
 ['red','小红书','www.xiaohongshu.com',['攻略']],
 ['douyin','抖音','www.douyin.com',['攻略']],
 ['instagram','Instagram','www.instagram.com',['攻略'],'照片与短视频'],
 ['mafengwo','马蜂窝','www.mafengwo.cn',['攻略']],
 ['dianping','大众点评','www.dianping.com',['攻略']],
 ['google','Google','www.google.com',['机票','酒店','地图','攻略'],'谷歌']
].map(([id,name,domain,types,cn])=>({id,name,domain,types,cn}))
export const providerAccount=name=>platforms.find(a=>a.name===name||a.id==='google'&&name.startsWith('Google '))
export const localService='http://127.0.0.1:47431'
export const accountsURL=localService+'/?accounts'

// Only explicit access gates need an account action. Navigation, missing
// prices, and a pending/closed verification window are not new challenges.
export function accountAction(status){
 if(/^需要(平台)?验证|^需要登录或验证|^平台要求再次验证/.test(status))return '去验证'
 if(/^需要登录|^请登录/.test(status))return '去登录'
 return ''
}

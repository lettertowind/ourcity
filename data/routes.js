/* 水脉地图 · 三条路线
 * ------------------------------------------------------------------
 * 这份文件决定地图左栏、路线指南、GPX 与 3D 游览里的路线信息。坐标在 data/tracks.js。
 *
 * 每条路线：
 *   segments  按行进顺序排列的路段。
 *             track   对应 WM.tracks 里的轨迹名
 *             mode    walk 步行 | bike 骑行 | boat 乘船
 *             scope   approach 去程接驳 | core 景区内 | return 返程接驳 | alt 备选（不计入里程）
 *             status  baseline 沿用原有地图折线 | draft 导航引擎草拟，待踏勘
 *   stops     按顺序经过的点位 id（见 data/pois.js），stay 为建议停留分钟数（暂拟）
 *   practical 补给、退出点、备选安排。verified:false 的条目页面上会标「待踏勘确认」
 *
 * 里程由轨迹自动计算，时间按 js/config.js 里的速度估算；改了轨迹不需要手动改数字。
 */
window.WM = window.WM || {};

WM.routes = [
  {
    id: 'snow',
    name: '雪 · 西湖',
    nameEn: 'Snow · West Lake',
    glyph: '雪',
    theme: '静水、文学与治水史',
    themeEn: 'Still water, literature and the history of water management',
    season: '冬',
    when: '暂定 2026 年冬',
    whenNote: '具体日期待定；下不下雪都成行',
    lead: '一道堤既是可以走的路，也是一次疏浚留下的土方。从张岱的雪夜出发，看治水工程怎样变成风景，风景又怎样替人记事。',
    quote: { text: '湖上影子，惟长堤一痕、湖心亭一点、与余舟一芥、舟中人两三粒而已。', by: '张岱《湖心亭看雪》' },
    difficulty: { level: 1, label: '轻松', note: '景区内全程平路，拱桥有缓坡；雨雪天石板桥面湿滑。' },
    tour3d: true,
    segments: [
      { id: 'snow-out', track: 'snow_bike_out', mode: 'bike', scope: 'approach', status: 'draft',
        name: '紫金港 → 曲院风荷', note: '经紫荆花路、丰潭路、万塘路、浙大路、曙光路到北山街西口。景区内不骑行，在岳庙一带还车。' },
      { id: 'snow-sudi', track: 'snow_walk_sudi', mode: 'walk', scope: 'core', status: 'baseline',
        name: '曲院风荷 → 苏堤 → 花港观鱼码头', note: '出园向西到杨公堤口，折向南，再穿曲院风荷、跨玉带桥上苏堤；沿堤南行，过压堤、望山、锁澜、映波四桥。' },
      { id: 'snow-boat-1', track: 'snow_boat_1', mode: 'boat', scope: 'core', status: 'baseline', group: 'snow-boat',
        name: '花港观鱼码头 → 三潭印月', note: '船行西里湖与外湖之间。班次与票务以西湖游船现场公告为准。' },
      { id: 'snow-isle-1', track: 'snow_isle_santan', mode: 'walk', scope: 'core', status: 'baseline', group: 'snow-boat',
        name: '小瀛洲岛上步行', note: '由西侧码头上岛，穿过景点，到北侧码头候船。' },
      { id: 'snow-boat-2', track: 'snow_boat_2', mode: 'boat', scope: 'core', status: 'baseline', group: 'snow-boat',
        name: '三潭印月 → 湖心亭', note: '湖心亭是否停靠、是否开放上岛，随季节与管理安排变化。' },
      { id: 'snow-isle-2', track: 'snow_isle_huxin', mode: 'walk', scope: 'core', status: 'baseline', group: 'snow-boat',
        name: '湖心亭岛上步行', note: '穿岛而过，从北岸登船。' },
      { id: 'snow-boat-3', track: 'snow_boat_3', mode: 'boat', scope: 'core', status: 'baseline', group: 'snow-boat',
        name: '湖心亭 → 中山公园码头', note: '在孤山南麓上岸，水路结束。' },
      { id: 'snow-baidi', track: 'snow_walk_baidi', mode: 'walk', scope: 'core', status: 'baseline',
        name: '中山公园码头 → 平湖秋月 → 白堤 → 断桥', note: '沿孤山路东行到平湖秋月，上白堤，过锦带桥到断桥。' },
      { id: 'snow-beishan', track: 'snow_walk_beishan', mode: 'walk', scope: 'core', status: 'draft',
        name: '断桥 → 北山街 → 岳庙', note: '沿北里湖北岸西行，绕湖一圈回到起点。' },
      { id: 'snow-back', track: 'snow_bike_back', mode: 'bike', scope: 'return', status: 'draft',
        name: '曲院风荷 → 紫金港', note: '原路返回校区。' },
      { id: 'snow-alt', track: 'snow_alt_shore', mode: 'walk', scope: 'alt', status: 'draft',
        name: '岸线备选：压堤桥 → 西泠桥 → 孤山路', note: '游船停航或不上岛时改走这一段，在孤山南麓和平湖秋月隔水看湖心亭。' }
    ],
    stops: [
      { poi: 'zju', scope: 'approach', stay: 0 },
      { poi: 'quyuan', stay: 10 },
      { poi: 'sudi', stay: 15 },
      { poi: 'huagang-dock', stay: 10 },
      { poi: 'santan', stay: 25 },
      { poi: 'huxinting', stay: 15 },
      { poi: 'zhongshan-dock', stay: 5 },
      { poi: 'pinghu', stay: 10 },
      { poi: 'baidi', stay: 5 },
      { poi: 'duanqiao', stay: 15 },
      { poi: 'beishan', stay: 15 }
    ],
    nearby: ['shengtang', 'liujing'],
    practical: {
      supplies: [
        { name: '岳庙 · 曲院风荷入口一带', note: '商铺、饮水与卫生间', verified: false },
        { name: '花港观鱼码头周边', note: '候船处，可补水', verified: false },
        { name: '孤山路（中山公园至平湖秋月）', note: '沿街有餐饮与休息处', verified: false },
        { name: '断桥东侧 · 少年宫广场', note: '公共卫生间', verified: false }
      ],
      exits: [
        { name: '西泠桥公交站', note: '孤山路西口；可在此结束白堤一段', verified: false },
        { name: '新新饭店公交站', note: '北山街中段', verified: false },
        { name: '断桥东 · 少年宫方向', note: '往湖滨与地铁方向步行离开', verified: false }
      ],
      alternatives: [
        { name: '游船停航或预算不足', note: '改走「岸线备选」：苏堤北段折回，经西泠桥、孤山路到平湖秋月，隔水看湖心亭与三潭印月；岛上的内容用图文和讲解补上。' },
        { name: '雨雪或大风', note: '缩短为「断桥—白堤—平湖秋月—北山街」一段，石桥面慢行。' },
        { name: '节假日人流大', note: '提早出发，苏堤与断桥错峰；队伍分组过桥。' }
      ],
      notes: [
        '岛屿开放、船班与票价请以西湖游船和景区当日公告为准，本页不代为预订。',
        '共享单车请停在景区外划定的停放区。'
      ]
    }
  },

  {
    id: 'tea',
    name: '茶 · 龙井',
    nameEn: 'Tea · Longjing',
    glyph: '茶',
    theme: '茶、水与山地环境',
    themeEn: 'Tea, water and the mountain environment',
    season: '春',
    when: '暂定 2027 年春',
    whenNote: '采茶、炒茶体验视茶季与预约而定',
    lead: '沿龙井路进山，看一片茶园怎样依着山势、土壤和山泉长成。走到十八棵御茶前，把传说和史料分开来讲。',
    quote: { text: '欲把西湖比西子，从来佳茗似佳人。', by: '苏轼诗句（集联，出处见文化点说明）' },
    difficulty: { level: 2, label: '中等', note: '龙井路持续上坡，村内与茶山有台阶；禁骑路段一律步行。' },
    tour3d: false,
    segments: [
      { id: 'tea-out', track: 'tea_bike_out', mode: 'bike', scope: 'approach', status: 'draft',
        name: '紫金港 → 茶博双峰馆区', note: '经文三西路、灵溪隧道一线到龙井路口。进山后坡陡车多，在双峰一带还车步行。' },
      { id: 'tea-1', track: 'tea_walk_1', mode: 'walk', scope: 'core', status: 'draft',
        name: '双峰 → 龙井泉', note: '沿龙井路上行，两侧即是茶园。' },
      { id: 'tea-2', track: 'tea_walk_2', mode: 'walk', scope: 'core', status: 'draft',
        name: '龙井泉 → 十八棵御茶', note: '经龙井村口，沿龙井西路到狮峰山下。' },
      { id: 'tea-3', track: 'tea_walk_3', mode: 'walk', scope: 'core', status: 'draft',
        name: '十八棵御茶 → 龙井村', note: '回到村中，茶园体验与茶山步道由此出发。' },
      { id: 'tea-4', track: 'tea_walk_4', mode: 'walk', scope: 'core', status: 'draft',
        name: '龙井村 → 茶博龙井馆区', note: '非茶季或雨天，在这里参观讲解。' },
      { id: 'tea-5', track: 'tea_walk_5', mode: 'walk', scope: 'core', status: 'draft',
        name: '茶博龙井馆区 → 双峰', note: '下山回到还车点。' },
      { id: 'tea-back', track: 'tea_bike_back', mode: 'bike', scope: 'return', status: 'draft',
        name: '双峰 → 紫金港', note: '原路返回校区。' }
    ],
    stops: [
      { poi: 'zju', scope: 'approach', stay: 0 },
      { poi: 'chabo', stay: 40 },
      { poi: 'longjingquan', stay: 15 },
      { poi: 'yucha', stay: 20 },
      { poi: 'longjingcun', stay: 60 },
      { poi: 'chashan', stay: 0 },
      { poi: 'chabo-longjing', stay: 30 }
    ],
    nearby: [],
    practical: {
      supplies: [
        { name: '茶博双峰馆区', note: '饮水与卫生间', verified: false },
        { name: '龙井村口', note: '村内商铺、茶室', verified: false },
        { name: '茶博龙井馆区', note: '休息与卫生间', verified: false }
      ],
      exits: [
        { name: '龙井村公交站', note: '可在村口结束，乘公交下山', verified: false },
        { name: '茅家埠公交站', note: '龙井路口附近', verified: false }
      ],
      alternatives: [
        { name: '不在茶季或未约到体验', note: '采茶、炒茶改为茶文化参访：茶博两个馆区的展陈与讲解。' },
        { name: '雨天或山路湿滑', note: '取消茶山步道，只走龙井路与村内硬化道路。' },
        { name: '体力有限', note: '只走「双峰—龙井泉—十八棵御茶—龙井村」，在村口乘车离开。' }
      ],
      notes: [
        '茶园多为村民承包地，进茶地、采茶须经主人同意或通过预约。',
        '山径与台阶路段禁骑，一律步行。茶山步道的具体线路待踏勘后公布。'
      ]
    }
  },

  {
    id: 'river',
    name: '泉 · 溪 · 江',
    nameEn: 'Springs · Streams · River',
    glyph: '泉',
    theme: '流水的三种视角',
    themeEn: 'Three perspectives on flowing water',
    season: '春末',
    when: '暂定 2027 年春末',
    whenNote: '日期随潮汛、天气与踏勘结果调整',
    lead: '一眼泉、一条溪、一条江，是杭州人与流水相处的三种方式。三处由主题相连，并不是同一条水道的上下游。',
    quote: { text: '重重叠叠山，曲曲环环路，丁丁东东泉，高高下下树。', by: '俞樾咏九溪十八涧' },
    difficulty: { level: 3, label: '较高', note: '往返骑行里程长，九溪路缓上坡；可只参加景区内一段。' },
    tour3d: false,
    segments: [
      { id: 'river-out', track: 'river_bike_out', mode: 'bike', scope: 'approach', status: 'draft',
        name: '紫金港 → 虎跑', note: '经曙光路、杨公堤、虎跑路南行。里程长，可改乘公共交通到虎跑会合。' },
      { id: 'river-hupao-in', track: 'river_walk_hupao_in', mode: 'walk', scope: 'core', status: 'draft',
        name: '虎跑入口 → 虎跑泉', note: '沿溪谷缓坡上行。' },
      { id: 'river-hupao-out', track: 'river_walk_hupao_out', mode: 'walk', scope: 'core', status: 'draft',
        name: '虎跑泉 → 虎跑入口', note: '原路返回。' },
      { id: 'river-mid', track: 'river_bike_mid', mode: 'bike', scope: 'core', status: 'draft',
        name: '虎跑 → 九溪路口', note: '沿虎跑路到之江路，转向西。' },
      { id: 'river-jiuxi-in', track: 'river_walk_jiuxi_in', mode: 'walk', scope: 'core', status: 'draft',
        name: '九溪路口 → 九溪烟树', note: '沿九溪路入谷，溪水多次横过路面，踩石而过。' },
      { id: 'river-jiuxi-out', track: 'river_walk_jiuxi_out', mode: 'walk', scope: 'core', status: 'draft',
        name: '九溪烟树 → 九溪路口', note: '原路出谷。' },
      { id: 'river-zhijiang', track: 'river_walk_zhijiang', mode: 'walk', scope: 'core', status: 'draft',
        name: '九溪路口 → 之江路江堤 → 大桥观景点', note: '沿江堤绿道东行，只走公共开放段。' },
      { id: 'river-back', track: 'river_bike_back', mode: 'bike', scope: 'return', status: 'draft',
        name: '大桥观景点 → 紫金港', note: '经虎跑路、龙井路、灵溪隧道一线返回。' }
    ],
    stops: [
      { poi: 'zju', scope: 'approach', stay: 0 },
      { poi: 'hupao-gate', stay: 5 },
      { poi: 'hupao', stay: 40 },
      { poi: 'jiuxi-kou', stay: 5 },
      { poi: 'jiuxi', stay: 40 },
      { poi: 'zhijiang', stay: 20 },
      { poi: 'qtbridge', stay: 15 }
    ],
    nearby: [],
    practical: {
      supplies: [
        { name: '虎跑入口', note: '售票处旁，饮水与卫生间', verified: false },
        { name: '九溪路口', note: '公交站旁', verified: false },
        { name: '九溪烟树', note: '休息亭', verified: false }
      ],
      exits: [
        { name: '虎跑入口', note: '虎跑路公交', verified: false },
        { name: '九溪公交站', note: '之江路，线路较多', verified: false },
        { name: '六和塔公交站', note: '之江路东段', verified: false }
      ],
      alternatives: [
        { name: '不想长途骑行', note: '乘公共交通到虎跑会合，只参加景区内一段；虎跑到九溪可改乘公交。' },
        { name: '雨后溪水上涨', note: '九溪只走到可以安全通过的位置折返，不涉水。' },
        { name: '大潮汛或大风', note: '江边讲解改到堤内安全区域，按现场警示线活动，不下堤、不上丁坝。' }
      ],
      notes: [
        '钱塘江潮水来得快，观潮只在堤上开放区域，听从现场管理。',
        '虎跑泉、九溪、钱塘江是三处各自独立的水体，本线以主题相连。'
      ]
    }
  }
];

/* 出行方式的名称与样式（地图、图例、指南共用） */
WM.modes = {
  walk: { name: '步行', nameEn: 'On foot' },
  bike: { name: '骑行', nameEn: 'By bike' },
  boat: { name: '乘船', nameEn: 'By boat' }
};

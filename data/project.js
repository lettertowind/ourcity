/* 水脉地图 · 短片、活动与项目成果
 * ------------------------------------------------------------------
 * 这份文件随项目推进逐步填写。没有内容的字段留空，页面会显示「待补充」状态。
 * 人数、反馈等数字只填实际发生的，目标值在 js/config.js 的 targets 里。
 */
window.WM = window.WM || {};

/* ---------------- 六支主题短片 ----------------
 * status  planned 策划中 | shooting 拍摄中 | editing 后期 | published 已发布
 * src     本地视频（assets/media/xxx.mp4）或留空
 * embed   外部播放器地址（如 B 站 iframe 地址），与 src 二选一
 * poster  封面图；留空用插画
 * text    配套文字的链接或正文
 * 标题与主题均为暂拟，可随策划调整。
 */
WM.videos = [
  { id: 'v1', title: '湖心一点', theme: '张岱的雪夜与西湖的“静”', routes: ['snow'], pois: ['huxinting', 'pinghu', 'duanqiao'],
    art: 'pavilion', status: 'planned', src: '', embed: '', poster: '', duration: '', text: '', credits: '' },
  { id: 'v2', title: '一道堤，一纸状', theme: '白居易、苏轼与治湖：工程怎样成为风景', routes: ['snow'], pois: ['sudi', 'baidi', 'santan'],
    art: 'causeway', status: 'planned', src: '', embed: '', poster: '', duration: '', text: '', credits: '' },
  { id: 'v3', title: '六井', theme: '李泌引湖水入城，一座城的饮水史', routes: ['snow'], pois: ['liujing', 'shengtang'],
    art: 'well', status: 'planned', src: '', embed: '', poster: '', duration: '', text: '', credits: '' },
  { id: 'v4', title: '茶山有水', theme: '龙井的山势、土壤、山泉与一片茶叶', routes: ['tea'], pois: ['longjingcun', 'yucha', 'longjingquan', 'chabo'],
    art: 'terraces', status: 'planned', src: '', embed: '', poster: '', duration: '', text: '', credits: '' },
  { id: 'v5', title: '泉与溪', theme: '虎跑的泉、九溪的路，听得见的水', routes: ['river'], pois: ['hupao', 'jiuxi'],
    art: 'stream', status: 'planned', src: '', embed: '', poster: '', duration: '', text: '', credits: '' },
  { id: 'v6', title: '潮来之江', theme: '钱塘江的潮与城市的水缸', routes: ['river', 'snow'], pois: ['zhijiang', 'qtbridge'],
    art: 'river', status: 'planned', src: '', embed: '', poster: '', duration: '', text: '', credits: '' }
];

/* ---------------- 三场活动 ----------------
 * status   planning 筹备中 | open 报名中 | done 已举办
 * date     确定后填 '2026-12-20' 这样的日期；未定留空，页面显示 when 的文字
 * checkins 实到人数（按现场签到，不含工作人员）；未举办填 null
 * recap    活动回顾：summary 一段话；photos 同点位 images 的格式；videos 短片 id
 * feedback 只填汇总后的结果。个人报名信息、签到表、问卷原始答卷不要放进这个文件。
 *          learned / suggestions 各为若干条归纳后的要点；rating 为平均分或留空
 */
WM.events = [
  { id: 'e1', route: 'snow', title: '雪 · 西湖', subtitle: '读《湖心亭看雪》，走一圈治水的堤',
    when: '暂定 2026 年冬', date: '', status: 'planning',
    meet: '浙江大学紫金港校区（校门与时间待通知）',
    plan: ['校内集合，骑行前往曲院风荷', '苏堤步行讲解：一纸奏状与一道堤', '乘船或走岸线，看湖心亭与三潭印月', '白堤、断桥：哪些是史实，哪些是传说', '北山街收尾，填写反馈，骑行返校'],
    note: '不以下雪为前提。上岛与游船视开放、预约和预算而定，不成行时走岸线备选。',
    checkins: null,
    recap: { summary: '', photos: [], videos: [] },
    feedback: { responses: null, rating: null, learned: [], suggestions: [] } },

  { id: 'e2', route: 'tea', title: '茶 · 龙井', subtitle: '进山看茶：地形、水和一双炒茶的手',
    when: '暂定 2027 年春', date: '', status: 'planning',
    meet: '浙江大学紫金港校区（校门与时间待通知）',
    plan: ['校内集合，骑行至茶博双峰馆区', '看展：茶的分类与西湖龙井产区', '步行进山：龙井泉、十八棵御茶', '龙井村茶园：采茶、炒茶体验或茶文化参访', '品茶与分享，填写反馈，返校'],
    note: '采茶、炒茶体验取决于茶季与预约；山径与禁骑路段步行。',
    checkins: null,
    recap: { summary: '', photos: [], videos: [] },
    feedback: { responses: null, rating: null, learned: [], suggestions: [] } },

  { id: 'e3', route: 'river', title: '泉 · 溪 · 江', subtitle: '一天之内，看三种流动的水',
    when: '暂定 2027 年春末', date: '', status: 'planning',
    meet: '浙江大学紫金港校区（校门与时间待通知）；也可在虎跑入口会合',
    plan: ['校内集合，骑行或乘车到虎跑', '虎跑泉：传说与地质', '九溪十八涧：踩着石磴过溪，读俞樾的诗', '之江路江堤：潮、海塘与城市用水', '大桥观景点收尾，填写反馈，返校'],
    note: '往返骑行里程长，可只参加景区内一段。江边只在堤上公共区域活动。',
    checkins: null,
    recap: { summary: '', photos: [], videos: [] },
    feedback: { responses: null, rating: null, learned: [], suggestions: [] } }
];

/* ---------------- 项目成果 ----------------
 * status  planned 未开始 | progress 进行中 | done 已完成
 * link    可公开的入口；内部材料不填
 */
WM.outputs = [
  { id: 'site',   name: '水脉地图网站',           desc: '地图、路线、文化点与 3D 游览。西湖一线可完整体验，另两条路线已搭好结构。', status: 'progress', link: 'index.html', linkText: '打开地图' },
  { id: 'guides', name: '三份路线指南与轨迹',     desc: '每条路线一份可打印的指南和一条 GPX 轨迹。接驳段与龙井、泉溪江两线为草拟，待踏勘校准。', status: 'progress', link: 'guide.html?route=snow', linkText: '看西湖线指南' },
  { id: 'videos', name: '六支主题短片与配套文字', desc: '围绕代表性主题分期制作，一支短片可以对应多个点位。', status: 'planned', link: 'stories.html#videos', linkText: '看短片计划' },
  { id: 'events', name: '三场活动的记录与图文',   desc: '每场活动后整理照片、短片、参与者的收获与改进建议。', status: 'planned', link: '', linkText: '' },
  { id: 'pois',   name: '20 个文化点的讲解材料',  desc: '每个点位包含故事、讲解要点、图片与可追溯到版本页码的出处。', status: 'progress', link: 'stories.html', linkText: '看文化点' },
  { id: 'report', name: '实践报告与交接文档',     desc: '项目结束时提交。网站的运行、配置、内容维护与部署说明已随代码提供。', status: 'planned', link: '', linkText: '' }
];

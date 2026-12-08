/* 水脉地图 · 点位
 * ------------------------------------------------------------------
 * kind    cultural 文化点（计入 20 个目标） | transfer 换乘与补给点 | meeting 集合点
 * tier    main 行程主点 | candidate 候选点（建议增补，待团队确认后改成 main）
 * status  planned 待补充 | draft 初稿，待核对 | verified 已核对
 *         —— 只有逐条核对过出处（版本、卷次、页码）的点位才改成 verified。
 * pos     [经度, 纬度]，GCJ-02（高德坐标）
 * art     插画母题（js/art.js）；有实拍照片后填 images，插画自动让位
 * story   正文段落；evidence 标明哪些是史实、文学文本、传说
 * sources 出处。edition / page 填好并核对后，把 verified 改成 true
 * check   尚待核对的事项，页面上会以「待核对」列出，核完删掉即可
 * images  [{ src:'assets/media/xxx.jpg', caption:'', credit:'拍摄者', license:'原创 / CC BY 4.0 / 公有领域' }]
 * videos  关联短片 id（data/videos.js）
 *
 * 范围：不收录宗教场所内部、私人住宅和军事管理区。
 */
window.WM = window.WM || {};

WM.pois = [
  /* ============ 集合点与换乘点（不计入文化点） ============ */
  { id: 'zju', kind: 'meeting', name: '浙江大学紫金港校区', nameEn: 'Zijingang Campus, Zhejiang University',
    pos: [120.081997, 30.30276], routes: ['snow', 'tea', 'river'],
    desc: '三条路线的集合与解散点。具体校门和集合时间随每次活动通知公布。' },
  { id: 'huagang-dock', kind: 'transfer', name: '花港观鱼码头', nameEn: 'Huagang Dock',
    pos: [120.142682, 30.231871], routes: ['snow'], mode: 'boat',
    desc: '苏堤南端、映波桥以南。在此登船，由陆路转入水路。船班与票务以现场公告为准。' },
  { id: 'zhongshan-dock', kind: 'transfer', name: '中山公园码头', nameEn: 'Zhongshan Park Dock',
    pos: [120.143012, 30.250286], routes: ['snow'], mode: 'boat',
    desc: '孤山南麓。由湖心亭乘船至此上岸，水路结束，转入孤山路。' },
  { id: 'chabo-longjing', kind: 'transfer', name: '茶博 · 龙井馆区', nameEn: 'Tea Museum, Longjing site',
    pos: [120.113863, 30.219874], routes: ['tea'],
    desc: '翁家山上的馆区，离龙井村近。不在茶季或遇雨时，在这里完成茶文化参访。开放时间与预约方式待确认。' },
  { id: 'hupao-gate', kind: 'transfer', name: '虎跑入口', nameEn: 'Hupao entrance',
    pos: [120.134679, 30.209384], routes: ['river'], mode: 'bike',
    desc: '虎跑路旁。在此还车、集合，步行入园；出园后骑行前往九溪。' },
  { id: 'jiuxi-kou', kind: 'transfer', name: '九溪路口', nameEn: 'Jiuxi trailhead',
    pos: [120.120382, 30.187322], routes: ['river'], mode: 'bike',
    desc: '之江路与九溪路交会处。向北步行入谷，向东沿江堤步行。旁有公交站。' },

  /* ============ 雪 · 西湖 ============ */
  { id: 'quyuan', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'lotus',
    name: '曲院风荷', nameEn: 'Lotus in the Breeze at the Crooked Courtyard',
    pos: [120.133082, 30.251458],
    tagline: '酒坊边的荷风，后来搬了家',
    story: [
      '南宋时，洪春桥一带有一座官办的酿酒作坊，叫“麯院”。金沙涧的水从那里入湖，岸边多荷，夏天风一起，酒香和荷香混在一处，人称“麯院荷风”。',
      '酒坊后来荒废，景名留了下来。清康熙年间为十景题名，改“麯”为“曲”，把“荷风”换成“风荷”，碑亭立在苏堤跨虹桥畔，也就是今天公园的位置。景名所指的地方，其实向东挪过一段路。',
      '本线从这里出发：先向西到杨公堤口，再折回来，穿园过玉带桥上苏堤。'
    ],
    points: [
      '景名里的“曲”原是酿酒的“麯”。',
      '金沙涧是西湖的天然水源之一，从这一带入湖。',
      '南宋的原址和今天的公园并不重合。'
    ],
    evidence: [
      { type: '史实', text: '南宋设麯院、清代康熙题名立碑，见明清西湖志书。' }
    ],
    sources: [
      { cite: '田汝成《西湖游览志》', edition: '', page: '', verified: false },
      { cite: '李卫等修《西湖志》（清雍正）', edition: '', page: '', verified: false }
    ],
    check: ['麯院原址在洪春桥一说的原始出处', '康熙题名的年份'],
    images: [], videos: [] },

  { id: 'sudi', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'causeway',
    name: '苏堤春晓', nameEn: 'Spring Dawn on the Su Causeway',
    pos: [120.138170, 30.243880],
    tagline: '一纸奏状，换来一道二点八公里的堤',
    story: [
      '北宋元祐五年（1090），第二次来杭州任职的苏轼上《杭州乞度牒开西湖状》。那时湖面已被葑草占去大半，他在状中写：“杭州之有西湖，如人之有眉目，盖不可废也。”',
      '朝廷准了。挖出来的葑草和淤泥没有地方堆，就在湖里自南向北筑成一道长堤，把南山和北山连起来；堤上修六座桥，让两边的湖水相通，沿堤种上芙蓉和杨柳。后人叫它“苏公堤”。',
      '所以脚下这条路，是一次疏浚工程的土方。从南宋起，“苏堤春晓”列在西湖十景的第一位。'
    ],
    points: [
      '六桥自南向北：映波、锁澜、望山、压堤、东浦、跨虹。本线从北段上堤往南走，依次经过压堤、望山、锁澜、映波。',
      '桥洞的用处是让里湖和外湖的水相通。',
      '站在压堤桥向东看，湖心亭和三潭印月都在视线里。'
    ],
    evidence: [
      { type: '史实', text: '苏轼元祐五年的两道奏状今存于其文集，筑堤经过可据以核对。' },
      { type: '文学', text: '“苏堤春晓”作为景名，见于南宋的地志与笔记。' }
    ],
    sources: [
      { cite: '苏轼《杭州乞度牒开西湖状》《申三省起请开湖六条状》，《苏轼文集》', edition: '', page: '', verified: false },
      { cite: '《宋史·河渠志》', edition: '', page: '', verified: false }
    ],
    check: ['两道奏状在所用版本中的卷次与页码', '堤长“约 2.8 公里”采用的测量来源'],
    images: [], videos: ['v2'] },

  { id: 'santan', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'pagodas',
    name: '三潭印月', nameEn: 'Three Pools Mirroring the Moon',
    pos: [120.145369, 30.238845], access: 'island',
    tagline: '三座石塔，原是水面上的界桩',
    story: [
      '苏轼疏浚西湖之后，在湖里立了几座小石塔，约定塔以内的水面不许再种菱植芡，免得湖又淤起来。石塔起初是管理水域的标记。',
      '原塔早已不存。明万历年间，钱塘县令用浚湖的淤泥在湖心堆出一座岛作放生池，后来加筑外堤，成了“湖中有岛、岛中有湖”的小瀛洲；岛南重立三塔，就是现在看到的这一组。',
      '塔身中空，球面开五个圆孔。中秋夜在塔里点灯，洞口蒙上薄纸，灯影落进水里，和天上的月亮分不清。'
    ],
    points: [
      '从“禁种界标”到“赏月之景”，是治水设施变成风景的一个例子。',
      '小瀛洲呈“田”字形，要乘船上岛，以当日开放为准。',
      '第五套人民币一元纸币背面的图案就是这里。',
      '不上岛时，在苏堤压堤桥到望山桥之间可以远眺。'
    ],
    evidence: [
      { type: '史实', text: '立小石塔为界一事，见苏轼《申三省起请开湖六条状》。' },
      { type: '史实', text: '明万历筑岛、重立三塔，见明清西湖志书；具体年份待核。' }
    ],
    sources: [
      { cite: '苏轼《申三省起请开湖六条状》，《苏轼文集》', edition: '', page: '', verified: false },
      { cite: '张岱《西湖梦寻》卷三', edition: '', page: '', verified: false }
    ],
    check: ['筑岛与重立三塔的年份、主事者姓名', '《西湖梦寻》相关篇目名称'],
    images: [], videos: ['v2'] },

  { id: 'huxinting', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'pavilion',
    name: '湖心亭', nameEn: 'Lake-Center Pavilion (Huxinting)',
    pos: [120.144490, 30.246180], access: 'island',
    tagline: '上下一白之间的一点',
    story: [
      '明崇祯五年（1632）十二月，大雪三日，湖上人声鸟声都没有了。入夜更定之后，张岱撑一只小船，裹着毛皮衣、带着炉火，独自往湖心亭看雪。',
      '他看见的是：“雾凇沆砀，天与云与山与水，上下一白。湖上影子，惟长堤一痕、湖心亭一点、与余舟一芥、舟中人两三粒而已。”上了亭子，竟已有两个金陵人铺毡对坐，炉上的酒正沸。',
      '亭子所在的小岛，在西湖三岛中营建最早。明代在岛上建亭，此后屡毁屡修。岛小，四面是水，站在亭前环顾，湖山一览无余，清代人把这里的景致叫作“湖心平眺”。'
    ],
    points: [
      '全文不到二百字。量词一路变小：一痕、一点、一芥、两三粒。',
      '文章写在明亡以后，追忆的是崇祯五年的事。',
      '能不能上岛看当日安排。岸上离得最近的位置在孤山南麓和平湖秋月。',
      '岛上的“虫二”碑，相传是乾隆所题，取“风月无边”之意。'
    ],
    evidence: [
      { type: '文学', text: '引文出自张岱《陶庵梦忆》卷三《湖心亭看雪》。' },
      { type: '史实', text: '岛上建亭始于明嘉靖年间，具体年份与初名待核。' },
      { type: '传说', text: '“虫二”碑为乾隆手书一说，未见可靠记载。' }
    ],
    sources: [
      { cite: '张岱《陶庵梦忆》卷三《湖心亭看雪》', edition: '', page: '', verified: false },
      { cite: '张岱《西湖梦寻》卷三《湖心亭》', edition: '', page: '', verified: false }
    ],
    check: ['引文逐字对校所用版本', '建亭年份（一说嘉靖三十一年）与初名（一说振鹭亭）'],
    images: [], videos: ['v1'] },

  { id: 'pinghu', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'terrace',
    name: '平湖秋月', nameEn: 'Autumn Moon over the Calm Lake',
    pos: [120.146107, 30.252266],
    tagline: '先有景名，后来才有了地址',
    story: [
      '“平湖秋月”在南宋就列进了十景，但那时并没有固定的观赏地点。秋夜泛舟湖上，哪里都是。',
      '清康熙年间为十景题名，在孤山东南角、白堤西头临水建亭立碑，景名才落到一处。平台挑出水面，三面临湖，水平如镜的时候，月亮像是落在脚边。',
      '这里也是岸上离湖心亭最近的地方之一。不上岛的时候，可以在平台上读《湖心亭看雪》。'
    ],
    points: [
      '南宋的“景”是一种情境，清代把它落成了一处建筑。',
      '向南望：湖心亭、三潭印月，远处是南屏山。',
      '中秋和夜间人多，白天讲解更从容。'
    ],
    evidence: [
      { type: '史实', text: '康熙题名并建亭立碑，见清代《西湖志》；年份待核。' }
    ],
    sources: [
      { cite: '李卫等修《西湖志》（清雍正）', edition: '', page: '', verified: false }
    ],
    check: ['康熙题名年份（一说康熙三十八年）'],
    images: [], videos: ['v1'] },

  { id: 'baidi', kind: 'cultural', tier: 'candidate', status: 'draft', routes: ['snow'], art: 'dike',
    name: '白堤 · 锦带桥', nameEn: 'Bai Causeway and Jindai Bridge',
    pos: [120.148707, 30.255135],
    tagline: '白居易修的堤，并不是这一条',
    story: [
      '唐长庆二年（822），白居易到杭州任刺史。他在钱塘门外筑堤蓄水，把湖面抬高，旱时放水灌田；离任前写下《钱塘湖石记》刻在石上，交代后任怎样管闸、怎样放水：“凡放水溉田，每减一寸，可溉十五余顷。”',
      '那道堤早已湮没。脚下这条从断桥通到孤山的堤，唐代叫白沙堤，白居易来之前就有了，他自己在诗里写过：“最爱湖东行不足，绿杨阴里白沙堤。”后人怀念他，才把白沙堤叫成了白堤。',
      '堤的一边是外湖，一边是北里湖。走到锦带桥，是湖面最开阔的一段。'
    ],
    points: [
      '“白堤是白居易修的”是常见的误会，值得在现场讲清。',
      '《钱塘湖石记》读起来像一份水利管理说明书。',
      '与苏堤对照：一道是天然沙堤被追认，一道是疏浚土方堆成。'
    ],
    evidence: [
      { type: '史实', text: '白居易长庆二年至四年任杭州刺史；《钱塘湖石记》存于其文集。' },
      { type: '文学', text: '“白沙堤”见白居易《钱塘湖春行》。' }
    ],
    sources: [
      { cite: '白居易《钱塘湖石记》，《白居易集》', edition: '', page: '', verified: false },
      { cite: '白居易《钱塘湖春行》，《白居易集》', edition: '', page: '', verified: false }
    ],
    check: ['《钱塘湖石记》引文对校', '白居易所筑之堤的位置，各家说法'],
    images: [], videos: ['v2'] },

  { id: 'duanqiao', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'bridge',
    name: '断桥残雪', nameEn: 'Lingering Snow on the Broken Bridge',
    pos: [120.151363, 30.258164],
    tagline: '桥没有断，名字却有好几种说法',
    story: [
      '断桥在白堤东头。唐人张祜的诗里已有“断桥荒藓涩”一句，可见名字很早。为什么叫“断”，说法不一：有说孤山来的路到这里而断，有说是“段家桥”的谐音，也有说雪后桥拱向阳的一面先化，远看桥像断了。',
      '最后一种说法连着“断桥残雪”的景名。冬雪初晴，从宝石山上往下看，桥的阳面露出石色，阴面还白着。',
      '《白蛇传》把许仙和白娘子的相遇放在这座桥上，那是戏曲和民间故事里的情节。今天的桥身，是二十世纪重修的石拱桥。'
    ],
    points: [
      '讲解时分清：景名由来有多种说法，白蛇故事是传说。',
      '看“残雪”的位置在高处，不在桥上。',
      '节假日桥上拥挤，队伍分组通过。'
    ],
    evidence: [
      { type: '文学', text: '张祜《题杭州孤山寺》：“断桥荒藓涩，空院落花深。”' },
      { type: '传说', text: '断桥相会出自白蛇故事，属戏曲与民间传说。' },
      { type: '史实', text: '现桥为二十世纪重建，具体年份待核。' }
    ],
    sources: [
      { cite: '张祜《题杭州孤山寺》，《全唐诗》', edition: '', page: '', verified: false },
      { cite: '田汝成《西湖游览志》卷二', edition: '', page: '', verified: false },
      { cite: '冯梦龙《警世通言》卷二十八《白娘子永镇雷峰塔》', edition: '', page: '', verified: false }
    ],
    check: ['现桥重建年份', '“断桥相会”情节最早见于哪一种文本'],
    images: [], videos: ['v1'] },

  { id: 'beishan', kind: 'cultural', tier: 'main', status: 'draft', routes: ['snow'], art: 'street',
    name: '北山街', nameEn: 'Beishan Street',
    pos: [120.142422, 30.255109],
    tagline: '湖的北岸，山脚下的一条街',
    story: [
      '北山街贴着北里湖，背后是宝石山和葛岭。沿街走，一侧是水，一侧是山脚下的近代建筑和梧桐。',
      '看水的话，这一岸有两样东西值得留意：街东头的圣塘闸，西湖的水从那里泄出去，流进城里的河道；还有对岸的白堤和孤山，从这里望过去，正好是水面上的一道横线。',
      '沿街的老房子多数只看外观。仍在使用的住宅和不开放的院落，不在本项目的点位之内。'
    ],
    points: [
      '北里湖在白堤以北，风浪比外湖小。',
      '抬头可以看到宝石山上的保俶塔。',
      '街道较窄，人车混行，队伍靠湖一侧走。'
    ],
    evidence: [],
    sources: [],
    check: ['沿街可公开讲解的建筑名单（仅外观）', '可引用的街区史料'],
    images: [], videos: [] },

  { id: 'shengtang', kind: 'cultural', tier: 'candidate', status: 'draft', routes: ['snow'], art: 'sluice',
    name: '圣塘闸亭', nameEn: 'Shengtang Sluice Pavilion',
    pos: [120.156504, 30.260368],
    tagline: '一座闸，管着湖水往城里去',
    story: [
      '西湖是一座靠人维持的湖：水从西边的山溪进来，从东北角的闸口出去。圣塘闸是出水口之一，湖水经这里流进城中的河道。',
      '闸旁有亭，亭中刻着白居易的《钱塘湖石记》。一千二百年前他交代的事，什么时候开闸、放多少水、怎样防人私自泄水，放在一座水闸边上读，最容易明白。'
    ],
    points: [
      '把西湖看成一套“进水、蓄水、出水”的系统。',
      '和白堤、六井放在一起讲：西湖为什么需要有人管。',
      '在少年宫广场西南，离断桥步行约十分钟，不在主线上。'
    ],
    evidence: [
      { type: '史实', text: '亭内碑刻的内容与年代，待现场确认。' }
    ],
    sources: [
      { cite: '白居易《钱塘湖石记》，《白居易集》', edition: '', page: '', verified: false }
    ],
    check: ['亭内碑刻内容、刻立年代（现场拍照）', '圣塘闸今日的出水去向'],
    images: [], videos: ['v3'] },

  { id: 'liujing', kind: 'cultural', tier: 'candidate', status: 'draft', routes: ['snow'], art: 'well',
    name: '李泌与六井', nameEn: 'Li Mi and the Six Wells',
    pos: [120.16211, 30.252667],
    tagline: '把湖水引进城，杭州才住得下人',
    story: [
      '杭州城建在江海退去的旧地上，井水又咸又苦。唐代李泌任刺史时，在城里开了六口井，把西湖水引进来，居民才喝上淡水。',
      '六井的名字见于苏轼《钱塘六井记》：相国井、西井、金牛池、方井、白龟池、小方井。它们更像蓄水池，水源在湖里，湖一淤，井就枯。后来白居易、苏轼治湖，都把修井放在一起办。',
      '六井大多已无迹可寻。解放路上的相国井是留下来的一处，湖滨另有一组李泌引水的纪念雕塑。'
    ],
    points: [
      '对唐宋的杭州来说，西湖先是水源，然后才是风景。',
      '治湖、保井、保城，是连在一起的一件事。',
      '线上探索点，不在活动的步行线上。'
    ],
    evidence: [
      { type: '史实', text: '白居易《钱塘湖石记》：“其郭中六井，李泌相公典郡日所作。”' },
      { type: '史实', text: '六井名称与沿革，见苏轼《钱塘六井记》。' }
    ],
    sources: [
      { cite: '苏轼《钱塘六井记》，《苏轼文集》', edition: '', page: '', verified: false },
      { cite: '白居易《钱塘湖石记》，《白居易集》', edition: '', page: '', verified: false }
    ],
    check: ['李泌任杭州刺史的年份', '相国井现状与保护级别'],
    images: [], videos: ['v3'] },

  /* ============ 茶 · 龙井 ============ */
  { id: 'chabo', kind: 'cultural', tier: 'candidate', status: 'draft', routes: ['tea'], art: 'museum',
    name: '中国茶叶博物馆 · 双峰馆区', nameEn: 'China National Tea Museum, Shuangfeng site',
    pos: [120.121862, 30.23207],
    tagline: '进山之前，先把茶的来路看一遍',
    story: [
      '博物馆建在双峰村的茶园里，没有围墙，展厅之间隔着茶垄。后面一路要看的东西，可以先在这里理一遍：茶树怎样分类，绿茶为什么要“杀青”，西湖龙井的产区怎样划分。',
      '翁家山上另有龙井馆区，离龙井村更近。不在茶季，或者没约到采茶炒茶，就在两个馆区里完成茶文化参访。'
    ],
    points: [
      '先看展，再进山，带着问题上路。',
      '开放时间、讲解与团队预约方式待确认。'
    ],
    evidence: [],
    sources: [],
    check: ['馆方开放时间与团队预约', '可引用的展陈说明与出版物'],
    images: [], videos: ['v4'] },

  { id: 'longjingquan', kind: 'cultural', tier: 'candidate', status: 'draft', routes: ['tea'], art: 'well',
    name: '龙井泉', nameEn: 'Dragon Well Spring',
    pos: [120.111797, 30.222166],
    tagline: '先有一眼泉，才有村名和茶名',
    story: [
      '“龙井”最初指的是风篁岭上的一眼泉，古称龙泓。泉水大旱不涸，古人以为它与海相通、有龙住在里面，所以叫龙井。村子和茶，都是跟着泉得的名。',
      '北宋时，僧人辩才退居龙井，苏轼、秦观都来访过他，秦观写有《龙井记》。',
      '用小棍搅动井水，水面会出现一圈慢慢合拢的细线，来的人常在这里试一试。'
    ],
    points: [
      '一个地名怎样一层层叠上去：泉，村，茶。',
      '水面细线的成因有几种通俗解释，现场以观察为主，不下定论。',
      '泉在公共茶室的院子里，属开放区域。'
    ],
    evidence: [
      { type: '史实', text: '辩才与苏轼、秦观的往来，见宋人文集；秦观有《龙井记》。' },
      { type: '传说', text: '井通大海、有龙居之，是地名的传说来源。' }
    ],
    sources: [
      { cite: '秦观《龙井记》，《淮海集》', edition: '', page: '', verified: false },
      { cite: '田汝成《西湖游览志》', edition: '', page: '', verified: false }
    ],
    check: ['“龙泓”旧称的出处', '《龙井记》卷次与页码'],
    images: [], videos: ['v4'] },

  { id: 'yucha', kind: 'cultural', tier: 'main', status: 'draft', routes: ['tea'], art: 'teatree',
    name: '十八棵御茶', nameEn: 'The Eighteen Imperial Tea Trees',
    pos: [120.101519, 30.219787],
    tagline: '十八棵茶树，一半是史料，一半是传说',
    story: [
      '狮峰山下、老龙井旁，石栏围着十八棵茶树。相传乾隆皇帝南巡到这里，亲手采过茶，回京以后把这十八棵封为“御茶”。',
      '查得到的是：乾隆几次南巡，确实到过龙井一带看采茶、制茶，留下《观采茶作歌》等诗。至于“封十八棵”一事，流传很广，出处却多是近世的说法。',
      '所以这里适合做一件事：把诗文里写了的，和后人讲的，分开来说。'
    ],
    points: [
      '狮峰居西湖龙井传统产地“狮、龙、云、虎、梅”之首。',
      '茶树在围栏里，只在栏外看。',
      '旁边的庙宇属宗教场所，内部不在本项目范围。'
    ],
    evidence: [
      { type: '史实', text: '乾隆南巡期间的茶诗，收在《清高宗御制诗集》。' },
      { type: '传说', text: '“御封十八棵”未见于正史与御制诗文，属民间传说。' }
    ],
    sources: [
      { cite: '乾隆《观采茶作歌》等，《清高宗御制诗集》', edition: '', page: '', verified: false }
    ],
    check: ['乾隆到龙井的次数与年份', '“十八棵御茶”说法最早的文字记载'],
    images: [], videos: ['v4'] },

  { id: 'longjingcun', kind: 'cultural', tier: 'main', status: 'draft', routes: ['tea'], art: 'terraces',
    name: '龙井村茶园', nameEn: 'Tea gardens of Longjing Village',
    pos: [120.105495, 30.218867],
    tagline: '山把风挡住，雾留下来，茶就长在这里',
    story: [
      '龙井村坐落在山坳里，三面是山。山上的砂岩风化成疏松偏酸的土，排水好；谷里常有雾，日照被打散。茶树喜欢的条件，在这里凑齐了。',
      '春天采下的鲜叶，当天摊放，当晚下锅。炒茶全靠一双手在热锅里变换手势，抖、搭、捺、甩、抓、推、扣、磨、压，把芽叶压成扁平光滑的样子。',
      '2022 年，“中国传统制茶技艺及其相关习俗”列入联合国教科文组织人类非物质文化遗产代表作名录，西湖龙井的制作技艺是其中一项。'
    ],
    points: [
      '到了先看三样：地形，土，水。',
      '茶园是村民的生产用地，未经同意不进茶地。',
      '采茶、炒茶体验视茶季与预约而定；不成行时改为茶文化参访。',
      '龙井茶园也是世界遗产“杭州西湖文化景观”的组成部分。'
    ],
    evidence: [
      { type: '史实', text: '2022 年 11 月列入人类非物质文化遗产代表作名录。' },
      { type: '史实', text: '2011 年“杭州西湖文化景观”列入《世界遗产名录》。' }
    ],
    sources: [
      { cite: '联合国教科文组织非物质文化遗产名录条目（2022）', edition: '', page: '', verified: false },
      { cite: '《杭州西湖文化景观》申报文本', edition: '', page: '', verified: false }
    ],
    check: ['土壤与小气候描述需引用专业文献', '炒制手法的规范名称（以技艺标准为准）'],
    images: [], videos: ['v4'] },

  { id: 'chashan', kind: 'cultural', tier: 'main', status: 'planned', routes: ['tea'], art: 'trail',
    name: '茶山步道', nameEn: 'Hill trail through the tea gardens',
    pos: [120.105675, 30.217525],
    tagline: '线路待踏勘',
    story: [],
    points: [
      '计划在西湖群山中选一段适合队伍通行的山径，从高处看茶园、山谷与水系的关系。',
      '具体线路、里程和安全评估，待实地踏勘后公布。地图上的位置只是暂定的入口示意。'
    ],
    evidence: [], sources: [],
    check: ['候选山径的通行条件、台阶与坡度', '雨天备选'],
    images: [], videos: [] },

  /* ============ 泉 · 溪 · 江 ============ */
  { id: 'hupao', kind: 'cultural', tier: 'main', status: 'draft', routes: ['river'], art: 'spring',
    name: '虎跑泉', nameEn: 'Hupao (Tiger-Pawed) Spring',
    pos: [120.129865, 30.210907],
    tagline: '传说里是老虎刨出来的，地质上是砂岩滤出来的',
    story: [
      '传说唐代有位僧人住在大慈山，苦于没有水，正要迁走，夜里梦见神人说会有两只老虎把泉水搬来。第二天果然见二虎刨地，清泉涌出。“虎跑”的“跑”读作 páo，是兽类用爪刨地的意思。',
      '泉水其实来自山体：雨水渗进石英砂岩的裂隙，慢慢滤过，在山脚流出来。这样的水矿物质少，清冽。',
      '杭州人说“龙井茶、虎跑水”，并称双绝。今天仍有市民提着水桶来这里接水。'
    ],
    points: [
      '同一眼泉，传说和地质两种解释并排讲。',
      '看市民取水：泉水至今还在日常生活里。',
      '园内寺院旧址与纪念室的内部不列入本项目点位，只讲泉与溪谷。'
    ],
    evidence: [
      { type: '传说', text: '二虎刨地出泉，是地名的传说来源。' },
      { type: '史实', text: '泉水出自石英砂岩裂隙；需引用地质文献。' }
    ],
    sources: [
      { cite: '田汝成《西湖游览志》', edition: '', page: '', verified: false }
    ],
    check: ['泉水成因与水质数据的专业来源', '传说的早期文字记载'],
    images: [], videos: ['v5'] },

  { id: 'jiuxi', kind: 'cultural', tier: 'main', status: 'draft', routes: ['river'], art: 'stream',
    name: '九溪十八涧', nameEn: 'Nine Creeks and Eighteen Gullies',
    pos: [120.113325, 30.202409],
    tagline: '路让着水走，水从路上过',
    story: [
      '九溪发源于山间，一路汇进许多细流，向南流入钱塘江。“九”和“十八”都是说多，不是实数。走进山谷，溪水几次横过路面，没有桥，人踩着石磴过去。',
      '晚清学者俞樾来游，写了四句：“重重叠叠山，曲曲环环路，丁丁东东泉，高高下下树。”叠字连用，把山、路、水、树的样子和声音都说了。',
      '溪谷深处是九溪烟树，两股水在这里会合，雨后有瀑布。'
    ],
    points: [
      '在过溪的地方停一停，先听水声，再读俞樾的诗。',
      '溪谷两侧是茶园，水和茶在这里又碰到一起。',
      '雨后水涨，不涉水。',
      '九溪最后流进钱塘江，但和虎跑泉之间没有水道相连。'
    ],
    evidence: [
      { type: '文学', text: '俞樾诗句，见其笔记；卷次待核。' }
    ],
    sources: [
      { cite: '俞樾《春在堂随笔》', edition: '', page: '', verified: false }
    ],
    check: ['俞樾诗的原题与出处卷次', '九溪、十八涧各自的发源地表述'],
    images: [], videos: ['v5'] },

  { id: 'zhijiang', kind: 'cultural', tier: 'main', status: 'draft', routes: ['river'], art: 'river',
    name: '之江路江堤', nameEn: 'Riverside embankment, Zhijiang Road',
    pos: [120.127371, 30.191994],
    tagline: '江在这里拐弯，潮从海上来',
    story: [
      '钱塘江流到杭州，河道曲折像一个“之”字，所以又叫之江。站在堤上，上游来的是江水，下游来的是潮。',
      '每逢农历初一、十五前后，海潮涌进喇叭形的杭州湾，被越收越窄的江面抬高，成为一线潮头。杭州人和潮水相处了一千多年：筑海塘挡它，也在八月十八看它。',
      '这条江还是城市的水缸。杭州主城的自来水主要取自钱塘江；西湖的水，也有相当一部分是从江里引来、处理以后配进去的。'
    ],
    points: [
      '湖水靠江水更新：第一条路线和第三条路线在这里接上。',
      '只走堤顶的公共绿道，不下堤、不上丁坝。',
      '潮水来得快，按现场警示线活动。'
    ],
    evidence: [
      { type: '史实', text: '西湖引配水与城市取水的规模、年份，需引用水务部门公开资料。' }
    ],
    sources: [],
    check: ['西湖引配水工程的起始年份与换水周期', '活动当日潮汛时间', '江堤公共开放段的起止位置'],
    images: [], videos: ['v6'] },

  { id: 'qtbridge', kind: 'cultural', tier: 'candidate', status: 'draft', routes: ['river'], art: 'truss',
    name: '钱塘江大桥观景点', nameEn: 'Qiantang River Bridge viewpoint',
    pos: [120.134549, 30.196285],
    tagline: '通车不到三个月，就由建桥的人亲手炸断',
    story: [
      '钱塘江大桥由茅以升主持修建，1937 年建成，上层走汽车，下层走火车。',
      '通车不到三个月，为了阻挡日军南下，建桥的人又奉命把它炸断。战后修复，至今仍在使用。'
    ],
    points: [
      '在观景点看桥，看江面的宽度，看潮。',
      '北岸山上的古塔只作外观远眺，不进入。'
    ],
    evidence: [
      { type: '史实', text: '建桥、炸桥与修复经过，见茅以升的回忆文章。' }
    ],
    sources: [
      { cite: '茅以升《钱塘江建桥回忆》', edition: '', page: '', verified: false }
    ],
    check: ['通车与炸桥的确切日期'],
    images: [], videos: ['v6'] }
];

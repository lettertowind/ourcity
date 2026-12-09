# 水脉地图 Waterways Map

“一水一城，三记三行”——用一张地图、三条路线、三场活动探访杭州水文化的互动网站。

English version: [README.en.md](README.en.md)　｜　素材署名：[CREDITS.md](CREDITS.md)

## 这是什么

| 页面 | 文件 | 内容 |
|---|---|---|
| 地图 | `index.html` | 三条路线的总览与筛选、景区内 / 全程往返切换、里程与用时、行程、补给与退出点、点位故事、搜索、定位、GPX |
| 三维游览 | `tour.html` | 西湖六景的第一人称三维场景（曲院风荷、苏堤、三潭印月、湖心亭、平湖秋月、断桥残雪）：环顾、行走、点热点读故事、换天气、每景一个独有的互动；景与景之间在染旧的地图上一笔穿行 |
| 文化点与短片 | `stories.html` | 20 个文化点的进度与卡片、阅读层、六支短片的计划 |
| 活动与成果 | `events.html` | 三场活动的公告、参与人次目标、回顾与汇总反馈、六类项目成果 |
| 路线指南 | `guide.html?route=snow` | 每条路线一份可打印（或存为 PDF）的指南，由数据自动生成 |

网站是纯静态的：没有后端、没有构建步骤、没有 npm 依赖。改内容就是改 `data/` 下的几个文件。

视觉上取的是手卷的材质：底子是绢（取自清代董邦达《西湖十景图》卷），边上是明代织锦，标题用毛笔楷书，正文用楷体，按钮与标记是朱印。用到的古画、字体、模型、天空、声音都是下载来的公开授权素材，清单见 [CREDITS.md](CREDITS.md)。

## 在本机运行

**不要直接双击 HTML 文件。** 那样打开时地址是 `file://` 开头，浏览器出于安全限制，不允许页面读取旁边的场景数据、三维模型与天空图，三维游览会进不去（页面上也会提示）。请用下面任一方式：

- **Windows**：双击文件夹里的 `START-Windows.bat`。它用 Windows 自带的 PowerShell 在本机起一个小服务器，并自动打开浏览器；不需要安装任何东西。看完关掉那个黑色窗口即可。
- **苹果电脑**：双击 `START-macOS.command`。第一次如果系统提示“无法验证开发者”，在文件上点右键 → 打开 → 再点打开。它需要电脑上有 Python 3（较新的 macOS 会提示一键安装）。
- **Linux**：运行 `./START-Linux.sh`。
- **命令行**：在网站文件夹里运行

```bash
python3 -m http.server 8000
```

然后打开 <http://localhost:8000/>。没有 Python 的话，任何静态服务器都行，例如 `npx serve`。

部署到网站服务器（https）后就没有这个问题了。

## 配置地图服务

网站用的是**高德地图 JS API 2.0**：国内访问快、底图与卫星影像齐全，项目原有坐标也都是高德坐标（GCJ-02）。所有配置在 `js/config.js`。

1. 登录 <https://console.amap.com> →「应用管理」→ 创建应用 → 添加 Key，服务平台选 **Web端（JS API）**。
2. 把得到的 **Key** 和 **安全密钥** 填进 `js/config.js` 的 `amap.key` 与 `amap.securityJsCode`。
3. 上线前在控制台给这个 Key 设置**域名白名单**（填你的正式域名），防止被别的网站盗用额度。
4. 现在文件里的 Key 是项目原 `index.html` 自带的那一组。正式上线建议换成团队自己账号下的 Key，并确认配额够用。

**更稳妥的密钥做法（可选）**：安全密钥写在前端是高德允许但不推荐的方式。如果有自己的服务器，可以用代理转发：在 Nginx 里加一段

```nginx
location /_AMapService/ {
  set $args "$args&jscode=你的安全密钥";
  proxy_pass https://restapi.amap.com/;
}
```

然后把 `js/config.js` 里的 `amap.serviceHost` 设成 `https://你的域名/_AMapService`，并把 `securityJsCode` 留空。

其他可调项：`style2d` / `style3d` 是底图样式（现用“远山黛” `amap://styles/whitesmoke`）；`speeds` 是估算用时用的平均速度；`links` 里填报名表、反馈问卷的链接，留空时页面显示“待开放”而不是坏链接。

**地图加载不出来时**：地图页会自动换成一张 SVG 路线示意图，左栏内容和点位故事照常可用；3D 游览会提示无法开始。常见原因是 Key 无效、域名不在白名单、或网络访问不了 `webapi.amap.com`。

## 维护内容

| 要改什么 | 改哪个文件 |
|---|---|
| 点位的故事、讲解要点、出处、核对状态 | `data/pois.js` |
| 照片与三维模型的作者、授权 | `data/media.js` |
| 路线的分段、站点顺序、停留时间、补给 / 退出 / 备选 | `data/routes.js` |
| 轨迹坐标 | `data/tracks.js` |
| 短片、活动、成果 | `data/project.js` |
| 目标数字（20 / 6 / 3 / 30）、外部链接 | `js/config.js` |

每个文件开头都有字段说明。改完跑一遍检查：

```bash
node tools/validate.mjs
```

它会指出写错的 id、缺失的图片、没填授权的素材，并打印当前进度。（只有这一步需要 Node；网站本身不需要。）

### 常见操作

**把一个点位从“初稿”改成“已核对”**：在 `data/pois.js` 里找到它，把每条 `sources` 的 `edition`（版本）和 `page`（页码）填上、`verified` 改成 `true`，删掉已解决的 `check` 条目，再把 `status` 改成 `'verified'`。检查脚本会拦住“标了已核对但出处没填全”的情况。现在所有点位都是初稿，引文和年份都还没有对过原书。

**新增一个文化点**：复制 `data/pois.js` 里任意一个 `kind: 'cultural'` 的条目，改 `id`（英文小写，不重复）、`pos`（高德坐标）和内容。要让它出现在某条路线的行程里，再把 `{ poi: '新id', stay: 10 }` 加进 `data/routes.js` 对应路线的 `stops`（按行进顺序）。候选点用 `tier: 'candidate'`，团队确认后改成 `'main'`。

**取坐标**：用高德的[坐标拾取器](https://lbs.amap.com/tools/picker)，得到的就是 GCJ-02，直接填。用手机 App 或 GPS 手表录的轨迹是 WGS-84，要先转成 GCJ-02 再放进 `data/tracks.js`（`js/core.js` 里的 `WM.geo.wgs2gcj` 可以用）。

**换上团队自己的照片**：把图片（建议宽 1280 像素以内的 JPG）放进 `assets/media/`，在 `data/media.js` 对应点位的数组**最前面**加一条：
```js
{ src: 'assets/media/huxinting-team.jpg', caption: '雪后的湖心亭', credit: '张三', license: '原创' }
```
第一张是主图。没有任何照片的点位会显示示意插画（`js/art.js` 里的原创 SVG）。

**发布一支短片**：在 `data/project.js` 的 `WM.videos` 里把 `status` 改成 `'published'`，填 `src`（本地 mp4）或 `embed`（B 站等的 iframe 地址），可选 `poster`、`duration`、`text`。

**活动办完之后**：在 `WM.events` 里把 `status` 改成 `'done'`，`checkins` 填实际签到人数（不含工作人员），`recap` 填回顾和照片，`feedback` 只填**汇总后**的要点。**不要把报名名单、签到表、问卷原始答卷放进这个仓库**——这是公开网站，这些材料由项目组内部保存。

**踏勘后更新路线**：替换 `data/tracks.js` 里对应的坐标串，把 `data/routes.js` 里该路段的 `status` 从 `'draft'` 改成 `'baseline'`，把补给点 / 退出点的 `verified` 改成 `true`。里程、用时、GPX、指南、3D 游览都会自动跟着变。然后重新导出归档用的 GPX：

```bash
node tools/export-gpx.mjs
```

### 三维游览

六个景在 `data/scenes.js`：进场位置、第一眼望向哪里、热点（关联哪个文化点、补充说明）、天气、独有互动。热点的故事、照片、出处直接取自 `data/pois.js`，不用写两遍。

| 景 | 独有互动 |
|---|---|
| 曲院风荷 | 夏荷：从冬日残荷切到七月荷塘 |
| 苏堤 | 筑堤：堤沉入水下，再由葑泥一段段堆起，六桥、杨柳随后出现 |
| 三潭印月 | 中秋点灯：入夜，三座石塔的圆孔里点起烛光 |
| 湖心亭 | 张岱雪夜：“上下一白”，一叶小舟带着炉火从雾里驶来，《湖心亭看雪》竖排逐句浮现 |
| 平湖秋月 | 赏月：拖动滑块，从黄昏到月出 |
| 断桥残雪 | 雪霁：天晴后向阳面的雪先化，看“断”是怎么来的 |

**月夜。** 点右上角「月夜」，天光压到夜里该有的亮度，一轮圆月挂在进场视线的正前方偏左，光晕压在远山上；院墙与馆舍的檐下会亮起一排红灯笼，最近的几盏会把白墙照出一片暖光。灯笼与月亮只在这一档天气出现，切回落雪就熄灭。月亮的方向按每个景的进场视线算，全景图里自带的那颗月由着色器转过来重合，所以天上不会出现两个月亮。

**场景是怎么来的。** 每个景周围约 1.3 公里见方：地形取 AWS Terrain Tiles 的高程，岸线、岛、堤、桥、建筑轮廓取 OpenStreetMap；桥按真实位置和长度生成石拱桥或平桥，建筑按真实轮廓起白墙黛瓦；树按离水远近种柳、香樟、松；天空是 Poly Haven 拍摄的真实全景天空（落雪、雪霁、薄暮、月夜四种），水面实时计算倒影；积雪、融雪在着色器里按朝向计算。这些都由 `tools/scenes/build.mjs` 预先烘成 `assets/scenes/` 下的小文件。

**改一个景的位置或新增一个景：**

1. 在 `data/scenes.js` 里改 `center` / `start` / `look`（高德坐标）。
2. 下载这个景周围的 OSM 数据：`https://api.openstreetmap.org/api/0.6/map?bbox=西,南,东,北`（WGS-84，约 ±0.0055 度），存成 `raw/osm/<景id>.xml`；西湖水面用 `https://api.openstreetmap.org/api/0.6/relation/2308774/full` 存成 `raw/osm/westlake_rel.xml`。
3. 下载高程瓦片：`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`，z15 取景点周围 3×3 块，z13 取整个西湖一带；存成 `raw/dem/z_x_y.png`。
4. 在临时目录 `npm i sharp`，然后 `NODE_PATH=那个目录/node_modules node tools/scenes/build.mjs --osm raw/osm --dem raw/dem`（加 `--only 景id` 只重做一个）。

调试时可以在浏览器控制台用 `__tour.next(3)` 跳到第 4 景，`__tour.engine.setWeather('night')` 换天气。

**模型** 在 `assets/models/`，换模型用 `tools/build-models.mjs` 压缩后在 `data/media.js` 的 `WM.models` 登记。只用允许再分发的授权（CC0、CC BY、CC BY-SA）。

**性能。** 一个景大约 150–400 万个三角面，桌面显卡上流畅；手机上会自动减少树的数量、降低贴图与倒影分辨率。没有 WebGL 的浏览器会在开卷页说明，并引导回地图。

### 印章字形（待补）

印章原计划用《说文》小篆字形（Wikimedia Commons 的「古文字计划」，公有领域，文件名形如 `水-seal.svg`）。搭建时 Wikimedia 对这个环境限流，只拿到一个字，所以目前所有印章都用马善政毛笔楷书。要换成篆书：用普通浏览器从 `https://commons.wikimedia.org/wiki/File:水-seal.svg` 这类页面下载 SVG，放进 `assets/seal/`，文件名为繁体字本身（如 `水.svg`、`斷.svg`），再把字加进 `data/media.js` 的 `WM.SEAL_GLYPHS`。

### 古琴（待补）

开卷与穿行时原计划放一段古琴：Wikimedia Commons 上的 [Guqin-Zuiyu Changwan.ogg](https://commons.wikimedia.org/wiki/File:Guqin-Zuiyu_Changwan.ogg)（CharlieHuang，CC BY-SA 3.0）。下载同样被限流。补的办法：下载后转成 mp3（`ffmpeg -i in.ogg -t 90 -b:a 96k qin.mp3`），放进 `assets/audio/`，在 `data/media.js` 设 `WM.music = 'qin.mp3'`，并在 CREDITS.md 补上署名。

## 部署

把整个文件夹传到任何静态托管即可，不需要构建。

- **面向校内和杭州本地用户（推荐）**：国内的对象存储静态网站（阿里云 OSS、腾讯云 COS）加 CDN。绑定自己的域名需要 ICP 备案；学校的网站空间也可以。
- **先给团队内部看**：GitHub Pages、Cloudflare Pages、Vercel、Gitee Pages 都能直接用，但在国内的速度不稳定。
- 一定要用 **https**：手机定位（地图页的“我的位置”）只在 https 下可用。
- 上线后把正式域名加进高德 Key 的白名单。
- 可以不上传的文件：`tools/`、`legacy/`、`downloads/`、`docs/`、两个 README。

整站约 60 MB（大头是按需加载的中文字体分片、天空全景图与三维素材）。普通页面首次打开约 2–3 MB；三维游览首次进入约 15–20 MB，之后各景共用缓存。

## 目录

```
index.html  tour.html  stories.html  events.html  guide.html
css/        base.css（色彩、字体、公共组件） map.css  tour.css  pages.css
js/         config.js（配置） core.js（公共模块） art.js（示意插画）
            map.js  pages.js  tour.js（三维游览总控） scene3d.js（场景引擎） transit.js（地图穿行） sound.js
data/       routes.js  tracks.js  pois.js  media.js  project.js  scenes.js
assets/     media/（照片） art/（古画、绢、锦） models/（glb 模型） scenes/（三维场景数据）
            3d/（天空、材质） audio/（环境声） fonts/（中文字体分片）  icon.svg
vendor/     three.js r147 与 GLTFLoader、RGBELoader、Water、BufferGeometryUtils
tools/      validate.mjs  export-gpx.mjs  build-models.mjs  scenes/build.mjs
downloads/  gpx/（导出的轨迹，供归档）
legacy/     index.original.html（项目最初的西湖地图，留作对照）
docs/       screenshots/（界面截图）
```

## 现在的状态与已知限制

- **内容都是初稿。** 19 个点位的故事由网站搭建时起草，引文、年份、人名都还没有对过原书，出处的版本与页码全部空着。发布前需要团队逐条核对。
- **只有西湖景区内的主线沿用了项目原有的折线。** 北山街一段、三条路线的接驳骑行、龙井线和泉溪江线，都是高德路径规划生成的草稿，没有实地走过。补给点、退出点同样待踏勘确认。
- **茶山步道**只有一个占位点，线路待选。第 20 个文化点还没有选定。
- **三维游览是复原，不是实景。** 地形、岸线、桥与建筑的位置来自真实数据，但样子是程序生成或通用模型：桥都是同一种石拱桥，建筑统一成白墙黛瓦，湖心亭用的是一座通用的重檐亭模型。高程数据是 30 米精度，岸边偶有起伏不准。
- **篆书印章与古琴还没下载到**（Wikimedia 限流），见上面「印章字形」「古琴」。
- **照片**来自 Wikimedia Commons，不是团队实拍，季节也不统一。圣塘闸亭和茶山步道暂无照片。
- 界面目前只有中文（标题附英文）。

## 交接清单

- [ ] 把高德 Key 换成团队账号下的，设置域名白名单
- [ ] 逐条核对 `data/pois.js` 的出处，核对一条改一条
- [ ] 实地踏勘后更新轨迹与补给 / 退出点
- [ ] 确认 6 个候选点是否纳入，选定剩余点位
- [ ] 在 `js/config.js` 填报名与反馈问卷链接
- [ ] 用团队实拍照片替换现有图片
- [ ] 补上篆书印章字形与古琴音乐（见上文）
- [ ] 在几台真实的手机和电脑上走一遍三维游览，看帧率
- [ ] 部署到 https 域名，在手机上实际走一遍

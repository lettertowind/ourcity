/* 水脉地图 · 站点配置
 * 部署或交接时通常只需要改这一个文件。详见 README「配置地图服务」。
 */
window.WM = window.WM || {};

WM.config = {
  site: {
    name: '水脉地图',
    nameEn: 'Waterways Map',
    slogan: '一水一城，三记三行',
    sloganEn: 'One water, one city; three accounts, three journeys',
    team: '水脉地图项目组',
    contact: ''            // 公开联系邮箱；留空则页面不显示
  },

  /* 高德地图 JS API 2.0
   * key 与 securityJsCode 在 https://console.amap.com 的「应用管理」中申请（平台选 Web端 JS API）。
   * 正式上线前请在控制台为 Key 设置域名白名单；更稳妥的做法是用代理转发安全密钥，
   * 此时填写 serviceHost 并把 securityJsCode 留空（见 README）。
   */
  amap: {
    key: '04defec2a4c6a24bf966cf55003d0ec3',
    securityJsCode: '20873d228dd3d17bc76c02f68bcc6424',
    serviceHost: '',
    version: '2.0',
    style2d: 'amap://styles/whitesmoke',   // 远山黛
    style3d: 'amap://styles/whitesmoke'
  },

  /* 外部入口：留空时页面显示「待开放」状态，而不是坏链接 */
  links: {
    signup: '',            // 活动报名表单
    feedback: '',          // 活动反馈问卷
    report: ''             // 实践报告公开版
  },

  /* 项目目标（计划值，不是已达成的结果） */
  targets: {
    pois: 20,
    videos: 6,
    events: 3,
    attendances: 30
  },

  /* 估算用的平均速度（公里/小时），仅用于页面上的时间估算 */
  speeds: { walk: 4.2, bike: 13, boat: 9 }
};

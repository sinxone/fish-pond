// 原版 H5 默认配置字典（从 app.js 的 DEFAULT_* 常量原样提取），供配置子页初始化使用。
module.exports = {
 "DEFAULT_BRANDS": [],
 "DEFAULT_CUSTOMER_TAGS": [
  {
   "id": "tag_key",
   "name": "重点客户",
   "color": "red"
  },
  {
   "id": "tag_old",
   "name": "老客户",
   "color": "blue"
  },
  {
   "id": "tag_new",
   "name": "新客户",
   "color": "green"
  },
  {
   "id": "tag_credit",
   "name": "月结",
   "color": "warn"
  }
 ],
 "DEFAULT_CUST_TYPES": [
  "养殖户",
  "经销商",
  "零售商",
  "加工收购商",
  "其他"
 ],
 "DEFAULT_LEVELS": [
  "A-重点",
  "B-普通",
  "C-潜在"
 ],
 "DEFAULT_DELIVERY_STATUSES": [
  {
   "id": "ds_todo",
   "name": "待送",
   "color": "warn",
   "done": false
  },
  {
   "id": "ds_go",
   "name": "在途",
   "color": "blue",
   "done": false
  },
  {
   "id": "ds_done",
   "name": "已送达",
   "color": "ok",
   "done": true
  }
 ],
 "DEFAULT_SERVICE_STATUSES": [
  {
   "id": "ss_todo",
   "name": "待处理",
   "color": "warn",
   "done": false
  },
  {
   "id": "ss_doing",
   "name": "跟进中",
   "color": "blue",
   "done": false
  },
  {
   "id": "ss_done",
   "name": "已完成",
   "color": "ok",
   "done": true
  }
 ],
 "DEFAULT_PAYMENT_STATUSES": [
  {
   "id": "py_unpaid",
   "name": "未收款",
   "color": "warn",
   "done": false
  },
  {
   "id": "py_paid",
   "name": "已收款",
   "color": "ok",
   "done": true
  }
 ],
 "DEFAULT_SETTLE_STATUSES": [
  {
   "id": "st_open",
   "name": "未结回",
   "color": "warn",
   "done": false
  },
  {
   "id": "st_done",
   "name": "已结回",
   "color": "ok",
   "done": true
  }
 ],
 "DEFAULT_PATROL_STATUSES": [
  {
   "id": "pt_todo",
   "name": "待跟进",
   "color": "warn",
   "done": false
  },
  {
   "id": "pt_do",
   "name": "已处理",
   "color": "blue",
   "done": false
  },
  {
   "id": "pt_done",
   "name": "已闭环",
   "color": "ok",
   "done": true
  }
 ],
 "DEFAULT_PRODUCT_CATEGORIES": [
  {
   "id": "pc_feed",
   "name": "饲料",
   "color": "blue"
  },
  {
   "id": "pc_fry",
   "name": "鱼苗",
   "color": "green"
  },
  {
   "id": "pc_med",
   "name": "药品",
   "color": "red"
  },
  {
   "id": "pc_tool",
   "name": "渔需物资",
   "color": "warn"
  },
  {
   "id": "pc_other",
   "name": "其他",
   "color": "gray"
  }
 ],
 "DEFAULT_REGIONS": [
  {
   "province": "湖南省",
   "city": "常德市",
   "counties": [
    "安乡县"
   ]
  }
 ],
 "DEFAULT_REMINDER_CATEGORIES": [
  {
   "id": "rc_patrol",
   "name": "巡塘待跟进",
   "color": "warn"
  },
  {
   "id": "rc_delivery",
   "name": "送货进度",
   "color": "blue"
  },
  {
   "id": "rc_service",
   "name": "服务进度",
   "color": "green"
  },
  {
   "id": "rc_tech",
   "name": "技术待办",
   "color": "red"
  },
  {
   "id": "rc_dq",
   "name": "数据质检",
   "color": "gray"
  }
 ],
 "DEFAULT_RISK_RULES": {
  "version": "v1",
  "levels": [
   {
    "id": 0,
    "text": "正常",
    "color": "#0f766e"
   },
   {
    "id": 1,
    "text": "关注",
    "color": "#b8860b"
   },
   {
    "id": 2,
    "text": "预警",
    "color": "#d97706"
   },
   {
    "id": 3,
    "text": "高危",
    "color": "#d1345b"
   }
  ],
  "escalate": {
   "enabled": true,
   "warnCount": 3,
   "toLevel": 3
  },
  "metricRules": [
   {
    "id": "ph_crit_low",
    "metric": "ph",
    "op": "<",
    "ref": "ph.critLo",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "GB 11607-89 pH 安全区 6.5–8.5，低于 6.0 视为严重偏离",
    "text": "pH {v} 严重偏离安全区 {safe}：生理缺氧、致病菌繁殖、硫化氢毒性增强"
   },
   {
    "id": "ph_crit_high",
    "metric": "ph",
    "op": ">",
    "ref": "ph.critHi",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "GB 11607-89 pH 安全区 6.5–8.5，高于 9.0 视为严重偏离",
    "text": "pH {v} 严重偏离安全区 {safe}：腐蚀鳃组织、氨毒性剧增，可致大批死亡"
   },
   {
    "id": "ph_ok_low",
    "metric": "ph",
    "op": "<",
    "ref": "ph.okLo",
    "level": 2,
    "cat": "水质",
    "enabled": true,
    "basis": "GB 11607-89 pH 下限 6.5",
    "text": "pH {v} 超出安全区（{safe}）：偏低，关注溶氧与底质"
   },
   {
    "id": "ph_ok_high",
    "metric": "ph",
    "op": ">",
    "ref": "ph.okHi",
    "level": 2,
    "cat": "水质",
    "enabled": true,
    "basis": "GB 11607-89 pH 上限 8.5",
    "text": "pH {v} 超出安全区（{safe}）：偏高，同等氨氮下毒性放大"
   },
   {
    "id": "ph_best_low",
    "metric": "ph",
    "op": "<",
    "ref": "ph.bestLo",
    "level": 1,
    "cat": "水质",
    "enabled": true,
    "basis": "养殖适宜区间 7.5–8.5",
    "text": "pH {v} 略偏离最佳区 {best}，注意日波动不超过 1–2"
   },
   {
    "id": "ph_best_high",
    "metric": "ph",
    "op": ">",
    "ref": "ph.bestHi",
    "level": 1,
    "cat": "水质",
    "enabled": true,
    "basis": "养殖适宜区间 7.5–8.5",
    "text": "pH {v} 略偏离最佳区 {best}，注意日波动不超过 1–2"
   },
   {
    "id": "o2_fatal",
    "metric": "o2",
    "op": "<",
    "ref": "o2.fatalLo",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "溶氧致死线 2mg/L",
    "text": "溶氧 {v} mg/L 致命（<{t} 死亡线）：立即全池增氧"
   },
   {
    "id": "o2_crit",
    "metric": "o2",
    "op": "<",
    "ref": "o2.critLo",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "溶氧浮头线 3mg/L",
    "text": "溶氧 {v} mg/L 极低（<{t} 浮头线）：高危缺氧"
   },
   {
    "id": "o2_warn",
    "metric": "o2",
    "op": "<",
    "ref": "o2.warnLo",
    "level": 2,
    "cat": "水质",
    "enabled": true,
    "basis": "溶氧警戒线 4mg/L",
    "text": "溶氧 {v} mg/L 偏低（夜间应≥{crit}–{t}）：易应激、免疫下降"
   },
   {
    "id": "o2_low",
    "metric": "o2",
    "op": "<",
    "ref": "o2.okLo",
    "level": 1,
    "cat": "水质",
    "enabled": true,
    "basis": "溶氧理想下限 5mg/L",
    "text": "溶氧 {v} mg/L 略低（理想 {safe}）：加强夜间巡塘"
   },
   {
    "id": "o2_high",
    "metric": "o2",
    "op": ">",
    "ref": "o2.okHi",
    "level": 2,
    "cat": "水质",
    "enabled": true,
    "basis": "溶氧过饱和 12mg/L",
    "text": "溶氧 {v} mg/L 过饱和（>{t}）：气泡病风险，苗种尤甚"
   },
   {
    "id": "nh3_crit",
    "metric": "nh3",
    "op": ">",
    "ref": "nh3.critHi",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "氨氮危险线 1.0mg/L",
    "text": "氨氮 {v} mg/L 严重超标（>{t}）：急性中毒、呼吸急促、迅速死亡"
   },
   {
    "id": "nh3_warn",
    "metric": "nh3",
    "op": ">",
    "ref": "nh3.warnHi",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "氨氮警戒线 0.5mg/L",
    "text": "氨氮 {v} mg/L 超标（安全<{safe}）",
    "cond": [
     {
      "src": "metric",
      "metric": "ph",
      "op": ">",
      "ref": "ph.okHi",
      "text": "；pH 偏高，分子氨毒性大幅增强"
     }
    ]
   },
   {
    "id": "nh3_ok",
    "metric": "nh3",
    "op": ">",
    "ref": "nh3.okHi",
    "level": 2,
    "cat": "水质",
    "enabled": true,
    "basis": "氨氮安全上限 0.2mg/L",
    "text": "氨氮 {v} mg/L 超标（安全<{safe}）：慢性中毒、厌食、鳃损伤",
    "cond": [
     {
      "src": "metric",
      "metric": "ph",
      "op": ">",
      "ref": "ph.okHi",
      "text": "；pH 偏高放大毒性"
     }
    ]
   },
   {
    "id": "no2_crit",
    "metric": "no2",
    "op": ">",
    "ref": "no2.critHi",
    "level": 3,
    "cat": "水质",
    "enabled": true,
    "basis": "亚硝酸盐危险线 0.5mg/L",
    "text": "亚硝酸盐 {v} mg/L 严重超标（>{t}）：褐血病、暴发性死亡"
   },
   {
    "id": "no2_warn",
    "metric": "no2",
    "op": ">",
    "ref": "no2.warnHi",
    "level": 2,
    "cat": "水质",
    "enabled": true,
    "basis": "亚硝酸盐警戒线 0.2mg/L",
    "text": "亚硝酸盐 {v} mg/L 超标（>{t}）：血液携氧下降，溶氧足也会\"窒息\""
   },
   {
    "id": "no2_ok",
    "metric": "no2",
    "op": ">",
    "ref": "no2.okHi",
    "level": 1,
    "cat": "水质",
    "enabled": true,
    "basis": "亚硝酸盐安全上限 0.1mg/L",
    "text": "亚硝酸盐 {v} mg/L 偏高：缺氧会阻碍其向硝酸盐转化"
   }
  ],
  "comboRules": [
   {
    "id": "o2_no2",
    "level": 3,
    "cat": "关联",
    "enabled": true,
    "basis": "缺氧阻碍亚硝酸盐转化，累积后携氧能力下降",
    "when": [
     {
      "src": "metric",
      "metric": "o2",
      "op": "<",
      "ref": "o2.warnLo"
     },
     {
      "src": "metric",
      "metric": "no2",
      "op": ">",
      "ref": "no2.okHi"
     }
    ],
    "text": "低溶氧({o2}) + 亚盐偏高({no2})：缺氧阻碍亚盐转化→累积→携氧下降，\"双重缺氧\"，增氧+降亚盐须同步"
   },
   {
    "id": "ph_nh3",
    "level": 3,
    "cat": "关联",
    "enabled": true,
    "basis": "高 pH 下分子氨比例升高，毒性被放大",
    "when": [
     {
      "src": "metric",
      "metric": "ph",
      "op": ">",
      "ref": "ph.okHi"
     },
     {
      "src": "metric",
      "metric": "nh3",
      "op": ">",
      "ref": "nh3.okHi"
     }
    ],
    "text": "高 pH({ph}) + 氨氮({nh3})：高 pH 下分子氨 NH₃ 比例骤升，实际毒性远超数值，先稳 pH 再降氨"
   },
   {
    "id": "silt",
    "level": 2,
    "cat": "关联",
    "enabled": true,
    "basis": "淤泥厚度经验值 20cm，厌氧分解产硫化氢",
    "when": [
     {
      "src": "field",
      "field": "silt",
      "op": ">=",
      "value": 20
     },
     {
      "any": [
       {
        "src": "metric",
        "metric": "o2",
        "op": "<",
        "value": 4
       },
       {
        "src": "mark",
        "mark": "易泛底"
       },
       {
        "src": "mark",
        "mark": "淤泥厚"
       }
      ]
     }
    ],
    "text": "淤泥 {silt}cm 偏厚 + 缺氧/泛底史：厌氧分解产生硫化氢、易泛底，底质需改"
   },
   {
    "id": "load",
    "level": 2,
    "cat": "关联",
    "enabled": true,
    "basis": "载鱼密度经验值 1500 斤/亩",
    "when": [
     {
      "src": "load",
      "round": true,
      "op": ">",
      "value": 1500
     },
     {
      "any": [
       {
        "src": "metric",
        "metric": "o2",
        "op": "missing"
       },
       {
        "src": "metric",
        "metric": "o2",
        "op": "<",
        "ref": "o2.okLo"
       },
       {
        "src": "aerator",
        "op": "absent"
       }
      ]
     }
    ],
    "text": "载鱼约 {load} 斤/亩（偏高）{aerNote}：耗氧负荷大、氨氮亚盐生成快，缺氧风险高"
   },
   {
    "id": "depth",
    "level": 1,
    "cat": "关联",
    "enabled": true,
    "basis": "水深 1.2m 与载鱼密度 1200 斤/亩 经验值",
    "when": [
     {
      "src": "field",
      "field": "depth",
      "op": "<",
      "value": 1.2
     },
     {
      "src": "load",
      "op": ">",
      "value": 1200
     }
    ],
    "text": "水深 {depth}m 偏浅 + 载鱼偏高：水体缓冲小、昼夜溶氧波动大"
   },
   {
    "id": "water_src",
    "level": 1,
    "cat": "关联",
    "enabled": true,
    "basis": "外源水源病原与敌害输入风险",
    "when": [
     {
      "any": [
       {
        "src": "field",
        "field": "waterSrc",
        "eq": "河水"
       },
       {
        "src": "mark",
        "mark": "水源不稳"
       }
      ]
     }
    ],
    "text": "水源为{waterSrc}：外源病原、敌害输入风险，进水需过滤/消毒"
   }
  ],
  "autoTags": {
   "o2Low": {
    "enabled": true,
    "value": 4,
    "tag": "易缺氧",
    "pattern": "",
    "basis": "溶氧低于 4mg/L 自动标记易缺氧",
    "why": "测水 {waterDate} 溶氧 {v} mg/L 偏低"
   },
   "siltThick": {
    "enabled": true,
    "value": 20,
    "tag": "淤泥厚",
    "basis": "淤泥厚度 20cm 以上自动标记",
    "why": "淤泥 {v} cm 偏厚"
   },
   "waterRiver": {
    "enabled": true,
    "tag": "水源不稳",
    "basis": "水源类型为河水自动标记",
    "why": "档案水源类型为河水"
   },
   "diseaseAny": {
    "enabled": true,
    "tag": "发病史",
    "basis": "存在病害记录即标记发病史",
    "why": "病害记录 {disDate}{dType}"
   },
   "diseaseBleed": {
    "enabled": true,
    "tag": "易出血",
    "pattern": "出血|烂鳃|败血",
    "basis": "病症含出血/烂鳃/败血自动标记",
    "why": "病害记录 {disDate} 病症「{symptomOrType}」"
   }
  },
  "marks": {
   "易缺氧": {
    "enabled": true,
    "level": 1,
    "text": "「易缺氧」标记：重点盯凌晨溶氧与增氧机"
   },
   "易出血": {
    "enabled": true,
    "level": 1,
    "text": "「易出血」标记：关注细菌性出血，水质差时高发"
   },
   "水源不稳": {
    "enabled": true,
    "level": 1,
    "text": "「水源不稳」标记：病原输入与水质波动风险"
   },
   "易泛底": {
    "enabled": true,
    "level": 1,
    "text": "「易泛底」标记：闷热/阴雨天气泛底风险高"
   },
   "淤泥厚": {
    "enabled": true,
    "level": 1,
    "text": "「淤泥厚」标记：底质改良、硫化氢与泛底风险"
   },
   "发病史": {
    "enabled": true,
    "level": 1,
    "text": "「发病史」标记：复发风险高，建议定期预防"
   },
   "吃食异常": {
    "enabled": true,
    "level": 1,
    "text": "「吃食异常」标记：巡塘减料/停食，查水质与病害"
   },
   "死亡异常": {
    "enabled": true,
    "level": 1,
    "text": "「死亡异常」标记：巡塘有死亡，排查病害与水质"
   }
  },
  "diagnosisPatterns": [
   {
    "id": "pest",
    "level": 2,
    "enabled": true,
    "labelFallback": "虫害",
    "basis": "按病害类别与病症关键字判别虫害",
    "when": [
     {
      "any": [
       {
        "src": "diagGroup",
        "eq": "虫害"
       },
       {
        "src": "diagClass",
        "eq": "感染性(寄生虫)"
       },
       {
        "src": "typePattern",
        "regex": "寄生虫|车轮虫|指环虫|锚头鳋|小瓜虫|纤毛虫|三代虫"
       }
      ]
     }
    ],
    "text": "判别「{label}」：{symptom}，针对性驱虫并注意体质"
   },
   {
    "id": "viral",
    "level": 3,
    "enabled": true,
    "basis": "病毒性无特效药，重在预防隔离",
    "when": [
     {
      "any": [
       {
        "src": "diagClass",
        "eq": "病毒性"
       },
       {
        "src": "typePattern",
        "regex": "出血病|白斑|虹彩"
       }
      ]
     }
    ],
    "text": "判别「{label}」：{symptomOrNone}，重在预防隔离，勿滥用抗生素"
   },
   {
    "id": "bact",
    "level": 2,
    "enabled": true,
    "basis": "细菌性病害常与水质差相关",
    "when": [
     {
      "any": [
       {
        "src": "diagClass",
        "eq": "细菌性"
       },
       {
        "src": "typePattern",
        "regex": "烂鳃|肠炎|赤皮|白皮|出血"
       }
      ]
     }
    ],
    "text": "判别「{label}」：{symptom}，常与水质差相关，用药同时须调水"
   },
   {
    "id": "fung",
    "level": 1,
    "enabled": true,
    "basis": "真菌性多继发于外伤",
    "when": [
     {
      "any": [
       {
        "src": "diagClass",
        "eq": "真菌性"
       },
       {
        "src": "typePattern",
        "regex": "水霉|鳃霉|绵霉"
       }
      ]
     }
    ],
    "text": "判别「{label}」：{symptom}，多因受伤继发，避免拉网损伤"
   },
   {
    "id": "nutri",
    "level": 2,
    "enabled": true,
    "basis": "营养或中毒类需排查饲料与毒素",
    "when": [
     {
      "any": [
       {
        "src": "diagClass",
        "eq": "营养/中毒"
       },
       {
        "src": "typePattern",
        "regex": "营养|中毒|毒素"
       }
      ]
     }
    ],
    "text": "判别「{label}」：{symptom}，排查饲料霉变与水质毒素"
   }
  ],
  "patrolRules": [
   {
    "id": "feed_stop",
    "level": 2,
    "enabled": true,
    "basis": "停食为病变前兆",
    "when": [
     {
      "src": "patrolField",
      "field": "feed",
      "eq": "停食"
     }
    ],
    "text": "巡塘 {date} 停食：停用或病变前兆，先查水质与病害"
   },
   {
    "id": "feed_less",
    "level": 1,
    "enabled": true,
    "basis": "减料需关注水质与吃食",
    "when": [
     {
      "src": "patrolField",
      "field": "feed",
      "eq": "减料"
     }
    ],
    "text": "巡塘 {date} 减料：关注溶氧、氨氮与吃食变化"
   },
   {
    "id": "death",
    "level": 2,
    "enabled": true,
    "basis": "巡塘记录到死亡数即需排查",
    "when": [
     {
      "src": "patrolNum",
      "field": "death",
      "op": ">",
      "value": 0
     }
    ],
    "text": "巡塘 {date} 死亡 {death}：排查病害与水质，必要时隔离"
   },
   {
    "id": "float",
    "level": 3,
    "enabled": true,
    "basis": "浮头为急性缺氧信号",
    "when": [
     {
      "src": "patrolText",
      "pattern": "浮头"
     }
    ],
    "text": "巡塘 {date} 发现浮头：立即全池增氧"
   },
   {
    "id": "hypoxia",
    "level": 2,
    "enabled": true,
    "basis": "缺氧记录需加强增氧",
    "when": [
     {
      "src": "patrolText",
      "pattern": "缺氧"
     },
     {
      "src": "patrolNotText",
      "pattern": "浮头"
     }
    ],
    "text": "巡塘 {date} 记录缺氧：加强夜间增氧与巡塘"
   },
   {
    "id": "abnormal",
    "level": 1,
    "enabled": true,
    "basis": "标记异常但无具体异常项，需人工跟进",
    "when": [
     {
      "src": "patrolField",
      "field": "severity",
      "eq": "异常"
     },
     {
      "src": "patrolEmpty",
      "fields": [
       "feed",
       "death"
      ]
     },
     {
      "src": "patrolNotText",
      "pattern": "浮头|缺氧"
     }
    ],
    "text": "巡塘 {date} 标记异常：{note40OrDefault}"
   }
  ]
 },
 "DEFAULT_LEDGER_SUBTYPES": {
  "water": [],
  "disease": [
   "细菌性",
   "病毒性",
   "寄生虫",
   "真菌性",
   "营养/中毒",
   "其他"
  ],
  "maint": [
   "改底",
   "清塘",
   "消毒",
   "解毒",
   "调水",
   "增氧",
   "肥水",
   "其他"
  ],
  "service": [
   "测水",
   "用药",
   "打样",
   "看鱼",
   "投喂",
   "其他"
  ],
  "patrol": []
 },
 "DEFAULT_COLLECTION_REASONS": [
  "代收货款",
  "代收运费",
  "代垫款归还",
  "服务费",
  "其他"
 ],
 "DEFAULT_PATROL_ISSUE_TYPES": [
  {
   "id": "water",
   "name": "水质问题",
   "items": [
    "溶氧偏低",
    "溶氧过高",
    "亚硝酸盐超标",
    "氨氮超标",
    "pH异常",
    "总碱度异常",
    "总硬度异常",
    "透明度异常",
    "水色异常",
    "水肥不来"
   ]
  },
  {
   "id": "weather",
   "name": "天气问题",
   "items": [
    "降温",
    "闷热",
    "暴雨",
    "连续阴雨",
    "温差过大",
    "倒藻"
   ]
  },
  {
   "id": "feed",
   "name": "吃食问题",
   "items": [
    "减料",
    "停食",
    "吃食不均",
    "吐料"
   ]
  },
  {
   "id": "oxygen",
   "name": "溶氧问题",
   "items": [
    "浮头",
    "缺氧",
    "泛塘",
    "应激"
   ]
  },
  {
   "id": "disease",
   "name": "病害问题",
   "items": [
    "出血",
    "烂鳃",
    "白鳃",
    "肠炎",
    "诺卡氏",
    "病毒性出血病",
    "死亡异常"
   ]
  },
  {
   "id": "pest",
   "name": "虫害问题",
   "items": [
    "车轮虫",
    "小瓜虫",
    "指环虫",
    "锚头鳋",
    "孢子虫"
   ]
  },
  {
   "id": "maint",
   "name": "养护问题",
   "items": [
    "改底",
    "清塘",
    "消毒",
    "解毒",
    "肥水",
    "调水",
    "增氧"
   ]
  },
  {
   "id": "other",
   "name": "其他",
   "items": []
  }
 ],
 "DEFAULT_WATER_METRICS": [
  {
   "id": "ph",
   "name": "pH值",
   "unit": "",
   "core": true,
   "enabled": true,
   "order": 1,
   "basis": "GB 11607-89 渔业水质标准 pH 6.5–8.5",
   "min": 0,
   "max": 14,
   "step": 0.1,
   "dir": "both",
   "level": 2,
   "tip": "最佳 7.5–8.5，过酸过碱影响摄食与药效",
   "okLo": 6.5,
   "okHi": 8.5,
   "bestLo": 7.5,
   "bestHi": 8.5,
   "critLo": 6,
   "critHi": 9
  },
  {
   "id": "o2",
   "name": "溶氧",
   "unit": "mg/L",
   "core": true,
   "enabled": true,
   "order": 2,
   "basis": "渔业水体溶氧经验值：理想≥5，<4 浮头，<3 高危，<2 死亡线",
   "min": 0,
   "max": 20,
   "step": 0.1,
   "dir": "low",
   "level": 3,
   "tip": "理想≥5，<4 易应激、<2 死亡线",
   "okLo": 5,
   "warnLo": 4,
   "critLo": 3,
   "fatalLo": 2,
   "okHi": 12
  },
  {
   "id": "nh3",
   "name": "氨氮",
   "unit": "mg/L",
   "core": true,
   "enabled": true,
   "order": 3,
   "basis": "GB 11607-89 非离子氨 ≤0.2mg/L",
   "min": 0,
   "max": 10,
   "step": 0.01,
   "dir": "high",
   "level": 2,
   "tip": "安全<0.2，高 pH 时毒性放大",
   "okHi": 0.2,
   "warnHi": 0.5,
   "critHi": 1
  },
  {
   "id": "no2",
   "name": "亚硝酸盐",
   "unit": "mg/L",
   "core": true,
   "enabled": true,
   "order": 4,
   "basis": "GB 11607-89 亚硝酸盐 ≤0.1mg/L",
   "min": 0,
   "max": 10,
   "step": 0.01,
   "dir": "high",
   "level": 2,
   "tip": "安全<0.1，偏高致褐血病",
   "okHi": 0.1,
   "warnHi": 0.2,
   "critHi": 0.5
  },
  {
   "id": "temp",
   "name": "水温",
   "unit": "℃",
   "core": false,
   "enabled": true,
   "order": 5,
   "basis": "常规养殖水温参考（按品种调整）",
   "min": 0,
   "max": 45,
   "step": 0.1,
   "dir": "both",
   "level": 1,
   "tip": "影响摄食与药效"
  },
  {
   "id": "trans",
   "name": "透明度",
   "unit": "cm",
   "core": false,
   "enabled": true,
   "order": 6,
   "basis": "水色肥瘦参考，一般 20–40cm",
   "min": 0,
   "max": 200,
   "step": 1,
   "dir": "both",
   "level": 1,
   "tip": "水色肥瘦参考，一般 20–40cm"
  },
  {
   "id": "hard",
   "name": "总硬度",
   "unit": "mg/L",
   "core": false,
   "enabled": true,
   "order": 7,
   "basis": "影响钙磷吸收与壳/骨骼发育",
   "min": 0,
   "max": 500,
   "step": 1,
   "dir": "both",
   "level": 1,
   "tip": "影响钙磷吸收与壳/骨骼发育"
  },
  {
   "id": "carbon",
   "name": "含碳量",
   "unit": "mg/L",
   "core": false,
   "enabled": true,
   "order": 8,
   "basis": "碳源，关系藻相与菌相平衡",
   "min": 0,
   "max": 100,
   "step": 0.1,
   "dir": "both",
   "level": 1,
   "tip": "碳源，关系藻相与菌相平衡"
  },
  {
   "id": "phosph",
   "name": "含磷量",
   "unit": "mg/L",
   "core": false,
   "enabled": true,
   "order": 9,
   "basis": "磷肥核心指标，过高易富营养化",
   "min": 0,
   "max": 10,
   "step": 0.01,
   "dir": "both",
   "level": 1,
   "tip": "磷肥核心指标，过高富营养化"
  }
 ],
 "DEFAULT_FISH_SPECIES": [
  {
   "id": "grass",
   "name": "草鱼",
   "cat": "四大家鱼",
   "common": true,
   "susceptible": [
    "草鱼出血病",
    "细菌性败血症",
    "烂鳃病",
    "肠炎病",
    "赤皮病"
   ],
   "note": "主养；草鱼出血病可于6月下旬注射灭活疫苗"
  },
  {
   "id": "black",
   "name": "青鱼",
   "cat": "四大家鱼",
   "common": true,
   "susceptible": [
    "赤皮病",
    "肠炎病",
    "烂鳃病"
   ],
   "note": "底层螺蛳食性；2龄鱼种易病"
  },
  {
   "id": "silver",
   "name": "鲢鱼",
   "cat": "四大家鱼",
   "common": true,
   "susceptible": [
    "细菌性败血症",
    "烂鳃病"
   ],
   "note": "上层滤食，控藻稳水"
  },
  {
   "id": "bighead",
   "name": "鳙鱼",
   "cat": "四大家鱼",
   "common": true,
   "susceptible": [
    "细菌性败血症",
    "烂鳃病"
   ],
   "note": "中上层滤食；花鲢"
  },
  {
   "id": "crucian",
   "name": "鲫鱼",
   "cat": "常规搭配",
   "common": true,
   "susceptible": [
    "细菌性败血症",
    "鲫造血器官坏死病"
   ],
   "note": "常见套养"
  },
  {
   "id": "yellowcat",
   "name": "黄颡鱼",
   "cat": "常规搭配",
   "common": true,
   "susceptible": [
    "细菌性败血症",
    "肠炎病"
   ],
   "note": "底层套养；湖南叫黄鸭叫、湖北叫汪刺鱼"
  },
  {
   "id": "bass",
   "name": "加州鲈",
   "cat": "名优特",
   "common": true,
   "susceptible": [
    "传染性脾肾坏死病(白肝白鳃)",
    "诺卡氏菌病(结节病)",
    "蛙虹彩病毒病(打转病)",
    "鲈弹状病毒病",
    "细菌性肠炎病"
   ],
   "note": "大口黑鲈；水质要求高，病毒病多无特效药"
  },
  {
   "id": "mandarin",
   "name": "鳜鱼",
   "cat": "名优特",
   "common": true,
   "susceptible": [
    "传染性脾肾坏死病(白肝白鳃)",
    "指环虫病",
    "细菌性败血症"
   ],
   "note": "俗称花鱼/桂花鱼；肉食性、不耐低氧"
  },
  {
   "id": "other",
   "name": "其他",
   "cat": "其他",
   "common": false,
   "susceptible": [],
   "note": "本流域少见品种，手动填写"
  }
 ],
 "DEFAULT_POND_LOG_TYPES": [
  "测水",
  "改底",
  "清塘",
  "消毒",
  "解毒",
  "调水",
  "增氧",
  "肥水",
  "投喂",
  "用药",
  "打样",
  "看鱼",
  "其他"
 ],
 "DEFAULT_OP_MODES": [
  "自建",
  "承包",
  "合伙",
  "合作社代养",
  "外包",
  "其他"
 ],
 "DEFAULT_FARM_MODES": [
  "精养",
  "混养",
  "套养",
  "生态养殖",
  "稻渔综合",
  "其他"
 ],
 "DEFAULT_WATER_SRCS": [
  "河水",
  "井水",
  "水库水",
  "自来水",
  "混合"
 ],
 "DEFAULT_SETTLE_METHODS": [
  "现结",
  "月结",
  "赊账",
  "预付"
 ],
 "DEFAULT_TRIGGER_REASONS": [
  {
   "id": "tg_patrol",
   "name": "巡塘发现",
   "tip": "巡塘观察到异常/关注，触发测水或处置",
   "group": "o_patrol_active"
  },
  {
   "id": "tg_etiology",
   "name": "病因排查",
   "tip": "已有症状/死亡，找病因引发的测水",
   "group": "o_patrol_target"
  },
  {
   "id": "tg_proactive",
   "name": "主动排查",
   "tip": "无异常，主动找问题/例行检测",
   "group": "o_patrol_active"
  },
  {
   "id": "tg_report",
   "name": "客户报障",
   "tip": "客户反映问题后上门或远程处置",
   "group": "o_biz_single"
  },
  {
   "id": "tg_premed",
   "name": "用药前基线",
   "tip": "用药前先测一次作对照基线",
   "group": "o_biz_single"
  },
  {
   "id": "tg_postmed",
   "name": "用药后复核",
   "tip": "用药后复测，验证效果/确认休药",
   "group": "o_patrol_target"
  },
  {
   "id": "tg_routine",
   "name": "常规预防",
   "tip": "定期预防性检测或用药",
   "group": "o_biz_single"
  },
  {
   "id": "tg_biz_check",
   "name": "经营单项检测",
   "tip": "经营侧的单独测水/侧重，整体测水流程的一个环节",
   "group": "o_biz_single"
  }
 ],
 "DEFAULT_TABOO_RULES": [
  {
   "id": "viral_no_insect",
   "name": "病毒性出血禁杀虫",
   "when": {
    "cls": "病毒性"
   },
   "forbid": [
    "用药杀虫"
   ],
   "sev": "high",
   "reason": "病毒性出血期杀虫会刺激鱼体、加重病情，官方明确禁止"
  },
  {
   "id": "viral_no_stimulant",
   "name": "病毒期避免刺激性消毒剂",
   "when": {
    "cls": "病毒性"
   },
   "forbid": [],
   "sev": "mid",
   "reason": "病毒性出血禁用刺激性强的消毒剂、避免大换水；宜温和碘制剂+内服抗病毒+稳水"
  },
  {
   "id": "bass_no_frequent",
   "name": "加州鲈避免大剂量频繁用药",
   "when": {
    "fishIds": [
     "bass",
     "mandarin"
    ]
   },
   "forbid": [],
   "sev": "mid",
   "reason": "名优特（鲈/鳜）应避免大剂量频繁使用消毒剂与杀虫药，以防应激死亡"
  },
  {
   "id": "rx_need_prescription",
   "name": "处方药须凭执业兽医处方",
   "when": {
    "rx": true
   },
   "forbid": [],
   "sev": "high",
   "reason": "处方药必须凭执业兽医处方使用，并记录处方号/兽医"
  }
 ],
 "DEFAULT_DIAGNOSIS_HINTS": {
  "虫害": "用药杀虫",
  "原虫类": "用药杀虫",
  "蠕虫类": "用药杀虫",
  "甲壳类": "用药杀虫",
  "病害": "用药治病",
  "真菌性": "用药治病",
  "细菌性": "用药治病",
  "病毒性": "用药治病",
  "营养/中毒": "调水"
 },
 "DEFAULT_MEDICATION_SPEC": [
  {
   "id": "drugName",
   "name": "兽药名称",
   "required": true,
   "tip": "如：戊二醛、恩诺沙星粉(水产用)、聚维酮碘"
  },
  {
   "id": "vendor",
   "name": "生产厂家",
   "required": false,
   "tip": "厂家名称"
  },
  {
   "id": "batch",
   "name": "产品批号",
   "required": false,
   "tip": "批号，用于追溯"
  },
  {
   "id": "dose",
   "name": "剂量/浓度",
   "required": true,
   "tip": "如：0.3mg/L 全池泼洒 / 15mg/kg 体重拌料"
  },
  {
   "id": "course",
   "name": "疗程",
   "required": false,
   "tip": "如：连用5–7天"
  },
  {
   "id": "withdraw",
   "name": "休药期(天)",
   "required": false,
   "tip": "有休药期的兽药必填；出鱼上市前须满足，质检会校验"
  },
  {
   "id": "operator",
   "name": "操作人员",
   "required": false,
   "tip": "用药人"
  },
  {
   "id": "rx",
   "name": "是否处方药",
   "required": false,
   "tip": "处方药须凭执业兽医处方",
   "type": "bool"
  },
  {
   "id": "rxNo",
   "name": "处方号/兽医",
   "required": false,
   "tip": "处方药时填写"
  },
  {
   "id": "diagnosis",
   "name": "诊断手段",
   "required": false,
   "tip": "镜检/解剖/药敏/PCR，可多选"
  }
 ],
 "DEFAULT_ORIGIN_GROUPS": [
  {
   "id": "o_patrol_active",
   "name": "巡塘·主动式",
   "tip": "非邀约、主动跑业务式巡塘，随机或按顺序，目的是发现问题",
   "color": "teal"
  },
  {
   "id": "o_patrol_target",
   "name": "巡塘·定向式",
   "tip": "因已发现问题，多时段/多周期反复定向检查（如一天三次测水）",
   "color": "amber"
  },
  {
   "id": "o_biz_single",
   "name": "经营单项",
   "tip": "单纯测水/侧重，整体测水流程的一个环节，针对性强",
   "color": "blue"
  }
 ],
 "DEFAULT_ACTIONS": [
  "用药杀虫",
  "用药治病",
  "消毒",
  "调水",
  "改底",
  "增氧",
  "解毒",
  "肥水",
  "内服药饵",
  "打样",
  "看鱼",
  "投喂"
 ],
 "DEFAULT_DASHBOARD_CFG": {
  "showTechRisk": true,
  "showDelivery": true,
  "showTodo": true,
  "showPlans": true,
  "showSummary": false,
  "showQuick": false
 },
 "DEFAULT_LEDGER_TABS": [
  "water",
  "disease",
  "maint",
  "patrol",
  "service",
  "delivery",
  "sale"
 ],
 "DEFAULT_SUBTYPE_KEYS": {
  "water": "water",
  "disease": "disease",
  "maint": "maint",
  "service": "service",
  "patrol": "patrol"
 },
 "DEFAULT_TRIGGER_GROUP": {
  "tg_patrol": "o_patrol_active",
  "tg_proactive": "o_patrol_active",
  "tg_etiology": "o_patrol_target",
  "tg_postmed": "o_patrol_target",
  "tg_report": "o_biz_single",
  "tg_premed": "o_biz_single",
  "tg_routine": "o_biz_single",
  "tg_biz_check": "o_biz_single"
 },
 "DEFAULT_REGION": {
  "province": "湖南省",
  "city": "常德市",
  "county": "安乡县",
  "town": "",
  "village": ""
 },
 "DEFAULT_PRODUCT_CATALOG": [
  {"name":"敌百虫","desc":"杀灭锚头鳋、中华蚤等寄生虫，对症用药","detail":"晶体敌百虫(90%原粉)化水全池泼洒，0.3-0.5亩/瓶(200g)，杀灭锚头鳋、中华蚤、指环虫等；虾蟹塘敏感慎用；休药期500度日。"},
  {"name":"阿维菌素","desc":"广谱驱杀虫，车轮虫、指环虫、烂鳃病防治","detail":"1%阿维菌素溶液按说明稀释全池泼洒，对车轮虫、指环虫、锚头鳋等广谱驱杀；缺氧、阴天禁用；休药期500度日。"},
  {"name":"硫酸铜","desc":"杀灭车轮虫、指环虫等纤毛虫","detail":"硫酸铜+硫酸亚铁(5:2)合剂化水泼洒，0.5-0.7亩/瓶，杀灭车轮虫、指环虫；用时注意溶氧，缺氧天禁用。"},
  {"name":"硫酸锌","desc":"杀灭锚头鳋等甲壳类寄生虫","detail":"硫酸锌粉化水全池泼洒，对锚头鳋等甲壳类寄生虫有效，按说明计量。"},
  {"name":"阿苯达唑","desc":"内服驱虫，绦虫、线虫","detail":"阿苯达唑粉拌料内服，每100kg鱼体重1g，连用3-5天，驱绦虫、线虫；休药期500度日。"},
  {"name":"吡喹酮","desc":"内服驱绦虫特效","detail":"吡喹酮粉剂拌料投喂，对绦虫病特效，按体重计量；休药期按说明。"},
  {"name":"氟苯尼考","desc":"细菌性败血症、肠炎、烂鳃","detail":"氟苯尼考粉内服拌料，每kg体重10-15mg，每日1-2次连用3-5天；治疗细菌性败血症、肠炎、烂鳃；休药期500度日。"},
  {"name":"恩诺沙星","desc":"细菌性感染内服，烂鳃肠炎","detail":"恩诺沙星粉内服，每kg体重5-10mg，连用3-5天；细菌性烂鳃、肠炎、出血；休药期约300度日。"},
  {"name":"大黄","desc":"中草药清热解毒，烂鳃肠炎","detail":"大黄粉化水泼洒或拌料，清热解毒，治疗细菌性烂鳃、肠炎；无休药期，绿色安全。"},
  {"name":"五倍子","desc":"中草药收敛止烂，烂鳃烂身","detail":"五倍子煮水全池泼洒，收敛止烂，治疗烂鳃、烂身；安全无残留。"},
  {"name":"板蓝根","desc":"中草药抗病毒，增强免疫","detail":"板蓝根煮水泼洒或拌料，抗病毒增强免疫，草鱼出血病辅助治疗。"},
  {"name":"黄芩苷","desc":"中草药抗病毒、免疫调节","detail":"黄芩提取物，抗病毒、免疫调节，病毒性疾病辅助治疗，拌料泼洒均可。"},
  {"name":"二氧化氯","desc":"全池消毒首选，广谱无残留","detail":"二氧化氯泡腾片0.5-1亩/片化水全池泼洒，杀灭细菌病毒；常规消毒每15-20天一次；无残留，苗期可用。"},
  {"name":"聚维酮碘","desc":"水体消毒温和型，不伤苗","detail":"聚维酮碘溶液0.5-1亩/瓶稀释泼洒；温和不伤苗，苗期消毒首选；阴雨天勿用。"},
  {"name":"生石灰","desc":"清塘消毒改底，调pH","detail":"生石灰化水泼洒：清塘每亩150-200kg，养殖期改底每亩15-20kg，调pH；干塘清塘后暴晒。"},
  {"name":"漂白粉","desc":"清塘消毒，杀灭野杂鱼病菌","detail":"漂白粉清塘每亩60-80kg化水全池泼洒，杀灭野杂鱼、病菌；清塘专用。"},
  {"name":"高锰酸钾","desc":"水体消毒氧化","detail":"高锰酸钾稀释泼洒，氧化消毒，0.5亩/袋；慎用，浓度过高伤苗。"},
  {"name":"过硫酸氢钾","desc":"改底氧化型，分解有机质","detail":"过硫酸氢钾底改0.5-1亩/包抛撒或化水，氧化分解有机质，除黑臭降COD；每10-15天一次。"},
  {"name":"腐殖酸钠","desc":"改底调水，吸附降解有害物","detail":"腐殖酸钠每亩2-3kg泼洒或干撒，吸附降解有害物质，改良底质；肥水改底两用。"},
  {"name":"沸石粉","desc":"改底吸附，降氨氮亚盐","detail":"沸石粉每亩10-15kg泼洒或干撒，吸附氨氮、亚盐，改良底质。"},
  {"name":"芽孢杆菌","desc":"分解有机质，改底除臭降氨氮","detail":"芽孢杆菌拌土干撒或化水泼洒，分解有机质，降氨氮亚盐除臭；每10-15天一次。"},
  {"name":"枯草芽孢杆菌","desc":"分解有机质改底","detail":"枯草芽孢杆菌分解有机质，改底除臭，降氨氮；每10天一次。"},
  {"name":"光合细菌","desc":"调水培菌，降氨氮，改良水质","detail":"光合细菌20kg/桶稀释泼洒，每亩2-3kg，降氨氮改良水质，水色茶褐色常用；晴天花塘泼。"},
  {"name":"EM菌","desc":"调水降亚硝酸盐，稳pH","detail":"EM菌原液稀释泼洒，降亚硝酸盐稳pH，水色浑浊时调水；每15天一次。"},
  {"name":"乳酸菌","desc":"拌料防肠道病，促消化","detail":"乳酸菌拌料，每kg饲料2-5g连用5-7天，防肠炎白便，促消化。"},
  {"name":"硝化细菌","desc":"降亚硝酸盐，稳定水质","detail":"硝化细菌制剂降亚硝酸盐、稳定水质；配合EM菌使用效果更好。"},
  {"name":"花生麸","desc":"肥水培藻常用，碳氮比好","detail":"花生麸泡水发酵后泼洒，肥水培藻每亩5-10kg，培饵料生物；搭配无机肥使用。"},
  {"name":"氨基酸肥水膏","desc":"快速肥水培藻，培藻稳水","detail":"氨基酸肥水膏每亩1-2kg化水泼洒，快速培藻肥水；天气不稳也安全。"},
  {"name":"硅藻净","desc":"培硅藻水色，苗期好水","detail":"硅藻净/硅藻土每亩1-2kg，培硅藻水色，苗期硅藻水好；搭配藻种使用。"},
  {"name":"藻种","desc":"培藻补藻，优良藻相","detail":"藻种(硅藻/绿藻)泼洒补藻，培优良藻相；新塘、倒藻后补藻用。"},
  {"name":"磷酸二氢钾","desc":"肥水无机肥，补磷培藻","detail":"磷酸二氢钾每亩1-2kg化水泼洒，培藻补磷；无机肥搭配有机肥。"},
  {"name":"碳源","desc":"肥水补碳，培藻稳水","detail":"糖蜜等碳源每亩2-3kg泼洒，补碳培藻稳水；阴雨天培水用。"},
  {"name":"红糖","desc":"急救调水抗应激","detail":"红糖化水泼洒，抗应激急救调水，每亩2-3kg；拌料促食欲。"},
  {"name":"葡萄糖","desc":"急救解毒促恢复","detail":"葡萄糖化水泼洒，解毒急救，阴雨天防应激；拌料促恢复。"},
  {"name":"泼洒姜","desc":"抗应激防病，温和安全","detail":"泼洒姜化水泼洒，抗应激防病，换季降温泼洒；温和安全无休药期。"},
  {"name":"有机酸解毒剂","desc":"解毒调水，降重金属","detail":"有机酸(柠檬酸)化水泼洒，解毒降重金属调水；倒藻、用药后解毒。"},
  {"name":"硫代硫酸钠","desc":"解毒除氯，自来水用","detail":"硫代硫酸钠化水泼洒，解毒除氯，含氯水体/自来水解毒；每亩1-2kg。"},
  {"name":"小苏打","desc":"调水稳pH，缓解应激","detail":"小苏打(碳酸氢钠)化水泼洒，稳pH缓解应激；每亩3-5kg。"},
  {"name":"明矾","desc":"净水絮凝沉降浑浊","detail":"明矾化水泼洒，净水絮凝沉降浑浊，每亩1-2kg；雨天浑水用。"},
  {"name":"渔用维生素C","desc":"抗应激解毒，运输前后用","detail":"维生素C粉拌料每kg饲料1-2g，泼洒每亩100-200g，抗应激解毒，运输前后用。"},
  {"name":"多维","desc":"抗应激促恢复，换季用","detail":"多维粉剂拌料每kg饲料1-2g连用5-7天，抗应激促恢复，换季、运输前后用。"},
  {"name":"黄芪多糖","desc":"免疫增强抗病毒","detail":"黄芪多糖拌料或泼洒，增强免疫抗病毒；病毒病、应激期辅助。"},
  {"name":"脱壳素","desc":"虾蟹脱壳期补钙硬壳","detail":"脱壳素(离子钙)化水泼洒，虾蟹脱壳期补钙硬壳促蜕壳翻倍；每亩1-2kg，脱壳期连用3-5天。"},
  {"name":"离子钙","desc":"补钙硬壳，蜕壳期用","detail":"离子钙泼洒补钙硬壳，脱壳期、蜕壳期用；每亩1-2kg。"},
  {"name":"草鱼出血灭活疫苗","desc":"草鱼出血病免疫，注射用","detail":"草鱼出血病灭活疫苗注射接种，按体重计量，1龄鱼种注射；出血病流行期前免疫。"}
 ]
};

// 原版知识图鉴数据：水质比色卡 + 藻类图鉴（从 app.js 提取）
module.exports = {
 "COLOR_CARD_DATA": {
  "ph": {
   "name": "pH 试纸 / 试剂比色卡",
   "unit": "",
   "reagent": "百里香酚蓝等混合指示剂",
   "note": "酸红 / 中黄 / 碱绿——与试剂盒色阶一致；系统阈值线叠加其上（安全 6.5–8.5，警戒 6.0–9.0）",
   "dir": "both",
   "safe": [
    6.5,
    8.5
   ],
   "warn": [
    6,
    9
   ],
   "steps": [
    {
     "v": 1,
     "color": "#d32f2f",
     "label": "强酸性",
     "advice": "偏酸：多为有机质过熟/酸雨底污，生石灰 15–20 斤/亩调 pH 并解毒"
    },
    {
     "v": 3,
     "color": "#e0642c",
     "label": "酸性",
     "advice": "偏酸：多为有机质过熟/酸雨底污，生石灰 15–20 斤/亩调 pH 并解毒"
    },
    {
     "v": 5,
     "color": "#e8a13a",
     "label": "弱酸性",
     "advice": "偏酸：多为有机质过熟/酸雨底污，生石灰 15–20 斤/亩调 pH 并解毒"
    },
    {
     "v": 6.5,
     "color": "#d9c23a",
     "label": "中性偏酸",
     "advice": "pH 正常，保持 7.0–8.5 适宜区间"
    },
    {
     "v": 7,
     "color": "#c9cf3a",
     "label": "中性",
     "advice": "pH 正常，保持 7.0–8.5 适宜区间"
    },
    {
     "v": 8,
     "color": "#7fae4a",
     "label": "弱碱性",
     "advice": "pH 正常，保持 7.0–8.5 适宜区间"
    },
    {
     "v": 9,
     "color": "#3f9e5f",
     "label": "碱性",
     "advice": "偏碱：蓝藻高发信号，补菌稳水、少量多次换水，忌大生石灰"
    },
    {
     "v": 11,
     "color": "#2f7e9e",
     "label": "强碱性",
     "advice": "偏碱：蓝藻高发信号，补菌稳水、少量多次换水，忌大生石灰"
    },
    {
     "v": 14,
     "color": "#3a4ea8",
     "label": "过碱性",
     "advice": "偏碱：蓝藻高发信号，补菌稳水、少量多次换水，忌大生石灰"
    }
   ]
  },
  "nh3": {
   "name": "氨氮比色卡（纳氏试剂）",
   "unit": "mg/L",
   "reagent": "纳氏试剂（碘化汞钾）",
   "note": "淡黄 → 深黄棕；≥0.2 警戒、≥0.5 危险（普通淡水鱼规范）",
   "dir": "up",
   "safe": [
    0,
    0.2
   ],
   "warn": [
    0.2,
    0.5
   ],
   "steps": [
    {
     "v": 0,
     "color": "#f5f0e0",
     "label": "无色",
     "advice": "氨氮正常，保持底质清爽"
    },
    {
     "v": 0.1,
     "color": "#e8dca0",
     "label": "极淡黄",
     "advice": "氨氮正常，保持底质清爽"
    },
    {
     "v": 0.2,
     "color": "#e0c860",
     "label": "淡黄（警戒线）",
     "advice": "氨氮偏高：加强增氧，补充硝化细菌，控料并排查底质"
    },
    {
     "v": 0.5,
     "color": "#d8a840",
     "label": "黄（危险线）",
     "advice": "氨氮严重超标：立即增氧 + 泼洒有机酸解毒，沸石粉/光合细菌吸附，控料停料"
    },
    {
     "v": 1,
     "color": "#c08030",
     "label": "橙黄",
     "advice": "氨氮严重超标：立即增氧 + 泼洒有机酸解毒，沸石粉/光合细菌吸附，控料停料"
    },
    {
     "v": 2,
     "color": "#a86828",
     "label": "深黄棕（重度）",
     "advice": "氨氮严重超标：立即增氧 + 泼洒有机酸解毒，沸石粉/光合细菌吸附，控料停料"
    }
   ]
  },
  "no2": {
   "name": "亚硝酸盐比色卡",
   "unit": "mg/L",
   "reagent": "N-1-萘胺对氨基苯磺酸法",
   "note": "淡粉 → 深粉紫；≥0.1 警戒、≥0.2 危险（普通淡水鱼规范）",
   "dir": "up",
   "safe": [
    0,
    0.1
   ],
   "warn": [
    0.1,
    0.2
   ],
   "steps": [
    {
     "v": 0,
     "color": "#f5ecf0",
     "label": "无色",
     "advice": "亚盐正常，保持增氧与底质管理"
    },
    {
     "v": 0.05,
     "color": "#f0d0d8",
     "label": "极淡粉",
     "advice": "亚盐正常，保持增氧与底质管理"
    },
    {
     "v": 0.1,
     "color": "#e8a8c0",
     "label": "淡粉（警戒线）",
     "advice": "亚盐偏高：加强增氧改底，泼洒多维抗应激，控料"
    },
    {
     "v": 0.2,
     "color": "#d070a0",
     "label": "粉（危险线）",
     "advice": "亚盐危险：底质恶化信号——立即改底增氧，泼盐度缓冲（食盐 3–5 斤/亩应急），补菌降盐"
    },
    {
     "v": 0.5,
     "color": "#b04a80",
     "label": "深粉紫",
     "advice": "亚盐危险：底质恶化信号——立即改底增氧，泼盐度缓冲（食盐 3–5 斤/亩应急），补菌降盐"
    },
    {
     "v": 1,
     "color": "#8a2f66",
     "label": "紫红（重度）",
     "advice": "亚盐危险：底质恶化信号——立即改底增氧，泼盐度缓冲（食盐 3–5 斤/亩应急），补菌降盐"
    }
   ]
  },
  "tp": {
   "name": "总磷比色卡（钼蓝法）",
   "unit": "mg/L",
   "reagent": "钼酸铵 + 抗坏血酸（钼蓝法）",
   "note": "无色 → 蓝色渐深；≥0.05 警戒富营养化、≥0.1 危险（淡水养殖经验阈值）。总磷高是蓝藻水华的营养基础",
   "dir": "up",
   "safe": [
    0,
    0.05
   ],
   "warn": [
    0.05,
    0.1
   ],
   "steps": [
    {
     "v": 0,
     "color": "#f2f6f4",
     "label": "无色",
     "advice": "总磷正常，保持氮磷平衡"
    },
    {
     "v": 0.02,
     "color": "#d7e9e4",
     "label": "极淡蓝",
     "advice": "总磷正常，保持氮磷平衡"
    },
    {
     "v": 0.05,
     "color": "#9fc9d6",
     "label": "淡蓝（警戒线）",
     "advice": "总磷偏高：蓝藻水华风险上升，控磷肥、加强换水与生物控藻"
    },
    {
     "v": 0.1,
     "color": "#5fa7c4",
     "label": "蓝（危险线）",
     "advice": "总磷严重超标：富营养化风险高，立即停施磷肥、换水 1/3，补菌稳水并控料"
    },
    {
     "v": 0.3,
     "color": "#2f7fa8",
     "label": "深蓝",
     "advice": "总磷严重超标：富营养化风险高，立即停施磷肥、换水 1/3，补菌稳水并控料"
    },
    {
     "v": 0.5,
     "color": "#1b5480",
     "label": "墨蓝（重度）",
     "advice": "总磷严重超标：富营养化风险高，立即停施磷肥、换水 1/3，补菌稳水并控料"
    }
   ]
  },
  "alk": {
   "name": "总碱度快速比色卡",
   "unit": "mg/L（CaCO₃）",
   "reagent": "快速比色包（精确值以酸碱滴定法为准）",
   "note": "淡水养殖适宜 50–200 mg/L（CaCO₃）；<20 偏酸不稳定、>300 偏碱。色阶为快速参考，精确值建议滴定复测",
   "dir": "both",
   "safe": [
    50,
    200
   ],
   "warn": [
    20,
    300
   ],
   "steps": [
    {
     "v": 0,
     "color": "#fde8d0",
     "label": "极低·强酸",
     "advice": "碱度过低：pH 剧烈波动、虾蟹脱壳困难，少量多次泼生石灰 10–15 斤/亩并解毒"
    },
    {
     "v": 20,
     "color": "#f9cf9a",
     "label": "偏酸（下限）",
     "advice": "碱度略偏：接近适宜区间边缘，注意换水与菌相平衡"
    },
    {
     "v": 50,
     "color": "#d8e7a8",
     "label": "适宜下限",
     "advice": "总碱度适宜，缓冲力强、水质稳定"
    },
    {
     "v": 120,
     "color": "#a8d08f",
     "label": "适宜",
     "advice": "总碱度适宜，缓冲力强、水质稳定"
    },
    {
     "v": 200,
     "color": "#8fc4c0",
     "label": "适宜上限",
     "advice": "总碱度适宜，缓冲力强、水质稳定"
    },
    {
     "v": 300,
     "color": "#7fa8cf",
     "label": "偏碱",
     "advice": "碱度略偏：接近适宜区间边缘，注意换水与菌相平衡"
    },
    {
     "v": 500,
     "color": "#6b85bd",
     "label": "强碱",
     "advice": "碱度过高：偏碱、蓝藻高发，换水降碱、补有机酸稳水"
    }
   ]
  },
  "hard": {
   "name": "总硬度快速比色卡",
   "unit": "mg/L（CaCO₃）",
   "reagent": "快速比色包（精确值以 EDTA 滴定法为准）",
   "note": "淡水养殖适宜 50–250 mg/L（CaCO₃）；<30 软水偏酸、>350 硬水。色阶为快速参考，精确值建议滴定复测",
   "dir": "both",
   "safe": [
    50,
    250
   ],
   "warn": [
    30,
    350
   ],
   "steps": [
    {
     "v": 0,
     "color": "#f0e6d8",
     "label": "极软水",
     "advice": "硬度过低：软水偏酸、虾蟹壳软，补钙（石膏/氯化钙）并稳碱度"
    },
    {
     "v": 30,
     "color": "#e0d6b8",
     "label": "软水（下限）",
     "advice": "硬度略偏：注意钙磷平衡"
    },
    {
     "v": 50,
     "color": "#c8d8a0",
     "label": "适宜下限",
     "advice": "总硬度适宜，利于钙磷吸收与壳/骨骼发育"
    },
    {
     "v": 150,
     "color": "#a2c98a",
     "label": "适宜",
     "advice": "总硬度适宜，利于钙磷吸收与壳/骨骼发育"
    },
    {
     "v": 250,
     "color": "#89bd9a",
     "label": "适宜上限",
     "advice": "总硬度适宜，利于钙磷吸收与壳/骨骼发育"
    },
    {
     "v": 350,
     "color": "#c9a878",
     "label": "硬水",
     "advice": "硬度略偏：注意钙磷平衡"
    },
    {
     "v": 500,
     "color": "#b08252",
     "label": "极硬水",
     "advice": "硬度过高：易结垢、影响摄食，换水降硬、避免与高磷肥同用"
    }
   ]
  }
 },
 "ALGAE_DICT": [
  {
   "id": "mc",
   "name": "铜绿微囊藻",
   "latin": "Microcystis aeruginosa",
   "group": "蓝藻门",
   "img": "assets/algae/algae_mc.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cyanobacteria.webp",
   "feat": "群体蓝绿色藻团，直径 0.5–2mm，气囊明显；水面成「铜绿水」或墨绿色膜状。西洞庭湖第一优势种",
   "harm": "产微囊藻毒素（肝毒素）；夜间耗氧致泛塘",
   "manage": "遮光（腐殖酸钠）+ 换水 1/3 + 有机酸解毒；蓝藻死亡期严禁大生石灰",
   "level": 3,
   "temp": "暖水型 25–35℃",
   "eco": "危险"
  },
  {
   "id": "mg",
   "name": "银灰平裂藻",
   "latin": "Merismopedia glauca",
   "group": "蓝藻门",
   "img": "assets/algae/algae_mg.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cyanobacteria.webp",
   "feat": "8–32 细胞扁平群体，显微镜下蓝绿色棋盘状排列；西洞庭湖第二优势种",
   "harm": "富营养指示藻，爆发耗氧快",
   "manage": "控料改底，芽孢杆菌定期补菌",
   "level": 1,
   "temp": "适温型 20–30℃",
   "eco": "警戒"
  },
  {
   "id": "mt",
   "name": "微小平裂藻",
   "latin": "Merismopedia tenuissima",
   "group": "蓝藻门",
   "img": "assets/algae/algae_mt.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cyanobacteria.webp",
   "feat": "群体小，显微镜下蓝绿细颗粒；洞庭湖区优势种之一",
   "harm": "富营养指示，爆发时透明度骤降",
   "manage": "换水控磷，改底减料",
   "level": 1,
   "temp": "适温型 20–30℃",
   "eco": "警戒"
  },
  {
   "id": "af",
   "name": "卷曲鱼腥藻",
   "latin": "Anabaena circinalis",
   "group": "蓝藻门",
   "img": "assets/algae/algae_af.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cyanobacteria.webp",
   "feat": "丝状群体，显微镜下见异形胞；水色蓝绿粘稠，塘面成「抹茶水」",
   "harm": "产藻毒素；大量死亡致缺氧中毒",
   "manage": "换水 + 补菌控磷；高温期提前控营养盐",
   "level": 2,
   "temp": "暖水型 25–32℃",
   "eco": "危险"
  },
  {
   "id": "af2",
   "name": "水华鱼腥藻",
   "latin": "Anabaena flos-aquae",
   "group": "蓝藻门",
   "img": "assets/algae/algae_af2.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cyanobacteria.webp",
   "feat": "丝状群体顶端膨大成「鱼腥藻群体」，水色蓝绿发粘",
   "harm": "产毒素，夜间耗氧高",
   "manage": "换水遮光补菌；严禁生石灰扫荡",
   "level": 2,
   "temp": "暖水型 25–32℃",
   "eco": "危险"
  },
  {
   "id": "pt",
   "name": "小席藻",
   "latin": "Phormidium tenue",
   "group": "蓝藻门",
   "img": "assets/algae/algae_pt.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cyanobacteria.webp",
   "feat": "丝状不具鞘，显微镜下蓝绿丝体；洞庭湖区优势种，塘面浮蓝膜",
   "harm": "遮光抑藻、夜间耗氧；分解期产氨氮硫化氢",
   "manage": "物理打捞 + 换水；芽孢杆菌分解，控磷控氮",
   "level": 2,
   "temp": "适温型 18–30℃",
   "eco": "警戒"
  },
  {
   "id": "sd",
   "name": "二形栅藻",
   "latin": "Scenedesmus dimorphus",
   "group": "绿藻门",
   "img": "assets/algae/algae_sd.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chlorophyte.png",
   "feat": "4–8 细胞单列群体，具两型细胞；西洞庭湖优势种，「嫩绿水」组成",
   "harm": "本身是好水信号；过度繁殖水色过浓",
   "manage": "少量换水维持水色嫩爽",
   "level": 0,
   "temp": "适温型 15–30℃",
   "eco": "有益"
  },
  {
   "id": "sq",
   "name": "四尾栅藻",
   "latin": "Scenedesmus quadricauda",
   "group": "绿藻门",
   "img": "assets/algae/algae_sq.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chlorophyte.png",
   "feat": "群体末端细胞伸出两尾状突起，显微镜下绿色刺球状",
   "harm": "富营养指示，附着过多透明度下降",
   "manage": "控源控磷，改底减料",
   "level": 1,
   "temp": "适温型 15–30℃",
   "eco": "有益"
  },
  {
   "id": "cc",
   "name": "十字藻",
   "latin": "Crucigenia apiculata",
   "group": "绿藻门",
   "img": "assets/algae/algae_cc.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chlorophyte.png",
   "feat": "4 细胞十字形群体，细胞具尖角；西洞庭湖优势种",
   "harm": "低毒，好水组成藻",
   "manage": "维持即可，无需处理",
   "level": 0,
   "temp": "适温型 18–30℃",
   "eco": "有益"
  },
  {
   "id": "as",
   "name": "集星藻",
   "latin": "Actinastrum hantzschii",
   "group": "绿藻门",
   "img": "assets/algae/algae_as.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chlorophyte.png",
   "feat": "群体星状辐射排列，显微镜下绿色星团；西洞庭湖优势种",
   "harm": "群体过大遮光，分解耗氧",
   "manage": "换水补菌控磷",
   "level": 1,
   "temp": "适温型 18–30℃",
   "eco": "有益"
  },
  {
   "id": "ch",
   "name": "小球藻",
   "latin": "Chlorella",
   "group": "绿藻门",
   "img": "assets/algae/algae_ch.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chlorophyte.png",
   "feat": "单细胞圆球形，显微镜下绿色圆粒均匀；「老绿水」优势种，透明度 20–30cm",
   "harm": "本身低毒；过度繁殖水色过浓、夜间耗氧",
   "manage": "少量多次换水 + 补 EM/芽孢；维持水色嫩爽",
   "level": 1,
   "temp": "适温型 15–32℃",
   "eco": "有益"
  },
  {
   "id": "vo",
   "name": "团藻",
   "latin": "Volvox",
   "group": "绿藻门",
   "img": "assets/algae/algae_vo.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chlorophyte.png",
   "feat": "群体呈空心球状数千细胞，显微镜下绿色透明球体；富营养化指示藻",
   "harm": "本身低毒，群体过多水色浑浊",
   "manage": "控磷控氮，定期换水",
   "level": 1,
   "temp": "适温型 18–30℃",
   "eco": "有益"
  },
  {
   "id": "cl",
   "name": "衣藻",
   "latin": "Chlamydomonas",
   "group": "绿藻门",
   "img": "assets/algae/algae_cl.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_cl.jpg",
   "feat": "单细胞具两根鞭毛，显微镜下绿色梨形；春季水温回升时爆发",
   "harm": "低毒但水色差，死亡期耗氧",
   "manage": "自然消退，定期换水即可",
   "level": 0,
   "temp": "适温型 12–28℃",
   "eco": "有益"
  },
  {
   "id": "au",
   "name": "颗粒直链藻",
   "latin": "Aulacoseira granulata",
   "group": "硅藻门",
   "img": "assets/algae/algae_au.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chromista.jpg",
   "feat": "壳面具颗粒状突起，链状群体；洞庭湖「三口水系」第一优势种",
   "harm": "硅藻水是好水信号；死亡倒藻时耗氧剧增",
   "manage": "保持硅藻水为理想水色；倒藻时立即增氧解毒",
   "level": 0,
   "temp": "冷水型 <22℃",
   "eco": "有益"
  },
  {
   "id": "ct",
   "name": "科曼小环藻",
   "latin": "Cyclotella comensis",
   "group": "硅藻门",
   "img": "assets/algae/algae_ct.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chromista.jpg",
   "feat": "壳面同心圆纹，显微镜下精致圆环；洞庭湖区优势种",
   "harm": "硅藻水组成，好水信号",
   "manage": "维持硅藻水即无需处理",
   "level": 0,
   "temp": "冷水型 <22℃",
   "eco": "有益"
  },
  {
   "id": "fl",
   "name": "羽纹脆杆藻",
   "latin": "Fragilaria pinnata",
   "group": "硅藻门",
   "img": "assets/algae/algae_fl.png",
   "anatomyImg": "assets/algae/anatomy/anatomy_chromista.jpg",
   "feat": "壳面船形具羽纹，链状群体；西洞庭湖优势种，底栖附着",
   "harm": "附着过多 → 透明度下降、水体偏瘦",
   "manage": "硅藻水是好水；过密时少量换水",
   "level": 0,
   "temp": "适温型 10–25℃",
   "eco": "有益"
  },
  {
   "id": "ns",
   "name": "简单舟形藻",
   "latin": "Navicula simplex",
   "group": "硅藻门",
   "img": "assets/algae/algae_ns.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chromista.jpg",
   "feat": "壳面船形对称，壁有纵纹；西洞庭湖优势种",
   "harm": "底栖硅藻，附着过多透明度下降",
   "manage": "硅藻水是好水；过密时少量换水",
   "level": 0,
   "temp": "适温型 10–25℃",
   "eco": "有益"
  },
  {
   "id": "sa",
   "name": "尖针杆藻",
   "latin": "Synedra acus",
   "group": "硅藻门",
   "img": "assets/algae/algae_sa.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chromista.jpg",
   "feat": "壳面针状细长，链状群体；西洞庭湖优势种",
   "harm": "低温早春优势硅藻，水体偏瘦信号",
   "manage": "早春追肥（藻种 + 磷肥）促硅藻繁殖",
   "level": 0,
   "temp": "冷水型 <20℃",
   "eco": "有益"
  },
  {
   "id": "co",
   "name": "卵形隐藻",
   "latin": "Cryptomonas ovata",
   "group": "隐藻门",
   "img": "assets/algae/algae_co.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_chromista.jpg",
   "feat": "细胞具 2–4 根等长鞭毛，显微镜下橄榄绿梭形；「红茶色水 / 红褐色水」元凶，西洞庭湖优势种",
   "harm": "本身低毒；水色发红影响光合与水质判断",
   "manage": "换水 + 遮光 + 补菌；红水期慎杀虫（隐藻易被车轮虫附生）",
   "level": 2,
   "temp": "适温型 15–28℃",
   "eco": "警戒"
  },
  {
   "id": "eg",
   "name": "裸藻",
   "latin": "Euglena",
   "group": "裸藻门",
   "img": "assets/algae/algae_eg.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_eg.jpg",
   "feat": "纺锤形具一根鞭毛，显微镜下红绿梭形；「红绿色水 / 酱油水」元凶",
   "harm": "水色酱油红、透明度极低；死亡期耗氧剧增",
   "manage": "红水期立即换水 1/3 + 有机酸解毒；严禁生石灰",
   "level": 2,
   "temp": "暖水型 22–32℃",
   "eco": "警戒"
  },
  {
   "id": "ta",
   "name": "囊裸藻",
   "latin": "Trachelomonas",
   "group": "裸藻门",
   "img": "assets/algae/algae_ta.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_eg.jpg",
   "feat": "具硅质胞囊，显微镜下球形带刺；裸藻水晚期优势种",
   "harm": "水色酱油红加深，底质恶化信号",
   "manage": "换水 + 改底 + 补菌三步",
   "level": 2,
   "temp": "暖水型 22–32℃",
   "eco": "警戒"
  },
  {
   "id": "pd",
   "name": "多甲藻",
   "latin": "Peridinium",
   "group": "甲藻门",
   "img": "assets/algae/algae_pd.jpg",
   "anatomyImg": "assets/algae/anatomy/anatomy_dino.png",
   "feat": "具两条不等长鞭毛与甲板，显微镜下菱形带花纹；水温 20–28℃ 爆发，「红水」",
   "harm": "产甲藻毒素风险；夜间耗氧高；倒藻致泛塘",
   "manage": "红水期换水解毒增氧；高温期慎用硫酸铜（甲藻易倒）",
   "level": 3,
   "temp": "适温型 20–28℃",
   "eco": "危险"
  }
 ],
 "ALGAE_GROUP_DESC": {
  "硅藻门": "好水核心：硅藻为主的水体透明度高、溶氧足，是养殖理想水色；低温期占优。",
  "绿藻门": "好水信号：绿藻（嫩绿/老绿水）是常见优势类群，适度繁殖稳定水质，过浓需控料换水。",
  "隐藻门": "警戒：隐藻大量繁殖使水呈红褐/红茶色，影响光合与水质判断，需换水遮光补菌。",
  "裸藻门": "警戒：裸藻水呈黄绿/酱油色，透明度极低，死亡期耗氧剧增，需及时换水解毒。",
  "甲藻门": "危险：甲藻（多甲藻等）可致红水并产甲藻毒素，倒藻泛塘风险高，慎用药物。",
  "蓝藻门": "危险为主：高温富营养期爆发，微囊藻/鱼腥藻产毒素、夜间耗氧，是重点防控门类。"
 }
};

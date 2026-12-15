-- ============================================================
-- 鱼塘客户管理系统 — 数据库建表脚本 v2.0（合并优化版）
-- 数据库：MySQL
-- 表总数：39（从 v1.0 的 54 张合并优化，移除售卖模块）
-- 生成日期：2026-12-14
-- ============================================================

-- ===== 一、业务数据表（11 张） =====

-- 1. customers — 客户主数据
CREATE TABLE IF NOT EXISTS customers (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  phone         VARCHAR(20),
  wechat        VARCHAR(100),
  wechat_id     VARCHAR(100),
  email         VARCHAR(200),
  address       TEXT,
  lat           DECIMAL(10,7),
  lng           DECIMAL(10,7),
  region_code   VARCHAR(12),
  cust_type     VARCHAR(30),
  level         VARCHAR(20),
  settle_method VARCHAR(20),
  tags          JSON,
  profile       JSON,
  avatar_file_id INTEGER,
  credit_limit  DECIMAL(12,2),
  payment_terms VARCHAR(50),
  source        VARCHAR(50),
  owner_user_id INTEGER,
  remark        TEXT,
  birthday      DATE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP
);
CREATE INDEX idx_customers_region ON customers(region_code);
CREATE INDEX idx_customers_type ON customers(cust_type);
CREATE INDEX idx_customers_level ON customers(level);
CREATE INDEX idx_customers_phone ON customers(phone);
CREATE INDEX idx_customers_name ON customers(name);

-- 2. customer_ponds — 客户塘口
CREATE TABLE IF NOT EXISTS customer_ponds (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  customer_id     INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name            VARCHAR(100) NOT NULL,
  area            DECIMAL(10,2),
  depth           DECIMAL(4,1),
  species         VARCHAR(30),
  stock_count     INTEGER,
  stock_weight    DECIMAL(10,2),
  stock_spec      VARCHAR(50),
  yield           DECIMAL(10,2),
  yield_per_mu    DECIMAL(10,2),
  silt            DECIMAL(4,1),
  aer_count       INTEGER,
  aer_power       VARCHAR(50),
  water_src       VARCHAR(30),
  water_type      VARCHAR(50),
  temperature     DECIMAL(4,1),
  feed_code       VARCHAR(100),
  health_code     VARCHAR(100),
  feed_plan       TEXT,
  poly_species    JSON,
  harvest_spec    VARCHAR(100),
  seed_date       DATE,
  seed_count      INTEGER,
  seed_spec       VARCHAR(50),
  seed_batch      VARCHAR(100),
  seed_src        VARCHAR(100),
  harvest         DECIMAL(10,2),
  farm_mode       VARCHAR(30),
  op_mode         VARCHAR(30),
  manager         VARCHAR(50),
  loc_note        TEXT,
  withdraw_days   INTEGER,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ponds_customer ON customer_ponds(customer_id);
CREATE INDEX idx_ponds_species ON customer_ponds(species);

-- 3. products — 产品主数据
CREATE TABLE IF NOT EXISTS products (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(100) NOT NULL,
  cat_id          VARCHAR(20),
  brand_id        VARCHAR(50),
  spec            TEXT,
  price           DECIMAL(12,2),
  stock           DECIMAL(12,2),
  unit            VARCHAR(20),
  sub_spec_unit   VARCHAR(20),
  weight_unit     VARCHAR(20),
  sub_weight_unit VARCHAR(20),
  `desc`          TEXT,
  enabled         TINYINT(1) DEFAULT 1,
  production_date DATE,
  expiry_date     DATE,
  batch_no        VARCHAR(50),
  supplier        VARCHAR(100),
  certification   VARCHAR(200),
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_products_cat ON products(cat_id);
CREATE INDEX idx_products_brand ON products(brand_id);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_products_enabled ON products(enabled);

-- 4. deliveries — 送货单
CREATE TABLE IF NOT EXISTS deliveries (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  delivery_no   VARCHAR(30) UNIQUE,
  customer_id   INTEGER NOT NULL REFERENCES customers(id),
  total         DECIMAL(12,2) NOT NULL,
  status_id     VARCHAR(20),
  date          DATE NOT NULL,
  time          VARCHAR(10),
  address       TEXT,
  lat           DECIMAL(10,7),
  lng           DECIMAL(10,7),
  driver        VARCHAR(50),
  vehicle       VARCHAR(50),
  note          TEXT,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP
);
CREATE INDEX idx_deliveries_customer ON deliveries(customer_id);
CREATE INDEX idx_deliveries_status ON deliveries(status_id);
CREATE INDEX idx_deliveries_date ON deliveries(date);

-- 5. delivery_items — 送货明细
CREATE TABLE IF NOT EXISTS delivery_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  delivery_id INTEGER NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  name        VARCHAR(100) NOT NULL,
  qty         DECIMAL(10,2) NOT NULL,
  price       DECIMAL(12,2)
);
CREATE INDEX idx_delivery_items_delivery ON delivery_items(delivery_id);

-- 6. services — 派工单
CREATE TABLE IF NOT EXISTS services (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  pond_id     INTEGER REFERENCES customer_ponds(id),
  work_type   VARCHAR(20),
  title       VARCHAR(200) NOT NULL,
  amount      DECIMAL(12,2),
  status_id   VARCHAR(20),
  date        DATE NOT NULL,
  done        TINYINT(1) DEFAULT 0,
  note        TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_services_customer ON services(customer_id);
CREATE INDEX idx_services_status ON services(status_id);
CREATE INDEX idx_services_date ON services(date);

-- 7. reminders — 提醒
CREATE TABLE IF NOT EXISTS reminders (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(200) NOT NULL,
  at          TIMESTAMP,
  advance     INTEGER DEFAULT 10,
  done        TINYINT(1) DEFAULT 0,
  note        TEXT,
  customer_id INTEGER REFERENCES customers(id),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_reminders_at ON reminders(at);
CREATE INDEX idx_reminders_done ON reminders(done);
CREATE INDEX idx_reminders_customer ON reminders(customer_id);

-- 8. memos — 备忘录
CREATE TABLE IF NOT EXISTS memos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  content     TEXT NOT NULL,
  at          TIMESTAMP,
  done        TINYINT(1) DEFAULT 0,
  customer_id INTEGER REFERENCES customers(id),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_memos_at ON memos(at);
CREATE INDEX idx_memos_done ON memos(done);

-- 9. collections — 代收款
CREATE TABLE IF NOT EXISTS collections (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  amount      DECIMAL(12,2) NOT NULL,
  settled     TINYINT(1) DEFAULT 0,
  reason      VARCHAR(50),
  date        DATE NOT NULL,
  note        TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_collections_customer ON collections(customer_id);
CREATE INDEX idx_collections_settled ON collections(settled);

-- 10. patrols — 巡塘记录
CREATE TABLE IF NOT EXISTS patrols (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  customer_id        INTEGER NOT NULL REFERENCES customers(id),
  pond_id            INTEGER REFERENCES customer_ponds(id),
  trigger_reason_id  VARCHAR(30),
  origin_group_id    VARCHAR(30),
  severity           VARCHAR(20),
  feed               VARCHAR(50),
  death              VARCHAR(50),
  weather            VARCHAR(50),
  water_color        VARCHAR(50),
  float_head         VARCHAR(50),
  content            TEXT NOT NULL,
  status             VARCHAR(20),
  date               DATE NOT NULL,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_patrols_customer ON patrols(customer_id);
CREATE INDEX idx_patrols_status ON patrols(status);
CREATE INDEX idx_patrols_date ON patrols(date);

-- 11. users — 用户账号
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50) UNIQUE NOT NULL,
  name          VARCHAR(50) NOT NULL,
  role          VARCHAR(20) NOT NULL,
  perms         JSON,
  salt          VARCHAR(50) NOT NULL,
  hash          VARCHAR(64) NOT NULL,
  algo          VARCHAR(20) DEFAULT 'sha256',
  active        TINYINT(1) DEFAULT 1,
  avatar_file_id INTEGER,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_active ON users(active);


-- ===== 二、塘口记录表（4 张） =====

-- 12. water_logs — 测水记录
CREATE TABLE IF NOT EXISTS water_logs (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  customer_id   INTEGER NOT NULL REFERENCES customers(id),
  pond_id       INTEGER REFERENCES customer_ponds(id),
  period        VARCHAR(20),
  ph            DECIMAL(4,2),
  o2            DECIMAL(5,2),
  nh3           DECIMAL(5,3),
  no2           DECIMAL(5,3),
  temp          DECIMAL(4,1),
  transparency  DECIMAL(5,1),
  hardness      DECIMAL(5,1),
  carbon        DECIMAL(5,1),
  phosphorus    DECIMAL(5,2),
  note          TEXT,
  date          DATE NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_water_logs_customer ON water_logs(customer_id);
CREATE INDEX idx_water_logs_pond ON water_logs(pond_id);
CREATE INDEX idx_water_logs_date ON water_logs(date);

-- 13. disease_logs — 病害记录
CREATE TABLE IF NOT EXISTS disease_logs (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  customer_id    INTEGER NOT NULL REFERENCES customers(id),
  pond_id        INTEGER REFERENCES customer_ponds(id),
  fish           VARCHAR(30),
  type           VARCHAR(50),
  name           VARCHAR(100) NOT NULL,
  content        TEXT NOT NULL,
  symptom        TEXT,
  sample         TEXT,
  med_name       VARCHAR(100),
  med_vendor     VARCHAR(100),
  med_batch      VARCHAR(50),
  med_dose       VARCHAR(100),
  med_course     VARCHAR(100),
  drug           VARCHAR(100),
  withdraw       INTEGER,
  disease_status VARCHAR(20),
  closed         TINYINT(1) DEFAULT 0,
  diagnosis_code VARCHAR(50),
  rx             TINYINT(1),
  rx_no          VARCHAR(50),
  date           DATE NOT NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_disease_logs_customer ON disease_logs(customer_id);
CREATE INDEX idx_disease_logs_pond ON disease_logs(pond_id);
CREATE INDEX idx_disease_logs_closed ON disease_logs(closed);
CREATE INDEX idx_disease_logs_date ON disease_logs(date);

-- 14. pond_logs — 塘口操作日志
CREATE TABLE IF NOT EXISTS pond_logs (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  pond_id     INTEGER REFERENCES customer_ponds(id),
  type        VARCHAR(20),
  content     TEXT NOT NULL,
  date        DATE NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_pond_logs_customer ON pond_logs(customer_id);
CREATE INDEX idx_pond_logs_pond ON pond_logs(pond_id);
CREATE INDEX idx_pond_logs_type ON pond_logs(type);
CREATE INDEX idx_pond_logs_date ON pond_logs(date);

-- 15. patrol_details — 巡塘明细
CREATE TABLE IF NOT EXISTS patrol_details (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  patrol_id   INTEGER NOT NULL REFERENCES patrols(id) ON DELETE CASCADE,
  severity    VARCHAR(20),
  feed        VARCHAR(50),
  death       VARCHAR(50),
  weather     VARCHAR(50),
  water_color VARCHAR(50),
  float_head  VARCHAR(50),
  description TEXT NOT NULL,
  sort_order  INTEGER DEFAULT 0
);
CREATE INDEX idx_patrol_details_patrol ON patrol_details(patrol_id);


-- ===== 三、图片/附件表（1 张） =====

-- 16. media_files — 图片/附件
CREATE TABLE IF NOT EXISTS media_files (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  entity_type    VARCHAR(30) NOT NULL,
  entity_id      INTEGER NOT NULL,
  file_type      VARCHAR(30) NOT NULL,
  file_data      TEXT,
  mime_type      VARCHAR(50),
  original_name  VARCHAR(200),
  file_size      INTEGER,
  thumbnail_data TEXT,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_media_entity ON media_files(entity_type, entity_id);
CREATE INDEX idx_media_type ON media_files(file_type);


-- ===== 四、行政区域字典（1 张） =====

-- 17. admin_regions — 行政区域
CREATE TABLE IF NOT EXISTS admin_regions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  parent_id  INTEGER REFERENCES admin_regions(id),
  code       VARCHAR(12) UNIQUE NOT NULL,
  name       VARCHAR(100) NOT NULL,
  level      SMALLINT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  alias      VARCHAR(100) DEFAULT '',
  extra      JSON
);
CREATE INDEX idx_admin_regions_parent ON admin_regions(parent_id);
CREATE INDEX idx_admin_regions_level ON admin_regions(level);
CREATE INDEX idx_admin_regions_code ON admin_regions(code);


-- ===== 五、配置字典表（12 张） =====

-- 18. product_categories — 产品分类
CREATE TABLE IF NOT EXISTS product_categories (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(20) UNIQUE NOT NULL,
  name       VARCHAR(50) NOT NULL,
  color      VARCHAR(20) DEFAULT 'blue',
  sort_order INTEGER DEFAULT 0
);

-- 19. brands — 品牌/厂家
CREATE TABLE IF NOT EXISTS brands (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(50) UNIQUE,
  name       VARCHAR(100) NOT NULL,
  sort_order INTEGER DEFAULT 0
);

-- 20. customer_tags — 客户标签
CREATE TABLE IF NOT EXISTS customer_tags (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(30) UNIQUE,
  name       VARCHAR(50) NOT NULL,
  color      VARCHAR(20) DEFAULT 'blue',
  sort_order INTEGER DEFAULT 0
);

-- 21. status_machines — 状态机（合并 5 张状态表）
CREATE TABLE IF NOT EXISTS status_machines (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  group_name VARCHAR(20) NOT NULL,
  code       VARCHAR(20) NOT NULL,
  name       VARCHAR(20) NOT NULL,
  color      VARCHAR(20) DEFAULT 'blue',
  done       TINYINT(1) DEFAULT 0,
  flow_step  INTEGER,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(group_name, code)
);
CREATE INDEX idx_status_machines_group ON status_machines(group_name);

-- 22. customer_options — 客户选项（合并 4 张表）
CREATE TABLE IF NOT EXISTS customer_options (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  category   VARCHAR(20) NOT NULL,
  name       VARCHAR(50) NOT NULL,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(category, name)
);
CREATE INDEX idx_customer_options_category ON customer_options(category);

-- 23. fish_disease — 鱼类病害
CREATE TABLE IF NOT EXISTS fish_disease (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(30) UNIQUE,
  name         VARCHAR(30) NOT NULL,
  category     VARCHAR(30),
  common       TINYINT(1) DEFAULT 1,
  susceptible  JSON,
  note         TEXT,
  sort_order   INTEGER DEFAULT 0
);

-- 24. pond_options — 塘口选项（合并 3 张表）
CREATE TABLE IF NOT EXISTS pond_options (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  category   VARCHAR(20) NOT NULL,
  name       VARCHAR(30) NOT NULL,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(category, name)
);
CREATE INDEX idx_pond_options_category ON pond_options(category);

-- 25. product_units — 产品单位（合并 2 张表）
CREATE TABLE IF NOT EXISTS product_units (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  category   VARCHAR(20) NOT NULL,
  name       VARCHAR(20) NOT NULL,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(category, name)
);
CREATE INDEX idx_product_units_category ON product_units(category);

-- 26. product_catalog — 产品目录
CREATE TABLE IF NOT EXISTS product_catalog (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) UNIQUE NOT NULL,
  `desc`     TEXT,
  detail     TEXT,
  sort_order INTEGER DEFAULT 0
);

-- 27. trigger_reasons — 触发原因
CREATE TABLE IF NOT EXISTS trigger_reasons (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(30) UNIQUE,
  name        VARCHAR(50) NOT NULL,
  tip         TEXT,
  group_code  VARCHAR(30),
  sort_order  INTEGER DEFAULT 0
);

-- 28. patrol_groups — 巡塘分组
CREATE TABLE IF NOT EXISTS patrol_groups (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(30) UNIQUE,
  name       VARCHAR(50) NOT NULL,
  tip        TEXT,
  color      VARCHAR(20) DEFAULT 'blue',
  sort_order INTEGER DEFAULT 0
);

-- 29. action_options — 操作类型（合并 2 张表）
CREATE TABLE IF NOT EXISTS action_options (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  category   VARCHAR(20) NOT NULL,
  name       VARCHAR(30) NOT NULL,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(category, name)
);
CREATE INDEX idx_action_options_category ON action_options(category);


-- ===== 六、规则与配置表（7 张） =====

-- 30. risk_rules — 风险规则
CREATE TABLE IF NOT EXISTS risk_rules (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  version              VARCHAR(10) DEFAULT 'v1',
  levels               JSON,
  escalate             JSON,
  metric_rules         JSON,
  combo_rules          JSON,
  auto_tags            JSON,
  marks                JSON,
  diagnosis_patterns   JSON,
  patrol_rules         JSON,
  updated_at           TIMESTAMP
);

-- 31. water_metrics — 水质指标定义
CREATE TABLE IF NOT EXISTS water_metrics (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  metric_id   VARCHAR(20) UNIQUE NOT NULL,
  name        VARCHAR(50) NOT NULL,
  unit        VARCHAR(20),
  core        TINYINT(1) DEFAULT 0,
  enabled     TINYINT(1) DEFAULT 1,
  sort_order  INTEGER DEFAULT 0,
  min         DECIMAL(10,3),
  max         DECIMAL(10,3),
  step        DECIMAL(10,3),
  dir         VARCHAR(10),
  ok_lo       DECIMAL(10,3),
  ok_hi       DECIMAL(10,3),
  best_lo     DECIMAL(10,3),
  best_hi     DECIMAL(10,3),
  warn_lo     DECIMAL(10,3),
  warn_hi     DECIMAL(10,3),
  crit_lo     DECIMAL(10,3),
  crit_hi     DECIMAL(10,3),
  fatal_lo    DECIMAL(10,3),
  basis       TEXT,
  tip         TEXT
);

-- 32. ledger_sub_types — 台账细分字典
CREATE TABLE IF NOT EXISTS ledger_sub_types (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  group_key  VARCHAR(20) NOT NULL,
  name       VARCHAR(50) NOT NULL,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(group_key, name)
);

-- 33. system_config — 系统配置（合并 2 张表）
CREATE TABLE IF NOT EXISTS system_config (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  shop_name       VARCHAR(100),
  owner           VARCHAR(50),
  remind_before   INTEGER DEFAULT 10,
  show_tech_risk  TINYINT(1) DEFAULT 1,
  show_delivery   TINYINT(1) DEFAULT 1,
  show_todo       TINYINT(1) DEFAULT 1,
  show_plans      TINYINT(1) DEFAULT 1,
  show_summary    TINYINT(1) DEFAULT 0,
  show_quick      TINYINT(1) DEFAULT 0,
  ledger_tabs     TEXT,
  ledger_tab_hidden TEXT
);

-- 34. taboo_rules — 配伍禁忌
CREATE TABLE IF NOT EXISTS taboo_rules (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(30) UNIQUE,
  name         VARCHAR(100) NOT NULL,
  when_cls     VARCHAR(50),
  when_fish_ids JSON,
  when_rx      TINYINT(1),
  forbid       JSON,
  severity     VARCHAR(20) DEFAULT 'mid',
  reason       TEXT,
  sort_order   INTEGER DEFAULT 0
);

-- 35. medication_spec — 用药规范
CREATE TABLE IF NOT EXISTS medication_spec (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(30) UNIQUE,
  name       VARCHAR(50) NOT NULL,
  required   TINYINT(1) DEFAULT 0,
  tip        TEXT,
  field_type VARCHAR(20) DEFAULT 'text',
  sort_order INTEGER DEFAULT 0
);

-- 36. patrol_types — 巡塘问题类型
CREATE TABLE IF NOT EXISTS patrol_types (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  group_code  VARCHAR(20) NOT NULL,
  group_name  VARCHAR(30) NOT NULL,
  item_name   VARCHAR(50) NOT NULL,
  sort_order  INTEGER DEFAULT 0,
  UNIQUE(group_code, item_name)
);


-- ===== 七、预留表（3 张） =====

-- 37. operation_logs — 操作日志
CREATE TABLE IF NOT EXISTS operation_logs (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INTEGER REFERENCES users(id),
  entity_type   VARCHAR(30) NOT NULL,
  entity_id     INTEGER,
  action        VARCHAR(20) NOT NULL,
  field_changes JSON,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_op_logs_user ON operation_logs(user_id);
CREATE INDEX idx_op_logs_entity ON operation_logs(entity_type, entity_id);
CREATE INDEX idx_op_logs_time ON operation_logs(created_at);

-- 38. sync_queue — 离线同步队列
CREATE TABLE IF NOT EXISTS sync_queue (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  entity_type VARCHAR(30) NOT NULL,
  entity_id   INTEGER,
  action      VARCHAR(20) NOT NULL,
  payload     JSON,
  status      VARCHAR(20) DEFAULT 'pending',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  synced_at   TIMESTAMP
);
CREATE INDEX idx_sync_queue_status ON sync_queue(status);
CREATE INDEX idx_sync_queue_time ON sync_queue(created_at);

-- 39. knowledge — 知识库
CREATE TABLE IF NOT EXISTS knowledge (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  category   VARCHAR(30) NOT NULL,
  item_key   VARCHAR(50) NOT NULL,
  name       VARCHAR(100) NOT NULL,
  data       JSON NOT NULL,
  sort_order INTEGER DEFAULT 0,
  UNIQUE(category, item_key)
);


-- ===== 八、初始数据 =====

-- 产品分类
INSERT IGNORE INTO product_categories (code, name, color, sort_order) VALUES
  ('pc_feed', '饲料', 'blue', 1),
  ('pc_fry', '鱼苗', 'green', 2),
  ('pc_med', '药品', 'red', 3),
  ('pc_tool', '渔需物资', 'warn', 4),
  ('pc_other', '其他', 'gray', 5);

-- 客户标签
INSERT IGNORE INTO customer_tags (code, name, color, sort_order) VALUES
  ('tag_key', '重点客户', 'red', 1),
  ('tag_old', '老客户', 'blue', 2),
  ('tag_new', '新客户', 'green', 3),
  ('tag_credit', '月结', 'warn', 4);

-- 客户选项（合并 4 类）
INSERT IGNORE INTO customer_options (category, name, sort_order) VALUES
  ('cust_type', '养殖户', 1), ('cust_type', '经销商', 2),
  ('cust_type', '零售商', 3), ('cust_type', '加工收购商', 4), ('cust_type', '其他', 5),
  ('level', 'A-重点', 1), ('level', 'B-普通', 2), ('level', 'C-潜在', 3),
  ('settle_method', '现结', 1), ('settle_method', '月结', 2),
  ('settle_method', '赊账', 3), ('settle_method', '预付', 4),
  ('collection_reason', '代收货款', 1), ('collection_reason', '代收运费', 2),
  ('collection_reason', '代垫款归还', 3), ('collection_reason', '服务费', 4),
  ('collection_reason', '其他', 5);

-- 状态机（合并 5 组）
INSERT IGNORE INTO status_machines (group_name, code, name, color, done, flow_step, sort_order) VALUES
  ('delivery', 'ds_todo', '待送', 'warn', false, 1, 1),
  ('delivery', 'ds_go', '在途', 'blue', false, 2, 2),
  ('delivery', 'ds_done', '已送达', 'ok', true, 3, 3),
  ('service', 'ss_todo', '待处理', 'warn', false, 1, 1),
  ('service', 'ss_doing', '跟进中', 'blue', false, 2, 2),
  ('service', 'ss_done', '已完成', 'ok', true, 3, 3),
  ('payment', 'py_unpaid', '未收款', 'warn', false, 1, 1),
  ('payment', 'py_paid', '已收款', 'ok', true, 2, 2),
  ('settle', 'st_open', '未结回', 'warn', false, 1, 1),
  ('settle', 'st_done', '已结回', 'ok', true, 2, 2),
  ('patrol', 'pt_todo', '待跟进', 'warn', false, 1, 1),
  ('patrol', 'pt_do', '已处理', 'blue', false, 2, 2),
  ('patrol', 'pt_done', '已闭环', 'ok', true, 3, 3);

-- 养殖品种
INSERT IGNORE INTO fish_disease (code, name, category, common, susceptible, note, sort_order) VALUES
  ('grass', '草鱼', '四大家鱼', true, '["草鱼出血病","细菌性败血症","烂鳃病","肠炎病","赤皮病"]', '主养；草鱼出血病可于6月下旬注射灭活疫苗', 1),
  ('black', '青鱼', '四大家鱼', true, '["赤皮病","肠炎病","烂鳃病"]', '底层螺蛳食性；2龄鱼种易病', 2),
  ('silver', '鲢鱼', '四大家鱼', true, '["细菌性败血症","烂鳃病"]', '上层滤食，控藻稳水', 3),
  ('bighead', '鳙鱼', '四大家鱼', true, '["细菌性败血症","烂鳃病"]', '中上层滤食；花鲢', 4),
  ('crucian', '鲫鱼', '常规搭配', true, '["细菌性败血症","鲫造血器官坏死病"]', '常见套养', 5),
  ('yellowcat', '黄颡鱼', '常规搭配', true, '["细菌性败血症","肠炎病"]', '底层套养；湖南叫黄鸭叫、湖北叫汪刺鱼', 6),
  ('bass', '加州鲈', '名优特', true, '["传染性脾肾坏死病","诺卡氏菌病","蛙虹彩病毒病","鲈弹状病毒病","细菌性肠炎病"]', '大口黑鲈；水质要求高，病毒病多无特效药', 7),
  ('mandarin', '鳜鱼', '名优特', true, '["传染性脾肾坏死病","指环虫病","细菌性败血症"]', '俗称花鱼/桂花鱼；肉食性、不耐低氧', 8),
  ('other', '其他', '其他', false, '[]', '本流域少见品种，手动填写', 9);

-- 塘口选项（合并 3 类）
INSERT IGNORE INTO pond_options (category, name, sort_order) VALUES
  ('water_src', '河水', 1), ('water_src', '井水', 2),
  ('water_src', '水库水', 3), ('water_src', '自来水', 4), ('water_src', '混合', 5),
  ('farm_mode', '精养', 1), ('farm_mode', '混养', 2),
  ('farm_mode', '套养', 3), ('farm_mode', '生态养殖', 4),
  ('farm_mode', '稻渔综合', 5), ('farm_mode', '其他', 6),
  ('op_mode', '自建', 1), ('op_mode', '承包', 2),
  ('op_mode', '合伙', 3), ('op_mode', '合作社代养', 4),
  ('op_mode', '外包', 5), ('op_mode', '其他', 6);

-- 产品单位（合并 2 类）
INSERT IGNORE INTO product_units (category, name, sort_order) VALUES
  ('spec_unit', '袋', 1), ('spec_unit', '包', 2), ('spec_unit', '瓶', 3),
  ('spec_unit', '桶', 4), ('spec_unit', '箱', 5), ('spec_unit', '万尾', 6),
  ('spec_unit', '斤', 7), ('spec_unit', '公斤', 8), ('spec_unit', '吨', 9),
  ('sub_spec_unit', '小袋', 1), ('sub_spec_unit', '小包', 2),
  ('sub_spec_unit', '小瓶', 3), ('sub_spec_unit', '小桶', 4),
  ('sub_spec_unit', '小箱', 5), ('sub_spec_unit', '小罐', 6);

-- 溯源分组
INSERT IGNORE INTO patrol_groups (code, name, tip, color, sort_order) VALUES
  ('o_patrol_active', '巡塘·主动式', '非邀约、主动跑业务式巡塘', 'teal', 1),
  ('o_patrol_target', '巡塘·定向式', '因已发现问题，多时段反复定向检查', 'amber', 2),
  ('o_biz_single', '经营单项', '单纯测水/侧重，针对性强', 'blue', 3);

-- 触发原因
INSERT IGNORE INTO trigger_reasons (code, name, tip, group_code, sort_order) VALUES
  ('tg_patrol', '巡塘发现', '巡塘观察到异常/关注，触发测水或处置', 'o_patrol_active', 1),
  ('tg_etiology', '病因排查', '已有症状/死亡，找病因引发的测水', 'o_patrol_target', 2),
  ('tg_proactive', '主动排查', '无异常，主动找问题/例行检测', 'o_patrol_active', 3),
  ('tg_report', '客户报障', '客户反映问题后上门或远程处置', 'o_biz_single', 4),
  ('tg_premed', '用药前基线', '用药前先测一次作对照基线', 'o_biz_single', 5),
  ('tg_postmed', '用药后复核', '用药后复测，验证效果/确认休药', 'o_patrol_target', 6),
  ('tg_routine', '常规预防', '定期预防性检测或用药', 'o_biz_single', 7),
  ('tg_biz_check', '经营单项检测', '经营侧的单独测水/侧重', 'o_biz_single', 8);

-- 操作类型（合并 2 类）
INSERT IGNORE INTO action_options (category, name, sort_order) VALUES
  ('action', '用药杀虫', 1), ('action', '用药治病', 2), ('action', '消毒', 3),
  ('action', '调水', 4), ('action', '改底', 5), ('action', '增氧', 6),
  ('action', '解毒', 7), ('action', '肥水', 8), ('action', '内服药饵', 9),
  ('action', '打样', 10), ('action', '看鱼', 11), ('action', '投喂', 12),
  ('pond_log_type', '测水', 1), ('pond_log_type', '改底', 2),
  ('pond_log_type', '清塘', 3), ('pond_log_type', '消毒', 4),
  ('pond_log_type', '解毒', 5), ('pond_log_type', '调水', 6),
  ('pond_log_type', '增氧', 7), ('pond_log_type', '肥水', 8),
  ('pond_log_type', '投喂', 9), ('pond_log_type', '用药', 10),
  ('pond_log_type', '打样', 11), ('pond_log_type', '看鱼', 12),
  ('pond_log_type', '其他', 13);

-- 水质指标
INSERT IGNORE INTO water_metrics (metric_id, name, unit, core, enabled, sort_order, min, max, step, dir, ok_lo, ok_hi, best_lo, best_hi, warn_lo, warn_hi, crit_lo, crit_hi, fatal_lo, basis, tip) VALUES
  ('ph', 'pH值', '', true, true, 1, 1, 14, 0.1, 'both', 6.5, 8.5, 7.5, 8.5, 6, 9, 6, 9, NULL, 'GB 11607-89 渔业水质标准 pH 6.5–8.5', 'pH 6.5–8.5 安全，7.5–8.5 最佳'),
  ('o2', '溶氧', 'mg/L', true, true, 2, 0, 20, 0.1, 'low', 5, 12, NULL, NULL, 4, NULL, 3, NULL, 2, '溶氧致死线 2mg/L，浮头线 3mg/L', '夜间应≥4mg/L'),
  ('nh3', '氨氮', 'mg/L', true, true, 3, 0, 3, 0.01, 'high', NULL, 0.2, NULL, NULL, NULL, 0.5, NULL, 1, NULL, '氨氮安全上限 0.2mg/L', 'pH 偏高时分子氨毒性放大'),
  ('no2', '亚硝酸盐', 'mg/L', true, true, 4, 0, 2, 0.01, 'high', NULL, 0.1, NULL, NULL, NULL, 0.2, NULL, 0.5, NULL, '亚硝酸盐安全上限 0.1mg/L', '缺氧阻碍其向硝酸盐转化'),
  ('temp', '水温', '℃', false, true, 5, 0, 45, 0.1, 'both', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '水产养殖适宜水温', '注意昼夜温差'),
  ('trans', '透明度', 'cm', false, true, 6, 0, 200, 1, 'both', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '透明度反映水体肥瘦', '25–30cm 适宜'),
  ('hard', '总硬度', 'mg/L', false, true, 7, 0, 500, 1, 'both', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '总硬度影响水质稳定性', '150–300mg/L 适宜'),
  ('carbon', '含碳量', 'mg/L', false, true, 8, 0, 100, 0.1, 'both', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '含碳量反映有机物含量', '偏高需改底'),
  ('phosph', '含磷量', 'mg/L', false, true, 9, 0, 10, 0.01, 'both', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '含磷量反映富营养化程度', '0.02–0.05mg/L 适宜');

-- 台账细分
INSERT IGNORE INTO ledger_sub_types (group_key, name, sort_order) VALUES
  ('disease', '细菌性', 1), ('disease', '病毒性', 2), ('disease', '寄生虫', 3),
  ('disease', '真菌性', 4), ('disease', '营养/中毒', 5), ('disease', '其他', 6),
  ('maint', '改底', 1), ('maint', '清塘', 2), ('maint', '消毒', 3), ('maint', '解毒', 4),
  ('maint', '调水', 5), ('maint', '增氧', 6), ('maint', '肥水', 7), ('maint', '其他', 8),
  ('service', '测水', 1), ('service', '用药', 2), ('service', '打样', 3),
  ('service', '看鱼', 4), ('service', '投喂', 5), ('service', '其他', 6);

-- 巡塘问题类型
INSERT IGNORE INTO patrol_types (group_code, group_name, item_name, sort_order) VALUES
  ('water', '水质问题', '溶氧偏低', 1), ('water', '水质问题', '溶氧过高', 2),
  ('water', '水质问题', '亚硝酸盐超标', 3), ('water', '水质问题', '氨氮超标', 4),
  ('water', '水质问题', 'pH异常', 5), ('water', '水质问题', '总碱度异常', 6),
  ('water', '水质问题', '总硬度异常', 7), ('water', '水质问题', '透明度异常', 8),
  ('water', '水质问题', '水色异常', 9), ('water', '水质问题', '水肥不来', 10),
  ('weather', '天气问题', '降温', 1), ('weather', '天气问题', '闷热', 2),
  ('weather', '天气问题', '暴雨', 3), ('weather', '天气问题', '连续阴雨', 4),
  ('weather', '天气问题', '温差过大', 5), ('weather', '天气问题', '倒藻', 6),
  ('feed', '吃食问题', '减料', 1), ('feed', '吃食问题', '停食', 2),
  ('feed', '吃食问题', '吃食不均', 3), ('feed', '吃食问题', '吐料', 4),
  ('oxygen', '溶氧问题', '浮头', 1), ('oxygen', '溶氧问题', '缺氧', 2),
  ('oxygen', '溶氧问题', '泛塘', 3), ('oxygen', '溶氧问题', '应激', 4),
  ('disease', '病害问题', '出血', 1), ('disease', '病害问题', '烂鳃', 2),
  ('disease', '病害问题', '白鳃', 3), ('disease', '病害问题', '肠炎', 4),
  ('disease', '病害问题', '诺卡氏', 5), ('disease', '病害问题', '病毒性出血病', 6),
  ('disease', '病害问题', '死亡异常', 7),
  ('pest', '虫害问题', '车轮虫', 1), ('pest', '虫害问题', '小瓜虫', 2),
  ('pest', '虫害问题', '指环虫', 3), ('pest', '虫害问题', '锚头鳋', 4),
  ('pest', '虫害问题', '孢子虫', 5),
  ('maint', '养护问题', '改底', 1), ('maint', '养护问题', '清塘', 2),
  ('maint', '养护问题', '消毒', 3), ('maint', '养护问题', '解毒', 4),
  ('maint', '养护问题', '肥水', 5), ('maint', '养护问题', '调水', 6),
  ('maint', '养护问题', '增氧', 7);

-- 配伍禁忌
INSERT IGNORE INTO taboo_rules (code, name, when_cls, when_fish_ids, when_rx, forbid, severity, reason, sort_order) VALUES
  ('viral_no_insect', '病毒性出血禁杀虫', '病毒性', NULL, NULL, '["用药杀虫"]', 'high', '病毒性出血期杀虫会刺激鱼体、加重病情', 1),
  ('viral_no_stimulant', '病毒期避免刺激性消毒剂', '病毒性', NULL, NULL, '[]', 'mid', '宜温和碘制剂+内服抗病毒+稳水', 2),
  ('bass_no_frequent', '加州鲈避免大剂量频繁用药', NULL, '["bass","mandarin"]', NULL, '[]', 'mid', '名优特应避免大剂量频繁用药', 3),
  ('rx_need_prescription', '处方药须凭执业兽医处方', NULL, NULL, true, '[]', 'high', '处方药必须凭执业兽医处方使用', 4);

-- 用药规范
INSERT IGNORE INTO medication_spec (code, name, required, tip, field_type, sort_order) VALUES
  ('drugName', '兽药名称', true, '如：戊二醛、恩诺沙星粉(水产用)、聚维酮碘', 'text', 1),
  ('vendor', '生产厂家', false, '厂家名称', 'text', 2),
  ('batch', '产品批号', false, '批号，用于追溯', 'text', 3),
  ('dose', '剂量/浓度', true, '如：0.3mg/L 全池泼洒 / 15mg/kg 体重拌料', 'text', 4),
  ('course', '疗程', false, '如：连用5–7天', 'text', 5),
  ('withdraw', '休药期(天)', false, '有休药期的兽药必填', 'text', 6),
  ('operator', '操作人员', false, '用药人', 'text', 7),
  ('rx', '是否处方药', false, '处方药须凭执业兽医处方', 'bool', 8),
  ('rxNo', '处方号/兽医', false, '处方药时填写', 'text', 9),
  ('diagnosis', '诊断手段', false, '镜检/解剖/药敏/PCR，可多选', 'text', 10);

-- 系统配置（合并）
INSERT IGNORE INTO system_config (shop_name, owner, remind_before, show_tech_risk, show_delivery, show_todo, show_plans, show_summary, show_quick)
VALUES ('我的鱼塘生意', '', 10, true, true, true, true, false, false);

-- 风险规则（JSON 结构）
INSERT IGNORE INTO risk_rules (version, levels, escalate, metric_rules, combo_rules, auto_tags, marks, diagnosis_patterns, patrol_rules)
VALUES (
  'v1',
  '[{"id":0,"text":"正常","color":"#0f766e"},{"id":1,"text":"关注","color":"#b8860b"},{"id":2,"text":"预警","color":"#d97706"},{"id":3,"text":"高危","color":"#d1345b"}]',
  '{"enabled":true,"warnCount":3,"toLevel":3}',
  '[]',
  '[]',
  '[]',
  '{}',
  '[]',
  '[]'
);

-- ============================================================
-- 建表完成。共 39 张表。
-- ============================================================

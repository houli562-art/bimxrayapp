/**
 * 公开样板里的构件、材质名称是英文的。这里只在显示时翻成中文:
 * 不改原始属性表,遇到没收录的英文原样保留,不猜。
 * 名称末尾的纯数字编号(ExpressID)原样保留,方便和模型/资料对照。
 */

const PREFIX_NAMES = {
  'Pipe Types:Mechanical Pipe': '机械管道',
  'Pipe Types:Waste': '排水管道',
  'Pipe Types:Cold Water': '冷水管道',
  'Pipe Types:Hot Water': '热水管道',
  'Pipe Types:PVC': 'PVC 排水管',
  'M_Elbow - Generic': '弯头',
  'M_Tee - Generic': '三通',
  'M_Transition - Generic': '变径管',
  'M_Bend - PVC - Sch 40 - DWV': 'PVC 排水弯管',
  'M_Duplex Receptacle': '双联插座',
  'M_Radiator - Hosted': '散热器',
  'M_Lighting Switches': '照明开关',
  'Conduit with Fittings': '金属电线导管',
  'M_Pendant Light - Hemisphere': '半球吊灯',
  'M_Conduit Elbow - Steel': '钢制导管弯头',
  'M_Sconce Light - Sphere': '球形壁灯',
  'M_Smoke Detector': '烟雾探测器',
  'M_Vanity Cabinet-Double Door Sink Unit': '双门洗手台柜',
  'M_Ball Valve - 50-150 mm': '球阀',
  'M_Water Closet - Flush Tank': '坐便器（水箱式）',
  'M_Lavatory - Oval': '椭圆洗手盆',
  'M_Backflow Preventer_ DCW to Hydronic Supply_15-50 mm_': '防倒流阀',
  'M_Telephone Outlet': '电话插座',
  'M_Counter Top w Sink Hole': '带盆台面',
  'M_Hot Water Boiler - 59-440 kW': '热水锅炉',
  'M_Inline Pump - Circulator': '管道循环泵',
  'Round Duct': '圆形风管',
  'M_Refrigerator': '冰箱',
  'M_Range': '灶台',
  'M_Shower Stall - Rectangular': '矩形淋浴间',
  'M_Sink - Island - Single': '岛式单槽水槽',
  'M_Bath Tub': '浴缸',
  'M_Centrifugal Fan -  Rooftop  - Upblast': '屋顶离心风机',
  'M_Rectangular to Round Transition - Angle': '矩形转圆形变径接头',
  'M_Roof Drain': '屋面雨水斗',
  'M_Thermostat': '温控器',
  'M_Microwave': '微波炉',
  'M_Fire Alarm Control Panel': '火灾报警控制盘',
  'M_Telephone Terminal Board': '电话配线箱',
  'M_Lighting and Appliance Panelboard - 208V MLO': '照明及配电箱',
  'Basic Wall': '基本墙',
  'Basic Roof': '基本屋顶',
  'Floor': '楼板',
  'Compound Ceiling': '复合吊顶',
  'Stair': '楼梯',
  'Railing': '栏杆',
  'Wall Foundation': '条形基础',
  'M_W-Wide Flange': '宽翼缘钢梁',
  'M_Fixed': '固定窗',
  'M_Single-Flush': '单扇平开门',
  'M_Casement': '平开窗',
  'M_Single-Glass 1': '单扇玻璃门',
  'M_Skylight': '天窗',
  'M_Base Cabinet-Double Door & 2 Drawer': '双门双抽地柜',
  'M_Tall Cabinet-Single Door(2)': '单门高柜',
  'M_Upper Cabinet-Double Door-Wall': '双门吊柜',
  'M_Table-Coffee': '茶几',
  'M_Bed-Standard': '双人床',
  'M_Sofa': '沙发',
  'M_Counter Top': '台面',
};

const HAS_CHINESE = /[一-鿿]/;

export function localizeComponentName(raw) {
  const text = String(raw || '').trim();
  if (!text || HAS_CHINESE.test(text)) return text;

  // 末尾的纯数字是构件的 ExpressID,翻完名字后接回去
  const tagMatch = text.match(/^(.*):(\d+)$/);
  const base = tagMatch ? tagMatch[1] : text;
  const tag = tagMatch ? tagMatch[2] : '';

  let translated = '';
  for (const [prefix, label] of Object.entries(PREFIX_NAMES)) {
    if (base === prefix || base.startsWith(`${prefix}:`)) {
      translated = label;
      break;
    }
  }
  if (!translated) return text;
  return tag ? `${translated} ${tag}` : translated;
}

const MATERIAL_NAMES = {
  'Carbon Steel': '碳钢',
  'Copper': '铜',
  'Plastic': '塑料',
  'Laminate - Ivory, Matte': '象牙白哑光饰面板',
  'Concrete': '混凝土',
  'Concrete - Cast In Situ': '现浇混凝土',
  'Metal - Steel - 345 MPa': '钢材（345 MPa）',
  'Plasterboard': '石膏板',
  'Metal - Stud Layer': '金属龙骨',
  'Masonry - Concrete Block': '混凝土砌块',
  'Misc. Air Layers - Air Space': '空气层',
  'Insulation': '保温层',
  'Thermal Barriers - Rigid insulation': '硬质保温层',
  'Thermal Barriers - Semi-rigid insulation': '半硬质保温层',
  'Wood - Sheathing - plywood': '胶合板护面板',
  'Wood - Dimensional Lumber': '规格木材',
  'Masonry - Brick': '砖砌体',
  'Wood - Flooring': '木地板',
  'Ceramic Tile': '瓷砖',
  'Masonry - Grout': '勾缝砂浆',
};

export function localizeMaterialName(raw) {
  const text = String(raw || '').trim();
  if (!text || HAS_CHINESE.test(text)) return text;
  const layers = text.split(' / ').map((layer) => layer.trim());
  const translated = layers.map((layer) => MATERIAL_NAMES[layer] || '');
  if (translated.every(Boolean)) return translated.join(' / ');
  return MATERIAL_NAMES[text] || text;
}

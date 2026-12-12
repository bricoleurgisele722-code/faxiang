import type { CategoryId, CategoryItem, PresetCategoryId, ThemeItem } from '../types/domain';

const SEED_TS = 1700000000000;

export const PRESET_CATEGORY_ICONS: Record<PresetCategoryId, string> = {
  color: '🎨',
  shape: '🔷',
  animal: '🐾',
  plant: '🌿',
  symbol: '🔤',
  light: '☀️',
  street: '🏮',
};

export const PRESET_CATEGORIES: CategoryItem[] = [
  { id: 'color', name: '颜色类', accentColor: '#E05A47', bgColor: '#FDF0ED', isCustom: false, order: 1, createdAt: SEED_TS, updatedAt: SEED_TS },
  { id: 'shape', name: '形状类', accentColor: '#3B7DDD', bgColor: '#EEF4FC', isCustom: false, order: 2, createdAt: SEED_TS, updatedAt: SEED_TS },
  { id: 'animal', name: '动物类', accentColor: '#D9822B', bgColor: '#FDF4EB', isCustom: false, order: 3, createdAt: SEED_TS, updatedAt: SEED_TS },
  { id: 'plant', name: '植物类', accentColor: '#2F6F4E', bgColor: '#EDF6F0', isCustom: false, order: 4, createdAt: SEED_TS, updatedAt: SEED_TS },
  { id: 'symbol', name: '文字符号类', accentColor: '#7B5EA7', bgColor: '#F4F0FA', isCustom: false, order: 5, createdAt: SEED_TS, updatedAt: SEED_TS },
  { id: 'light', name: '光影材质类', accentColor: '#4E6E81', bgColor: '#EEF3F6', isCustom: false, order: 6, createdAt: SEED_TS, updatedAt: SEED_TS },
  { id: 'street', name: '街头生活与老店类', accentColor: '#B45309', bgColor: '#FEF3C7', isCustom: false, order: 7, createdAt: SEED_TS, updatedAt: SEED_TS },
];

export const PRESET_CATEGORY_MAP: Record<PresetCategoryId, CategoryItem> = {
  color: PRESET_CATEGORIES[0],
  shape: PRESET_CATEGORIES[1],
  animal: PRESET_CATEGORIES[2],
  plant: PRESET_CATEGORIES[3],
  symbol: PRESET_CATEGORIES[4],
  light: PRESET_CATEGORIES[5],
  street: PRESET_CATEGORIES[6],
};

export const CUSTOM_CATEGORY_PALETTE: Array<{ accentColor: string; bgColor: string }> = [
  { accentColor: '#D96B27', bgColor: '#FDF1E8' },
  { accentColor: '#0F766E', bgColor: '#ECFDF5' },
  { accentColor: '#9333EA', bgColor: '#FAF5FF' },
  { accentColor: '#BE123C', bgColor: '#FFF1F2' },
  { accentColor: '#1D4ED8', bgColor: '#EFF6FF' },
];

export function isPresetCategoryId(id: CategoryId): id is PresetCategoryId {
  return id in PRESET_CATEGORY_MAP;
}

export function getCategoryIcon(id: CategoryId): string {
  return isPresetCategoryId(id) ? PRESET_CATEGORY_ICONS[id] : '✨';
}

interface RawThemeSeed {
  id: string;
  categoryId: PresetCategoryId;
  title: string;
  clueHint: string;
}

const RAW_SEEDS: RawThemeSeed[] = [
  // 1. 颜色类 (8)
  { id: 'preset_color_red', categoryId: 'color', title: '红色', clueHint: '留意消防栓、店招一角、邮筒或红砖墙面。' },
  { id: 'preset_color_yellow', categoryId: 'color', title: '黄色', clueHint: '留意警示线、快递车、亮色雨伞或路边小黄花。' },
  { id: 'preset_color_blue', categoryId: 'color', title: '蓝色', clueHint: '留意路牌底色、蓝白遮阳棚、共享单车或晴朗天空倒影。' },
  { id: 'preset_color_green', categoryId: 'color', title: '绿色', clueHint: '留意老式邮箱、店门盆栽、爬墙藤蔓或绿色铁门。' },
  { id: 'preset_color_orange', categoryId: 'color', title: '橙色', clueHint: '留意路障锥筒、柑橘摊位、落日余晖或暖橙色招牌。' },
  { id: 'preset_color_white', categoryId: 'color', title: '纯白物体', clueHint: '留意粉刷白墙、晾晒的纯白衣物、白瓷砖或停在路边的白猫。' },
  { id: 'preset_color_metal', categoryId: 'color', title: '金属亮面', clueHint: '留意不锈钢栏杆、老式门把手、反光后视镜或铜质门牌。' },
  { id: 'preset_color_contrast', categoryId: 'color', title: '撞色组合', clueHint: '留意红配绿门头、蓝黄涂鸦或色彩鲜明的街头海报。' },

  // 2. 形状类 (8)
  { id: 'preset_shape_circle', categoryId: 'shape', title: '圆形', clueHint: '留意井盖、挂钟、车轮、圆灯笼或店铺圆形灯箱。' },
  { id: 'preset_shape_triangle', categoryId: 'shape', title: '三角形', clueHint: '留意屋檐斜角、交通指示牌、支架结构或折角阴影。' },
  { id: 'preset_shape_square', categoryId: 'shape', title: '方形', clueHint: '留意老式方砖、信箱口、方格窗框或整齐的店铺灯箱。' },
  { id: 'preset_shape_arch', categoryId: 'shape', title: '拱形/半圆', clueHint: '留意拱形门洞、桥洞轮廓、弧形遮阳棚或半圆窗棂。' },
  { id: 'preset_shape_stripe', categoryId: 'shape', title: '条纹/斜线', clueHint: '留意斑马线、卷帘门横纹、百叶窗或斜拉电线阴影。' },
  { id: 'preset_shape_symmetry', categoryId: 'shape', title: '对称图案', clueHint: '留意双开门扇、对称窗花、铁艺围栏或对称贴纸。' },
  { id: 'preset_shape_wave', categoryId: 'shape', title: '波浪/弧线', clueHint: '留意弧形路沿、花坛矮墙、起伏的屋檐瓦片或丝带飘动。' },
  { id: 'preset_shape_star', categoryId: 'shape', title: '五角星/菱形', clueHint: '留意铁门镂空花纹、地砖菱形拼花或墙面装饰星标。' },

  // 3. 动物类 (8)
  { id: 'preset_animal_cat', categoryId: 'animal', title: '路边猫咪', clueHint: '留意车底阴凉处、墙头、花坛边或小店门口晒太阳的猫。' },
  { id: 'preset_animal_dog', categoryId: 'animal', title: '遛弯小狗', clueHint: '留意牵绳散步的小狗、短腿柯基或蹲在店门口等主人的狗。' },
  { id: 'preset_animal_bird', categoryId: 'animal', title: '麻雀/鸽子', clueHint: '留意电线杆上、树枝间或广场地面啄食的麻雀与鸽子。' },
  { id: 'preset_animal_insect', categoryId: 'animal', title: '蝴蝶/蜜蜂', clueHint: '留意开花的灌木丛、绿化带野花周围飞舞的小生命。' },
  { id: 'preset_animal_footprint', categoryId: 'animal', title: '宠物背影/脚印', clueHint: '留意刚走过湿水泥地的梅花脚印，或远去的摇尾巴背影。' },
  { id: 'preset_animal_decor', categoryId: 'animal', title: '店门口动物摆件或图案', clueHint: '留意招财猫、门神小狮、动物造型灯箱或橱窗动物贴纸。' },
  { id: 'preset_animal_cage', categoryId: 'animal', title: '水族箱/笼中鸟', clueHint: '留意老式餐馆门口的鱼缸、花鸟铺或阳台挂着的鸟笼。' },
  { id: 'preset_animal_sticker', categoryId: 'animal', title: '猫抓痕/宠物贴纸', clueHint: '留意电线杆上的寻宠启事、车尾宠物贴纸或纸箱抓痕。' },

  // 4. 植物类 (8)
  { id: 'preset_plant_wildflower', categoryId: 'plant', title: '墙角野花', clueHint: '留意水泥缝、石阶旁或老墙根悄悄绽放的小朵野花。' },
  { id: 'preset_plant_vine', categoryId: 'plant', title: '爬墙植物', clueHint: '留意爬山虎、凌霄花或沿着院墙铁网攀援的藤蔓。' },
  { id: 'preset_plant_leaf', categoryId: 'plant', title: '奇特树叶', clueHint: '留意裂叶、心形叶、双色叶片或被虫咬出有趣轮廓的叶子。' },
  { id: 'preset_plant_potted', categoryId: 'plant', title: '店门口绿植盆栽', clueHint: '留意居民用旧桶、泡沫箱或陶盆种在门口的多肉与绿植。' },
  { id: 'preset_plant_fallen', categoryId: 'plant', title: '落叶/果实', clueHint: '留意人行道上的金黄银杏、梧桐落叶或行道树掉落的小果子。' },
  { id: 'preset_plant_crack', categoryId: 'plant', title: '砖缝里冒出的小草', clueHint: '留意地砖缝隙、排水沟边顽强生长的一簇青草或蒲公英。' },
  { id: 'preset_plant_bark', categoryId: 'plant', title: '树皮纹理', clueHint: '留意老槐树、法桐斑驳脱落的树皮或长满青苔的树干。' },
  { id: 'preset_plant_bud', categoryId: 'plant', title: '挂果/花苞', clueHint: '留意枝头刚冒出的饱满花苞、橘子、石榴或小浆果。' },

  // 5. 文字符号类 (8)
  { id: 'preset_symbol_number', categoryId: 'symbol', title: '含特定数字的门牌/车牌', clueHint: '留意含“7”“8”或你生日数字的蓝底门牌与路边车牌。' },
  { id: 'preset_symbol_signboard', categoryId: 'symbol', title: '有趣或复古的店名招牌', clueHint: '留意手写美术字、褪色灯箱、谐音梗店名或年代感匾额。' },
  { id: 'preset_symbol_handwriting', categoryId: 'symbol', title: '手写告示', clueHint: '留意“今日休息”“请勿停车”或菜摊上的手写毛笔/马克笔价签。' },
  { id: 'preset_symbol_manhole', categoryId: 'symbol', title: '井盖花纹', clueHint: '留意脚下印有城市徽标、年份或几何纹样的铸铁井盖。' },
  { id: 'preset_symbol_graffiti', categoryId: 'symbol', title: '街头涂鸦', clueHint: '留意变电箱、卷帘门或老墙上的趣味贴纸与涂鸦字体。' },
  { id: 'preset_symbol_date', categoryId: 'symbol', title: '带今天日期的数字', clueHint: '留意日期牌、报纸头版、过期海报或门牌上凑巧出现的数字。' },
  { id: 'preset_symbol_arrow', categoryId: 'symbol', title: '可爱表情或箭头标识', clueHint: '留意地面指示箭头、快递箱笑脸贴纸或社区温馨提示牌。' },
  { id: 'preset_symbol_abbr', categoryId: 'symbol', title: '英文/拼音缩写', clueHint: '留意招牌上的拼音缩写、咖啡店字母霓虹灯或外墙编码。' },

  // 6. 光影材质类 (8)
  { id: 'preset_light_leafshadow', categoryId: 'light', title: '树影斑驳', clueHint: '留意阳光穿过枝叶投在墙面、地面或停放车辆上的晃动光斑。' },
  { id: 'preset_light_reflection', categoryId: 'light', title: '橱窗/玻璃倒影', clueHint: '留意咖啡馆玻璃、汽车车窗里映出的行人与街景叠影。' },
  { id: 'preset_light_brick', categoryId: 'light', title: '红砖墙', clueHint: '留意风化剥落的老红砖墙、凹凸勾缝与青苔交错的质感。' },
  { id: 'preset_light_rust', categoryId: 'light', title: '生锈铁门', clueHint: '留意带着橘红锈迹的旧铁门、剥落油漆与厚重门栓。' },
  { id: 'preset_light_mosaic', categoryId: 'light', title: '复古马赛克瓷砖', clueHint: '留意老居民楼外墙、台阶边缘或老店门柱的小块彩色瓷砖。' },
  { id: 'preset_light_puddle', categoryId: 'light', title: '水洼或地面反光', clueHint: '留意洒水车经过后的路面水渍、树影或霓虹灯的倒影。' },
  { id: 'preset_light_longshadow', categoryId: 'light', title: '拉长的斜影', clueHint: '留意清晨或傍晚低角度阳光把路灯、行人和自己拉长的影子。' },
  { id: 'preset_light_wood', categoryId: 'light', title: '木纹门窗', clueHint: '留意老宅的雕花木门、褪色木窗框或小店门前的原木长椅。' },

  // 7. 街头生活与老店类 (8)
  { id: 'preset_street_eatery', categoryId: 'street', title: '传统小餐馆/老字号饭店', clueHint: '留意门口蒸腾热气的包子铺、面馆或挂着老招牌的苍蝇馆子。' },
  { id: 'preset_street_tailor', categoryId: 'street', title: '裁缝店/修鞋铺', clueHint: '留意挂着布料、摆着老式缝纫机或手写“改裤脚/修鞋”的小铺。' },
  { id: 'preset_street_barber', categoryId: 'street', title: '理发店旋转灯柱', clueHint: '留意巷口转动着红白蓝三色条纹灯柱的社区理发店。' },
  { id: 'preset_street_hardware', categoryId: 'street', title: '五金/杂货铺', clueHint: '留意门口挂满扫帚、水桶、塑料盆和五金零件的烟火小店。' },
  { id: 'preset_street_warmwindow', categoryId: 'street', title: '亮着暖光的小店橱窗', clueHint: '留意透出鹅黄色灯光的花店、书店、面包房或深夜小酒馆。' },
  { id: 'preset_street_passerby', categoryId: 'street', title: '提花束或菜篮的路人', clueHint: '留意刚逛完早市提着新鲜蔬菜，或抱着一束花匆匆走过的路人。' },
  { id: 'preset_street_bike', categoryId: 'street', title: '老式自行车/三轮车', clueHint: '留意停在树荫下带车铃的老式二八大杠或装满纸箱的三轮车。' },
  { id: 'preset_street_stool', categoryId: 'street', title: '店门口的小板凳/茶桌', clueHint: '留意店主摆在门外晒太阳的竹椅、小木凳或正在泡茶的矮桌。' },
];

export const PRESET_THEMES: ThemeItem[] = RAW_SEEDS.map((seed, idx) => ({
  id: seed.id,
  categoryId: seed.categoryId,
  title: seed.title,
  clueHint: seed.clueHint,
  isCustom: false,
  createdAt: SEED_TS + idx,
  updatedAt: SEED_TS + idx,
}));

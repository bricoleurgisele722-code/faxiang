/** 当前本地数据库 Schema 版本 */
export const CURRENT_SCHEMA_VERSION = 2;

/** 7 大预设分类 ID */
export type PresetCategoryId =
  | 'color'    // 颜色类
  | 'shape'    // 形状类
  | 'animal'   // 动物类
  | 'plant'    // 植物类
  | 'symbol'   // 文字符号类
  | 'light'    // 光影材质类
  | 'street';  // 街头生活与老店类

/** 分类 ID：支持预设分类或自定义分类 (cat_<uuid>) */
export type CategoryId = PresetCategoryId | (string & {});

/** 一级分类实体 (P0-1, P0-5) */
export interface CategoryItem {
  id: CategoryId;
  name: string;                // 分类名称，如 "颜色类"、"传统节日"
  accentColor: string;         // 语义主色，如 "#B45309"
  bgColor: string;             // 浅底色，如 "#FEF3C7"
  isCustom: boolean;           // false = 预设只读分类；true = 用户自定义分类
  order: number;               // 排序权重
  createdAt: number;
  updatedAt: number;
}

/** 观察主题 / 子主题实体 (P0-1, P0-5) */
export interface ThemeItem {
  id: string;                  // 预设如 "preset_color_red"，自定义如 "custom_<uuid>"
  categoryId: CategoryId;      // 可归属任意预设分类或自定义分类 (DESIGN v2.3)
  title: string;               // 主题名称，如 "红色"、"春节"
  clueHint: string;            // 观察线索提示（预设必填，自定义选填默认 ""）
  isCustom: boolean;           // false = 预设只读；true = 支持编辑与删除
  createdAt: number;
  updatedAt: number;
}

/** 单次步行内的目标进度（含快照字段，删除主题/分类不影响历史）(P1-1, P0-5) */
export interface WalkTargetProgress {
  themeId: string;
  themeTitle: string;          // 快照
  categoryId: CategoryId;
  categoryName: string;        // 快照
  clueHint: string;
  count: number;               // 该目标累计发现次数（>= 0）
}

/** 步行中的单条发现流水 (P0-2) */
export interface DiscoveryEntry {
  id: string;
  walkId: string;
  themeId: string;
  mode: 'tap' | 'photo';
  photoId?: string;
  syncedToSystemAlbum?: boolean; // 是否已同步保存至系统相册
  createdAt: number;
}

export type WalkStatus = 'active' | 'completed';

/** 单次步行记录实体 (P0-3) */
export interface WalkSession {
  id: string;
  schemaVersion: number;
  status: WalkStatus;
  isMultiTarget: boolean;
  targets: WalkTargetProgress[];
  entries: DiscoveryEntry[];
  totalCount: number;
  startedAt: number;
  endedAt?: number;
  durationSec?: number;
  encouragement?: string;      // P1-3 温和鼓励文案
}

/** 照片资产实体（IndexedDB photos store，与文本记录隔离）(P0-2, P0-4) */
export interface PhotoAsset {
  id: string;
  walkId: string;
  entryId: string;
  themeId: string;
  themeTitle: string;          // 快照
  categoryId: CategoryId;
  categoryName: string;        // 快照
  blob: Blob;                  // 压缩后主图 (长边 <= 1280px)
  thumbBlob: Blob;             // 缩略图 (长边 <= 360px)
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  syncedToSystemAlbum: boolean;
  createdAt: number;
}

/** 全局累计统计与防重状态（IndexedDB meta store）(P0-1, P1-3) */
export interface AggregateMeta {
  key: 'global_meta';
  schemaVersion: number;
  totalCompletedWalks: number; // 永不因断签清零或惩罚
  totalDiscoveries: number;
  lastDrawnThemeIds: string[]; // 上一次抽中的主题 ID，用于“换一换”防连续重复
  preferSyncSystemAlbum: boolean; // 记住用户上次是否勾选同步保存系统相册
}

/** 阶段性回顾统计视图模型 (P2-1) */
export interface PeriodStats {
  period: 'week' | 'month';
  walkCount: number;
  discoveryCount: number;
  categoryBreakdown: Array<{
    categoryId: CategoryId;
    categoryName: string;
    accentColor: string;
    count: number;
    ratio: number;             // 0 ~ 1
  }>;
}

/** 统一错误码 */
export type AppErrorCode =
  | 'STORAGE_UNAVAILABLE'      // IndexedDB 不可用
  | 'STORAGE_QUOTA_EXCEEDED'   // 本地存储空间不足
  | 'INVALID_INPUT'            // 非法输入（如分类/主题名称为空、目标数量越界）
  | 'FORBIDDEN_PRESET_MUTATION'// 试图修改或删除只读预设分类/主题
  | 'INVALID_STATE_TRANSITION' // 非法状态转换（如向已结束步行追加打卡）
  | 'CAMERA_PERMISSION_DENIED' // 相机或相册权限被拒绝
  | 'ALBUM_SYNC_FAILED'        // 同步保存至系统相册失败（本地照片库仍成功）
  | 'PHOTO_DECODE_FAILED'      // 图片读取或 Canvas 压缩失败
  | 'NOT_FOUND';               // 记录、分类或照片不存在

/** 统一返回包装 */
export interface Result<T> {
  success: boolean;
  data?: T;
  errorCode?: AppErrorCode;
  errorMessage?: string;
}

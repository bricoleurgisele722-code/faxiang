import type { WalkSession } from '../types/domain';

const ZERO_FIND_MESSAGES = [
  '今天在熟悉的路上放慢了脚步，哪怕只是抬头看看街景，也是一次很棒的散步。',
  '没有遇到目标也没关系，观察本身已经让这段路程变得不一样了。',
];

const LOW_FIND_MESSAGES = [
  '在日常的缝隙里捕捉到了 {count} 个小细节，这双发现美的眼睛真敏锐。',
  '哪怕只有 {count} 次驻足，熟悉的路也因此多了一点新鲜的记忆。',
];

const MID_FIND_MESSAGES = [
  '太棒了！你在短短这段路上收集到了 {count} 个平时容易忽略的街头风景。',
  '一共记录了 {count} 次发现，原来每天走过的街道藏着这么多小惊喜。',
];

const HIGH_FIND_MESSAGES = [
  '收获满满的一次观察之旅！{count} 个细节串联起了属于今天的街头手账。',
  '了不起的观察力！你在这趟步行中找到了 {count} 处生活里的小确幸。',
];

const PHOTO_BONUS_MESSAGES = [
  '还拍下了 {photos} 张街头画面，留给以后的自己慢慢翻看。',
];

export function pickEncouragement(session: Pick<WalkSession, 'totalCount' | 'entries'>): string {
  const count = session.totalCount;
  const photoCount = session.entries.filter((e) => e.mode === 'photo').length;

  let pool: string[];
  if (count === 0) {
    pool = ZERO_FIND_MESSAGES;
  } else if (count <= 3) {
    pool = LOW_FIND_MESSAGES;
  } else if (count <= 8) {
    pool = MID_FIND_MESSAGES;
  } else {
    pool = HIGH_FIND_MESSAGES;
  }

  const base = pool[count % pool.length].replace('{count}', String(count));
  if (photoCount > 0) {
    const suffix = PHOTO_BONUS_MESSAGES[0].replace('{photos}', String(photoCount));
    return `${base} ${suffix}`;
  }
  return base;
}

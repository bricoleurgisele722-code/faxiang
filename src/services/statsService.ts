import { PRESET_CATEGORIES } from '../data/presetThemes';
import { categoryRepo } from '../storage/categoryRepo';
import { metaRepo } from '../storage/metaRepo';
import { walkRepo } from '../storage/walkRepo';
import type { AggregateMeta, CategoryId, PeriodStats, Result } from '../types/domain';
import { fail, mapStorageError, ok } from './result';

function getPeriodStartMs(period: 'week' | 'month', now: number): number {
  const date = new Date(now);
  if (period === 'month') {
    return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0).getTime();
  }
  const day = date.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - diffToMonday,
    0,
    0,
    0,
    0,
  ).getTime();
}

export const statsService = {
  async getAggregateMeta(): Promise<Result<AggregateMeta>> {
    try {
      const meta = await metaRepo.get();
      return ok(meta);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async getPeriodStats(period: 'week' | 'month', now = Date.now()): Promise<Result<PeriodStats>> {
    try {
      const [completed, customCategories] = await Promise.all([
        walkRepo.listCompleted(),
        categoryRepo.listCustom(),
      ]);
      const startMs = getPeriodStartMs(period, now);
      const inPeriod = completed.filter((w) => w.startedAt >= startMs);

      const allCategories = [...PRESET_CATEGORIES, ...customCategories];
      const buckets = new Map<
        CategoryId,
        { categoryId: CategoryId; categoryName: string; accentColor: string; count: number }
      >();

      for (const cat of allCategories) {
        buckets.set(cat.id, {
          categoryId: cat.id,
          categoryName: cat.name,
          accentColor: cat.accentColor,
          count: 0,
        });
      }

      let discoveryCount = 0;
      for (const walk of inPeriod) {
        discoveryCount += walk.totalCount;
        for (const target of walk.targets) {
          if (target.count > 0) {
            const existing = buckets.get(target.categoryId);
            if (existing) {
              existing.count += target.count;
            } else {
              // 已删除的自定义分类仍通过快照名称保留统计展示
              buckets.set(target.categoryId, {
                categoryId: target.categoryId,
                categoryName: target.categoryName,
                accentColor: '#D96B27',
                count: target.count,
              });
            }
          }
        }
      }

      const categoryBreakdown = Array.from(buckets.values()).map((b) => ({
        ...b,
        ratio: discoveryCount > 0 ? b.count / discoveryCount : 0,
      }));

      return ok({
        period,
        walkCount: inPeriod.length,
        discoveryCount,
        categoryBreakdown,
      });
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },
};

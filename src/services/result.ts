import type { AppErrorCode, Result } from '../types/domain';

export function ok<T>(data: T): Result<T> {
  return { success: true, data };
}

export function fail<T = never>(
  errorCode: AppErrorCode,
  errorMessage: string,
): Result<T> {
  return { success: false, errorCode, errorMessage };
}

export function mapStorageError(err: unknown): {
  errorCode: AppErrorCode;
  errorMessage: string;
} {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: unknown }).name);
    if (name === 'QuotaExceededError') {
      return {
        errorCode: 'STORAGE_QUOTA_EXCEEDED',
        errorMessage: '本地存储空间不足，请前往「照片库」清理部分旧照片后重试。',
      };
    }
    if (name === 'SecurityError' || name === 'InvalidStateError') {
      return {
        errorCode: 'STORAGE_UNAVAILABLE',
        errorMessage: '当前浏览器环境不支持或已禁用本地存储（IndexedDB）。',
      };
    }
  }
  return {
    errorCode: 'STORAGE_UNAVAILABLE',
    errorMessage: err instanceof Error ? err.message : '本地数据读写失败，请重试。',
  };
}

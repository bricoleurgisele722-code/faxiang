import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Media } from '@capacitor-community/media';

export const capBridge = {
  isNative(): boolean {
    return Capacitor.isNativePlatform();
  },

  async triggerLightHaptic(): Promise<void> {
    try {
      if (this.isNative()) {
        await Haptics.impact({ style: ImpactStyle.Light });
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(15);
      }
    } catch {
      // 触感反馈静默失败，不阻断步行打卡流程
    }
  },

  async pickNativePhoto(source: 'camera' | 'photos'): Promise<{ dataUrl: string } | { cancelled: true } | { permissionDenied: true }> {
    try {
      const result = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      });
      if (!result.dataUrl) {
        return { cancelled: true };
      }
      return { dataUrl: result.dataUrl };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (msg.includes('cancel')) {
        return { cancelled: true };
      }
      if (msg.includes('permission') || msg.includes('denied')) {
        return { permissionDenied: true };
      }
      throw err;
    }
  },

  async saveToSystemAlbum(blob: Blob): Promise<{ synced: boolean; warning?: string }> {
    if (!this.isNative()) {
      return {
        synced: false,
        warning: '当前为浏览器预览环境，照片已保存至 App 内照片库（原生端打包后支持写入手机系统相册）。',
      };
    }

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error ?? new Error('Read blob failed'));
        reader.readAsDataURL(blob);
      });
      await Media.savePhoto({ path: dataUrl });
      return { synced: true };
    } catch {
      return {
        synced: false,
        warning: '未能同步保存至手机系统相册（请检查相册写入权限），照片已安全保存在 App 内照片库。',
      };
    }
  },
};

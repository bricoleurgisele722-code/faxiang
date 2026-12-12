import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { getCategoryIcon } from '../data/presetThemes';
import { capBridge } from '../native/capBridge';
import { objectUrlManager } from '../services/photoService';
import type { CategoryItem, PhotoAsset, WalkSession } from '../types/domain';
import { formatDuration, formatTimeOnly } from './format';

interface WalkActiveViewProps {
  walk: WalkSession;
  categories: CategoryItem[];
  walkPhotos: PhotoAsset[];
  focusedThemeId: string;
  preferSyncSystemAlbum: boolean;
  onFocusTheme: (themeId: string) => void;
  onTapRecord: (themeId: string) => void;
  onPhotoRecord: (
    themeId: string,
    input: { fileOrDataUrl: File | Blob | string; syncToSystemAlbum: boolean },
  ) => Promise<void>;
  onTogglePreferSyncAlbum: (prefer: boolean) => void;
  onPhotoPermissionError: (msg: string) => void;
  onUndoEntry: (entryId: string) => void;
  onFinishWalk: () => void;
}

export function WalkActiveView({
  walk,
  categories,
  walkPhotos,
  focusedThemeId,
  preferSyncSystemAlbum,
  onFocusTheme,
  onTapRecord,
  onPhotoRecord,
  onTogglePreferSyncAlbum,
  onPhotoPermissionError,
  onUndoEntry,
  onFinishWalk,
}: WalkActiveViewProps) {
  const [elapsedSec, setElapsedSec] = useState(() =>
    Math.max(0, Math.floor((Date.now() - walk.startedAt) / 1000)),
  );
  const [captureSheetOpen, setCaptureSheetOpen] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setElapsedSec(Math.max(0, Math.floor((Date.now() - walk.startedAt) / 1000)));
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - walk.startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [walk.startedAt]);

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const photoById = new Map(walkPhotos.map((p) => [p.id, p]));
  const targetById = new Map(walk.targets.map((t) => [t.themeId, t]));
  const activeTargetId =
    walk.targets.find((t) => t.themeId === focusedThemeId)?.themeId ??
    walk.targets[0]?.themeId ??
    '';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setCaptureSheetOpen(false);
    if (file && activeTargetId) {
      void onPhotoRecord(activeTargetId, {
        fileOrDataUrl: file,
        syncToSystemAlbum: preferSyncSystemAlbum,
      });
    }
  };

  const handlePickSource = async (source: 'camera' | 'photos') => {
    if (!activeTargetId) return;
    if (capBridge.isNative()) {
      setCaptureSheetOpen(false);
      try {
        const res = await capBridge.pickNativePhoto(source);
        if ('cancelled' in res) return;
        if ('permissionDenied' in res) {
          onPhotoPermissionError('未获得相机或相册权限，请先在系统设置中开启，或继续使用轻点打卡。');
          return;
        }
        await onPhotoRecord(activeTargetId, {
          fileOrDataUrl: res.dataUrl,
          syncToSystemAlbum: preferSyncSystemAlbum,
        });
      } catch {
        onPhotoPermissionError('调用系统相机或相册失败，请重试。');
      }
      return;
    }

    if (source === 'camera') {
      cameraInputRef.current?.click();
    } else {
      albumInputRef.current?.click();
    }
  };

  return (
    <section className="walking-container" aria-label="步行观察中">
      <div className="walking-scroll">
        <div className="walking-topbar">
          <div className="walking-timer-badge">
            <span className="pulse-dot" />
            <span>{formatDuration(elapsedSec)}</span>
            <span>· 累计 {walk.totalCount} 次</span>
          </div>
          <button type="button" className="end-walk-btn" onClick={onFinishWalk}>
            结束步行
          </button>
        </div>

        <div className="active-targets-list">
          {walk.targets.map((target) => {
            const cat = categoryById.get(target.categoryId);
            const isFocused = target.themeId === activeTargetId;
            return (
              <button
                key={target.themeId}
                type="button"
                className={`active-target-card ${walk.isMultiTarget && isFocused ? 'focused' : ''}`}
                onClick={() => onFocusTheme(target.themeId)}
              >
                <div style={{ minWidth: 0 }}>
                  <span
                    className="selected-badge"
                    style={{
                      color: cat?.accentColor ?? '#D96B27',
                      backgroundColor: cat?.bgColor ?? '#FDF1E8',
                    }}
                  >
                    {getCategoryIcon(target.categoryId)} {target.categoryName}
                    {walk.isMultiTarget && isFocused ? ' · 当前打卡目标' : ''}
                  </span>
                  <div className="selected-title">{target.themeTitle}</div>
                  {target.clueHint && (
                    <div className="selected-clue">线索：{target.clueHint}</div>
                  )}
                </div>
                <div className="active-target-count">{target.count}</div>
              </button>
            );
          })}
        </div>

        <div className="section-header">
          <h2 className="section-title">本次发现流水</h2>
          <span className="section-hint">{walk.entries.length} 条记录</span>
        </div>

        {walk.entries.length === 0 ? (
          <div className="empty-state" style={{ padding: '22px 14px' }}>
            <div className="empty-emoji">👀</div>
            <div>看到符合主题的路边细节，轻点下方「+1」或「拍照记录」吧</div>
          </div>
        ) : (
          <div className="walk-log-list">
            {walk.entries.map((entry) => {
              const target = targetById.get(entry.themeId);
              const photo = entry.photoId ? photoById.get(entry.photoId) : undefined;
              const thumbUrl = photo ? objectUrlManager.getUrl(`thumb:${photo.id}`, photo.thumbBlob) : null;
              return (
                <div className="walk-log-item" key={entry.id}>
                  <div className="walk-log-left">
                    {thumbUrl ? (
                      <img className="walk-log-thumb" src={thumbUrl} alt={target?.themeTitle ?? '发现照片'} />
                    ) : (
                      <span className="walk-log-icon" aria-hidden="true">
                        {entry.mode === 'photo' ? '📷' : '✓'}
                      </span>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {target?.themeTitle ?? '观察发现'} · {entry.mode === 'photo' ? '拍照留存' : '轻点 +1'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {formatTimeOnly(entry.createdAt)}
                        {entry.syncedToSystemAlbum ? ' · 已存系统相册' : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="undo-btn"
                    onClick={() => onUndoEntry(entry.id)}
                  >
                    撤销
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="walking-dock">
        <button
          type="button"
          className="tap-count-btn"
          onClick={() => activeTargetId && onTapRecord(activeTargetId)}
        >
          <span className="tap-plus">+1</span>
          <span className="tap-label">轻点打卡</span>
        </button>
        <button
          type="button"
          className="camera-btn"
          onClick={() => setCaptureSheetOpen(true)}
        >
          <span aria-hidden="true" style={{ fontSize: 20 }}>📷</span>
          <span style={{ fontSize: 13 }}>拍照记录</span>
        </button>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <input
          ref={albumInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>

      {captureSheetOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="captureSheetTitle">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="captureSheetTitle">拍照留存发现</h3>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setCaptureSheetOpen(false)}
                aria-label="关闭"
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <label className="sync-album-row">
                <input
                  type="checkbox"
                  checked={preferSyncSystemAlbum}
                  onChange={(e) => onTogglePreferSyncAlbum(e.target.checked)}
                />
                <span>同步保存至手机系统相册</span>
              </label>
              <button
                type="button"
                className="capture-choice-btn"
                onClick={() => void handlePickSource('camera')}
              >
                <span style={{ fontSize: 22 }}>📸</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>调用系统相机拍照</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    现场拍下路边发现并自动关联当前主题
                  </div>
                </div>
              </button>
              <button
                type="button"
                className="capture-choice-btn"
                onClick={() => void handlePickSource('photos')}
              >
                <span style={{ fontSize: 22 }}>🖼️</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>从本地相册选取</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    选择已有照片存入「发现照片库」
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

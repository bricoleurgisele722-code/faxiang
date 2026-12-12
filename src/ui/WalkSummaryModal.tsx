import { getCategoryIcon } from '../data/presetThemes';
import { objectUrlManager } from '../services/photoService';
import type { PhotoAsset, WalkSession } from '../types/domain';
import { formatDateTime, formatDuration } from './format';

interface WalkSummaryModalProps {
  walk: WalkSession | null;
  photos: PhotoAsset[];
  onClose: () => void;
}

export function WalkSummaryModal({ walk, photos, onClose }: WalkSummaryModalProps) {
  if (!walk) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="summaryModalTitle">
      <div className="modal-card">
        <div className="modal-header">
          <h3 id="summaryModalTitle">本次步行发现总结</h3>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)' }}>
            <span>出发：{formatDateTime(walk.startedAt)}</span>
            <span>时长：{formatDuration(walk.durationSec)}</span>
          </div>

          <div className="stats-numbers" style={{ marginBottom: 4 }}>
            <div className="stat-box">
              <div className="stat-value">{walk.totalCount}</div>
              <div className="stat-label">本次发现总数</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{photos.length}</div>
              <div className="stat-label">拍下照片</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {walk.targets.map((target) => (
              <div
                key={target.themeId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'var(--bg-canvas)',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>
                  {getCategoryIcon(target.categoryId)} {target.themeTitle}
                  <span style={{ fontWeight: 500, fontSize: 12, color: 'var(--text-secondary)', marginLeft: 6 }}>
                    ({target.categoryName})
                  </span>
                </span>
                <span className="history-count-pill">{target.count} 次</span>
              </div>
            ))}
          </div>

          {walk.encouragement && (
            <div className="encouragement-box">{walk.encouragement}</div>
          )}

          {photos.length > 0 && (
            <div>
              <div className="field-label" style={{ marginBottom: 6 }}>本次照片留存</div>
              <div className="summary-photo-strip">
                {photos.map((photo) => (
                  <img
                    key={photo.id}
                    src={objectUrlManager.getUrl(`thumb:${photo.id}`, photo.thumbBlob)}
                    alt={photo.themeTitle}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="primary-btn" style={{ width: '100%' }} onClick={onClose}>
            收下这份收获
          </button>
        </div>
      </div>
    </div>
  );
}

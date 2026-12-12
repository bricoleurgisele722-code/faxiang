import { useState } from 'react';
import { getCategoryIcon } from '../data/presetThemes';
import { objectUrlManager } from '../services/photoService';
import type { CategoryId, CategoryItem, PhotoAsset } from '../types/domain';
import { formatDateTime } from './format';

interface GalleryViewProps {
  categories: CategoryItem[];
  photos: PhotoAsset[];
  filterCategory: CategoryId | 'all';
  onFilterChange: (cat: CategoryId | 'all') => void;
  onDeletePhoto: (photoId: string) => Promise<void>;
  onGoToSetup: () => void;
}

export function GalleryView({
  categories,
  photos,
  filterCategory,
  onFilterChange,
  onDeletePhoto,
  onGoToSetup,
}: GalleryViewProps) {
  const [activePhoto, setActivePhoto] = useState<PhotoAsset | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const visiblePhotos =
    filterCategory === 'all'
      ? photos
      : photos.filter((p) => p.categoryId === filterCategory);

  const handleConfirmDelete = async () => {
    if (!activePhoto || deleting) return;
    setDeleting(true);
    await onDeletePhoto(activePhoto.id);
    setDeleting(false);
    setConfirmingDelete(false);
    setActivePhoto(null);
  };

  return (
    <section aria-label="发现照片库">
      <div className="category-scroll" role="tablist" aria-label="照片分类筛选">
        <button
          type="button"
          role="tab"
          aria-selected={filterCategory === 'all'}
          className={`category-pill ${filterCategory === 'all' ? 'active' : ''}`}
          onClick={() => onFilterChange('all')}
        >
          全部 ({photos.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={filterCategory === cat.id}
            className={`category-pill ${filterCategory === cat.id ? 'active' : ''}`}
            onClick={() => onFilterChange(cat.id)}
          >
            <span>{getCategoryIcon(cat.id)}</span>
            <span>{cat.name}</span>
          </button>
        ))}
      </div>

      {visiblePhotos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-emoji">🖼️</div>
          <div>当前筛选下还没有发现照片</div>
          <button type="button" className="primary-btn" onClick={onGoToSetup}>
            去路上拍一张
          </button>
        </div>
      ) : (
        <div className="gallery-grid">
          {visiblePhotos.map((photo) => {
            const cat = categoryById.get(photo.categoryId);
            const thumbUrl = objectUrlManager.getUrl(`thumb:${photo.id}`, photo.thumbBlob);
            return (
              <button
                key={photo.id}
                type="button"
                className="gallery-tile"
                onClick={() => {
                  setConfirmingDelete(false);
                  setActivePhoto(photo);
                }}
                aria-label={`查看 ${photo.themeTitle} 照片`}
              >
                <img src={thumbUrl} alt={photo.themeTitle} loading="lazy" />
                <span
                  className="gallery-dot"
                  style={{ backgroundColor: cat?.accentColor ?? '#D96B27' }}
                />
              </button>
            );
          })}
        </div>
      )}

      {activePhoto && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="照片大图查看">
          <div className="lightbox-topbar">
            <button
              type="button"
              className="lightbox-back-btn"
              onClick={() => {
                setConfirmingDelete(false);
                setActivePhoto(null);
              }}
            >
              ← 返回照片库
            </button>
            {!confirmingDelete ? (
              <button
                type="button"
                className="lightbox-delete-btn"
                onClick={() => setConfirmingDelete(true)}
              >
                删除照片
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="lightbox-back-btn"
                  onClick={() => setConfirmingDelete(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="lightbox-delete-btn"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                >
                  {deleting ? '删除中...' : '确认删除'}
                </button>
              </div>
            )}
          </div>

          <div className="lightbox-stage">
            <img
              src={objectUrlManager.getUrl(`full:${activePhoto.id}`, activePhoto.blob)}
              alt={activePhoto.themeTitle}
            />
          </div>

          <div className="lightbox-meta">
            <div style={{ fontSize: 16, fontWeight: 800 }}>
              {getCategoryIcon(activePhoto.categoryId)} {activePhoto.themeTitle}
              <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.8, marginLeft: 8 }}>
                {activePhoto.categoryName}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)' }}>
              拍摄于 {formatDateTime(activePhoto.createdAt)} · {activePhoto.width}×{activePhoto.height}
              {activePhoto.syncedToSystemAlbum ? ' · 已同步系统相册' : ''}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

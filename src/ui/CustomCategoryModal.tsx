import { useEffect, useState, type FormEvent } from 'react';
import type { CategoryItem } from '../types/domain';

interface CustomCategoryModalProps {
  open: boolean;
  editingCategory: CategoryItem | null;
  onClose: () => void;
  onSubmit: (name: string, editingId?: string) => Promise<boolean>;
}

export function CustomCategoryModal({
  open,
  editingCategory,
  onClose,
  onSubmit,
}: CustomCategoryModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(editingCategory?.name ?? '');
    }
  }, [open, editingCategory]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const saved = await onSubmit(name, editingCategory?.id);
    setSubmitting(false);
    if (saved) {
      setName('');
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="catModalTitle">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h3 id="catModalTitle">{editingCategory ? '重命名自定义分类' : '新建自定义分类'}</h3>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <label className="field-label" htmlFor="customCategoryName">
            分类名称（最多 16 字，如：传统节日）
          </label>
          <input
            id="customCategoryName"
            type="text"
            className="text-input"
            maxLength={16}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：传统节日、城市建筑细节..."
            autoFocus
          />
        </div>
        <div className="modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="primary-btn" disabled={!name.trim() || submitting}>
            {submitting ? '保存中...' : '保存'}
          </button>
        </div>
      </form>
    </div>
  );
}

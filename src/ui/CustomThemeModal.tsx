import { useEffect, useState, type FormEvent } from 'react';
import type { CategoryItem, ThemeItem } from '../types/domain';

interface CustomThemeModalProps {
  open: boolean;
  targetCategory: CategoryItem | null;
  editingTheme: ThemeItem | null;
  onClose: () => void;
  onSubmit: (input: {
    categoryId: string;
    title: string;
    clueHint?: string;
    editingThemeId?: string;
  }) => Promise<boolean>;
}

export function CustomThemeModal({
  open,
  targetCategory,
  editingTheme,
  onClose,
  onSubmit,
}: CustomThemeModalProps) {
  const [title, setTitle] = useState('');
  const [clueHint, setClueHint] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(editingTheme?.title ?? '');
      setClueHint(editingTheme?.clueHint ?? '');
    }
  }, [open, editingTheme]);

  if (!open || !targetCategory) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const saved = await onSubmit({
      categoryId: targetCategory.id,
      title,
      clueHint,
      editingThemeId: editingTheme?.id,
    });
    setSubmitting(false);
    if (saved) {
      setTitle('');
      setClueHint('');
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="customModalTitle">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h3 id="customModalTitle">
            {editingTheme ? '编辑子主题' : `在「${targetCategory.name}」新建子主题`}
          </h3>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <label className="field-label" htmlFor="customThemeTitle">
            主题名称（必填，最多 24 字，如：春节、放学的学生）
          </label>
          <input
            id="customThemeTitle"
            type="text"
            className="text-input"
            maxLength={24}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="输入你想在路上寻找的细节..."
            autoFocus
          />
          <label className="field-label" htmlFor="customThemeClue">
            观察线索提示（选填）
          </label>
          <input
            id="customThemeClue"
            type="text"
            className="text-input"
            maxLength={50}
            value={clueHint}
            onChange={(e) => setClueHint(e.target.value)}
            placeholder="例如：留意门窗贴纸、红灯笼或书包背影"
          />
        </div>
        <div className="modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="primary-btn" disabled={!title.trim() || submitting}>
            {submitting ? '保存中...' : editingTheme ? '保存修改' : '保存并使用'}
          </button>
        </div>
      </form>
    </div>
  );
}

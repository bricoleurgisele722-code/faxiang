import { useState } from 'react';
import { getCategoryIcon } from '../data/presetThemes';
import type { CategoryId, CategoryItem, ThemeItem } from '../types/domain';

interface WalkSetupViewProps {
  categories: CategoryItem[];
  themes: ThemeItem[];
  activeCategory: CategoryId | 'all';
  isMultiTarget: boolean;
  selectedThemes: ThemeItem[];
  onCategoryChange: (cat: CategoryId | 'all') => void;
  onModeChange: (multi: boolean) => void;
  onToggleTheme: (theme: ThemeItem) => void;
  onRemoveSelected: (themeId: string) => void;
  onRandomPick: () => void;
  onStartWalk: () => void;
  onOpenNewCategory: () => void;
  onOpenRenameCategory: (cat: CategoryItem) => void;
  onDeleteCategory: (catId: CategoryId) => Promise<void>;
  onOpenNewTheme: (cat: CategoryItem) => void;
  onOpenEditTheme: (theme: ThemeItem, cat: CategoryItem) => void;
  onDeleteTheme: (themeId: string) => void;
}

export function WalkSetupView({
  categories,
  themes,
  activeCategory,
  isMultiTarget,
  selectedThemes,
  onCategoryChange,
  onModeChange,
  onToggleTheme,
  onRemoveSelected,
  onRandomPick,
  onStartWalk,
  onOpenNewCategory,
  onOpenRenameCategory,
  onDeleteCategory,
  onOpenNewTheme,
  onOpenEditTheme,
  onDeleteTheme,
}: WalkSetupViewProps) {
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const selectedIds = new Set(selectedThemes.map((t) => t.id));
  const currentCategoryObj =
    activeCategory === 'all' ? null : (categoryMap.get(activeCategory) ?? null);
  const visibleThemes =
    activeCategory === 'all'
      ? themes
      : themes.filter((t) => t.categoryId === activeCategory);

  const canStart = isMultiTarget
    ? selectedThemes.length >= 2 && selectedThemes.length <= 3
    : selectedThemes.length === 1;

  return (
    <section aria-label="观察出发">
      <div className="hero-card">
        <div className="hero-top">
          <div className="mode-switch" role="group" aria-label="观察目标模式">
            <button
              type="button"
              className={`mode-btn ${!isMultiTarget ? 'active' : ''}`}
              onClick={() => onModeChange(false)}
            >
              单目标
            </button>
            <button
              type="button"
              className={`mode-btn ${isMultiTarget ? 'active' : ''}`}
              onClick={() => onModeChange(true)}
            >
              多目标挑战 (2-3)
            </button>
          </div>
          <button type="button" className="ghost-btn" onClick={onOpenNewCategory}>
            + 新建分类
          </button>
        </div>

        <div className="selected-preview">
          {selectedThemes.length === 0 ? (
            <div className="selected-empty">
              {isMultiTarget
                ? '请选择或随机抽取 2~3 个观察目标'
                : '从下方选择一个观察主题，或点击「随机抽一题」'}
            </div>
          ) : (
            selectedThemes.map((item) => {
              const cat = categoryMap.get(item.categoryId);
              const icon = getCategoryIcon(item.categoryId);
              return (
                <div className="selected-item-row" key={item.id}>
                  <div>
                    <span
                      className="selected-badge"
                      style={{
                        color: cat?.accentColor ?? '#D96B27',
                        backgroundColor: cat?.bgColor ?? '#FDF1E8',
                      }}
                    >
                      {icon} {cat?.name ?? '自定义分类'}
                    </span>
                    <div className="selected-title">{item.title}</div>
                    {item.clueHint && (
                      <div className="selected-clue">线索：{item.clueHint}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="remove-chip-btn"
                    onClick={() => onRemoveSelected(item.id)}
                    aria-label={`移除 ${item.title}`}
                  >
                    ✕
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="hero-actions">
          <button type="button" className="secondary-btn" onClick={onRandomPick}>
            <span aria-hidden="true">🎲</span>
            <span>{selectedThemes.length > 0 ? '换一换' : isMultiTarget ? '随机抽一组' : '随机抽一题'}</span>
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={!canStart}
            onClick={onStartWalk}
          >
            开始本次步行
          </button>
        </div>
      </div>

      <div className="category-scroll" role="tablist" aria-label="观察主题分类">
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'all'}
          className={`category-pill ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => {
            setConfirmDeleteCatId(null);
            onCategoryChange('all');
          }}
        >
          全部 ({themes.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={activeCategory === cat.id}
            className={`category-pill ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => {
              setConfirmDeleteCatId(null);
              onCategoryChange(cat.id);
            }}
          >
            <span>{getCategoryIcon(cat.id)}</span>
            <span>{cat.name}</span>
          </button>
        ))}
      </div>

      {currentCategoryObj && currentCategoryObj.isCustom && (
        <div className="custom-cat-bar">
          <span style={{ fontSize: 13, fontWeight: 700, color: currentCategoryObj.accentColor }}>
            ✨ {currentCategoryObj.name}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="theme-action-btn"
              onClick={() => onOpenRenameCategory(currentCategoryObj)}
            >
              重命名
            </button>
            {confirmDeleteCatId === currentCategoryObj.id ? (
              <>
                <button
                  type="button"
                  className="theme-action-btn"
                  onClick={() => setConfirmDeleteCatId(null)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="theme-action-btn danger"
                  onClick={() => {
                    setConfirmDeleteCatId(null);
                    void onDeleteCategory(currentCategoryObj.id);
                  }}
                >
                  确认删除分类
                </button>
              </>
            ) : (
              <button
                type="button"
                className="theme-action-btn danger"
                onClick={() => setConfirmDeleteCatId(currentCategoryObj.id)}
              >
                删除分类
              </button>
            )}
          </div>
        </div>
      )}

      <div className="theme-grid" role="listbox" aria-label="观察主题列表">
        {visibleThemes.map((theme) => {
          const cat = categoryMap.get(theme.categoryId);
          const isSelected = selectedIds.has(theme.id);
          return (
            <div
              key={theme.id}
              role="option"
              aria-selected={isSelected}
              tabIndex={0}
              className={`theme-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onToggleTheme(theme)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleTheme(theme);
                }
              }}
            >
              <div className="theme-card-top">
                <span
                  className="theme-cat-tag"
                  style={{
                    color: cat?.accentColor ?? '#D96B27',
                    backgroundColor: cat?.bgColor ?? '#FDF1E8',
                  }}
                >
                  {getCategoryIcon(theme.categoryId)} {cat?.name ?? '自定义'}
                </span>
                {theme.isCustom && cat && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="theme-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditTheme(theme, cat);
                      }}
                      aria-label={`编辑 ${theme.title}`}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="theme-action-btn danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTheme(theme.id);
                      }}
                      aria-label={`删除 ${theme.title}`}
                    >
                      删除
                    </button>
                  </div>
                )}
              </div>
              <div className="theme-card-title">{theme.title}</div>
              {theme.clueHint && <div className="theme-card-clue">{theme.clueHint}</div>}
            </div>
          );
        })}

        {currentCategoryObj && (
          <button
            type="button"
            className="theme-add-card"
            onClick={() => onOpenNewTheme(currentCategoryObj)}
          >
            <span style={{ fontSize: 22, lineHeight: 1 }}>＋</span>
            <span style={{ fontSize: 13, fontWeight: 700 }}>新建子主题</span>
          </button>
        )}
      </div>
    </section>
  );
}

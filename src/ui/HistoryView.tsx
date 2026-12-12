import type { AggregateMeta, PeriodStats, WalkSession } from '../types/domain';
import { formatDateTime, formatDuration } from './format';

interface HistoryViewProps {
  meta: AggregateMeta;
  period: 'week' | 'month';
  periodStats: PeriodStats;
  walks: WalkSession[];
  onPeriodChange: (period: 'week' | 'month') => void;
  onSelectWalk: (walk: WalkSession) => void;
  onGoToSetup: () => void;
}

export function HistoryView({
  meta,
  period,
  periodStats,
  walks,
  onPeriodChange,
  onSelectWalk,
  onGoToSetup,
}: HistoryViewProps) {
  return (
    <section aria-label="足迹总结">
      <div className="stats-card">
        <div className="stats-header">
          <div>
            <h2 className="section-title">阶段性回顾</h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              累计完成 {meta.totalCompletedWalks} 次步行 · {meta.totalDiscoveries} 次发现（永不清零）
            </p>
          </div>
          <div className="mode-switch" role="group" aria-label="统计周期">
            <button
              type="button"
              className={`mode-btn ${period === 'week' ? 'active' : ''}`}
              onClick={() => onPeriodChange('week')}
            >
              本周
            </button>
            <button
              type="button"
              className={`mode-btn ${period === 'month' ? 'active' : ''}`}
              onClick={() => onPeriodChange('month')}
            >
              本月
            </button>
          </div>
        </div>

        <div className="stats-numbers">
          <div className="stat-box">
            <div className="stat-value">{periodStats.walkCount}</div>
            <div className="stat-label">{period === 'week' ? '本周步行次数' : '本月步行次数'}</div>
          </div>
          <div className="stat-box">
            <div className="stat-value">{periodStats.discoveryCount}</div>
            <div className="stat-label">{period === 'week' ? '本周发现总数' : '本月发现总数'}</div>
          </div>
        </div>

        <div className="category-bars">
          {periodStats.categoryBreakdown.map((item) => (
            <div className="bar-row" key={item.categoryId}>
              <span
                style={{
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.categoryName}
              </span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${Math.round(item.ratio * 100)}%`,
                    backgroundColor: item.accentColor,
                  }}
                />
              </div>
              <span style={{ textAlign: 'right', fontWeight: 700 }}>{item.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="section-header">
        <h2 className="section-title">历史步行记录</h2>
        <span className="section-hint">共 {walks.length} 次</span>
      </div>

      {walks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-emoji">👣</div>
          <div>还没有已完成的步行观察记录</div>
          <button type="button" className="primary-btn" onClick={onGoToSetup}>
            去选个主题出发
          </button>
        </div>
      ) : (
        <div className="history-list">
          {walks.map((walk) => (
            <button
              key={walk.id}
              type="button"
              className="history-card"
              onClick={() => onSelectWalk(walk)}
            >
              <div className="history-card-top">
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  {walk.targets.map((t) => t.themeTitle).join(' · ')}
                </div>
                <span className="history-count-pill">{walk.totalCount} 次发现</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 12 }}>
                <span>{formatDateTime(walk.startedAt)}</span>
                <span>时长 {formatDuration(walk.durationSec)}</span>
                <span>照片 {walk.entries.filter((e) => e.mode === 'photo').length} 张</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

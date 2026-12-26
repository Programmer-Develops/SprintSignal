import { Filter, Plus, Search, X } from 'lucide-react'

export default function FilterBar({
  filters,
  onChange,
  members,
  riskCounts,
  visibleCount,
  totalCount,
  canCreateCard,
  onQuickAddCard,
}) {
  const hasActiveFilter =
    filters.query ||
    filters.signal !== 'all' ||
    filters.assignee !== 'all' ||
    filters.priority !== 'all'

  return (
    <div className="filter-bar" role="region" aria-label="Board filters and risk triage">
      <div className="filter-left">
        <div className="search-field">
          <Search size={14} />
          <input
            type="text"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Search key, task, or blocker..."
            aria-label="Search cards"
          />
          {filters.query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onChange({ ...filters, query: '' })}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="signal-pills" role="group" aria-label="Risk signal filters">
          <button
            type="button"
            className={`signal-pill ${filters.signal === 'all' ? 'active' : ''}`}
            onClick={() => onChange({ ...filters, signal: 'all' })}
          >
            All
          </button>
          <button
            type="button"
            className={`signal-pill ${filters.signal === 'risk' ? 'active' : ''}`}
            onClick={() => onChange({ ...filters, signal: 'risk' })}
          >
            At Risk
            {riskCounts.atRisk > 0 && <span className="pill-num">{riskCounts.atRisk}</span>}
          </button>
          <button
            type="button"
            className={`signal-pill ${filters.signal === 'overdue' ? 'active' : ''}`}
            onClick={() => onChange({ ...filters, signal: 'overdue' })}
          >
            Overdue
          </button>
          <button
            type="button"
            className={`signal-pill ${filters.signal === 'mine' ? 'active' : ''}`}
            onClick={() => onChange({ ...filters, signal: 'mine' })}
          >
            My Tasks
          </button>
        </div>

        <select
          className="filter-select"
          value={filters.assignee}
          onChange={(e) => onChange({ ...filters, assignee: e.target.value })}
          aria-label="Filter by assignee"
        >
          <option value="all">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => (
            <option key={m.email} value={m.email.toLowerCase()}>
              {m.name}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={filters.priority}
          onChange={(e) => onChange({ ...filters, priority: e.target.value })}
          aria-label="Filter by priority"
        >
          <option value="all">All priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {hasActiveFilter && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => onChange({ query: '', signal: 'all', assignee: 'all', priority: 'all' })}
          >
            <Filter size={12} />
            Reset
          </button>
        )}
      </div>

      <div className="filter-right">
        <span className="filter-summary">
          {hasActiveFilter ? `${visibleCount} of ${totalCount} cards` : `${totalCount} cards`}
        </span>
        {canCreateCard && (
          <button type="button" className="btn btn-sm btn-primary" onClick={onQuickAddCard}>
            <Plus size={14} />
            New Card
          </button>
        )}
      </div>
    </div>
  )
}

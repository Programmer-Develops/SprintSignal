import { useState } from 'react'
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Radio,
  RefreshCw,
  X,
} from 'lucide-react'
import { formatPulseAsMarkdown, formatRelativeTime } from '../utils/riskEngine'

function EvidenceChips({ cardIds = [], cardLookup = {}, onLocateCard, onOpenCard }) {
  const resolved = cardIds.map((id) => cardLookup[id]).filter(Boolean)
  if (!resolved.length) return null

  return (
    <div className="evidence-row" aria-label="Supporting board cards">
      {resolved.map((card) => (
        <div key={card.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          <button
            type="button"
            className="evidence-chip"
            onClick={() => onLocateCard(card.id)}
            title={`Locate ${card.key} (${card.listTitle}) on the board`}
          >
            <Crosshair size={11} />
            <span className="ev-key">{card.key}</span>
            <span className="ev-title">{card.title}</span>
          </button>
          <button
            type="button"
            className="icon-btn sm bordered"
            style={{ width: 25, height: 25, borderRadius: 6 }}
            onClick={() => onOpenCard(card.id)}
            title={`Open ${card.key} details`}
            aria-label={`Open ${card.key} details`}
          >
            <ArrowUpRight size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}

export default function BoardPulsePanel({
  boardTitle,
  pulseState,
  isStale,
  onRefresh,
  onClose,
  onLocateCard,
  onOpenCard,
  onCopied,
}) {
  const [copied, setCopied] = useState(false)
  const { data: pulse, loading, error } = pulseState

  async function handleCopyStandup() {
    if (!pulse) return
    const md = formatPulseAsMarkdown(boardTitle, pulse)
    try {
      await navigator.clipboard.writeText(md)
      setCopied(true)
      onCopied?.('Stand-up update copied as Markdown')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      onCopied?.('Could not access clipboard in this browser context', 'warning')
    }
  }

  return (
    <aside className="pulse-panel" aria-label="AI Board Pulse stand-up brief">
      <header className="pulse-header">
        <div className="pulse-title-block">
          <h2>
            <Activity size={16} color="var(--signal)" />
            Board Pulse
          </h2>
          <div className="pulse-engine-badge">
            <Radio size={11} color="var(--signal)" />
            <span>{pulse?.engine?.label || 'Grounded Stand-Up Intelligence'}</span>
          </div>
        </div>

        <div className="pulse-header-actions">
          <button
            type="button"
            className="icon-btn bordered"
            onClick={handleCopyStandup}
            disabled={!pulse || loading}
            title="Copy stand-up update as Markdown"
            aria-label="Copy stand-up update"
          >
            {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
          </button>
          <button
            type="button"
            className="icon-btn bordered"
            onClick={onRefresh}
            disabled={loading}
            title="Regenerate Board Pulse"
            aria-label="Refresh Board Pulse"
          >
            <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Board Pulse">
            <X size={16} />
          </button>
        </div>
      </header>

      <div className="pulse-body">
        {isStale && pulse && !loading && (
          <div className="info-callout" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span>Board cards changed since this pulse ran.</span>
            <button type="button" className="btn btn-sm btn-primary" onClick={onRefresh}>
              Refresh
            </button>
          </div>
        )}

        {loading && (
          <div className="pulse-skeleton" aria-busy="true">
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Analyzing blockers, due dates, WIP limits & card activity...
            </div>
            <div className="skeleton-block" style={{ height: 112 }} />
            <div className="skeleton-block" />
            <div className="skeleton-block" />
            <div className="skeleton-block" />
          </div>
        )}

        {error && !loading && (
          <div className="form-error-banner" role="alert">
            {error}
          </div>
        )}

        {pulse && !loading && (
          <>
            <section className="pulse-health-banner">
              <div className="pulse-health-top">
                <div className="pulse-score-ring">
                  <strong>{pulse.health.score}</strong>
                  <span>/100</span>
                </div>
                <span className={`health-chip ${pulse.health.status}`}>{pulse.health.label}</span>
              </div>
              <p className="pulse-headline">{pulse.health.headline}</p>
              <div className="pulse-kpi-grid">
                <div className="pulse-kpi success">
                  <strong>{pulse.health.metrics.done}</strong>
                  <span>Done</span>
                </div>
                <div className="pulse-kpi">
                  <strong>{pulse.health.metrics.active + pulse.health.metrics.review}</strong>
                  <span>In Flight</span>
                </div>
                <div className={`pulse-kpi ${pulse.health.metrics.blocked > 0 ? 'danger' : ''}`}>
                  <strong>{pulse.health.metrics.blocked}</strong>
                  <span>Blocked</span>
                </div>
                <div className={`pulse-kpi ${pulse.health.metrics.overdue > 0 ? 'warning' : ''}`}>
                  <strong>{pulse.health.metrics.overdue}</strong>
                  <span>Overdue</span>
                </div>
              </div>
            </section>

            {/* 1. What is progressing / got done */}
            <section className="pulse-section">
              <div className="pulse-section-heading">
                <span>
                  <CheckCircle2 size={14} color="var(--success)" />
                  What got done
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{pulse.done.length}</span>
              </div>

              {pulse.done.map((item) => (
                <article key={item.id} className="pulse-item-card done-card">
                  <h3 className="pulse-item-title">{item.summary}</h3>
                  {item.detail && <p className="pulse-item-desc">{item.detail}</p>}
                  <EvidenceChips
                    cardIds={item.cardIds}
                    cardLookup={pulse.cardLookup}
                    onLocateCard={onLocateCard}
                    onOpenCard={onOpenCard}
                  />
                </article>
              ))}
            </section>

            {/* 2. What's blocked or at risk — and why? */}
            <section className="pulse-section">
              <div className="pulse-section-heading">
                <span>
                  <AlertOctagon size={14} color="var(--danger)" />
                  Blocked or at risk — and why
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{pulse.risks.length}</span>
              </div>

              {pulse.risks.length === 0 ? (
                <article className="pulse-item-card done-card">
                  <h3 className="pulse-item-title">Zero active blockers or overdue items</h3>
                  <p className="pulse-item-desc">
                    All in-flight tasks are progressing within WIP limits and target deadlines.
                  </p>
                </article>
              ) : (
                pulse.risks.map((risk) => (
                  <article key={risk.id} className={`pulse-item-card severity-${risk.severity}`}>
                    <div className="pulse-item-top">
                      <span className={`pulse-severity-tag ${risk.severity}`}>{risk.severity}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                        {risk.category}
                      </span>
                    </div>
                    <h3 className="pulse-item-title">{risk.title}</h3>
                    <p className="pulse-item-desc">{risk.why}</p>
                    <EvidenceChips
                      cardIds={risk.cardIds}
                      cardLookup={pulse.cardLookup}
                      onLocateCard={onLocateCard}
                      onOpenCard={onOpenCard}
                    />
                  </article>
                ))
              )}
            </section>

            {/* 3. What should the team do next? */}
            <section className="pulse-section">
              <div className="pulse-section-heading">
                <span>
                  <ArrowRight size={14} color="var(--text-primary)" />
                  Recommended next steps
                </span>
              </div>

              {pulse.nextSteps.map((step, idx) => (
                <article key={step.id} className="pulse-item-card">
                  <div className="pulse-next-header">
                    <span className="step-num-badge">{step.priority || idx + 1}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <h3 className="pulse-item-title">{step.action}</h3>
                      </div>
                      <p className="pulse-item-desc">{step.rationale}</p>
                      <div style={{ marginTop: 6 }}>
                        <span className="owner-hint-pill">Recommended owner: {step.ownerHint}</span>
                      </div>
                    </div>
                  </div>
                  <EvidenceChips
                    cardIds={step.cardIds}
                    cardLookup={pulse.cardLookup}
                    onLocateCard={onLocateCard}
                    onOpenCard={onOpenCard}
                  />
                </article>
              ))}
            </section>
          </>
        )}
      </div>

      <footer className="pulse-footer">
        <span>
          Click any task chip to spotlight on board ·{' '}
          {pulse?.generatedAt ? `Updated ${formatRelativeTime(pulse.generatedAt)}` : 'Ready'}
        </span>
      </footer>
    </aside>
  )
}

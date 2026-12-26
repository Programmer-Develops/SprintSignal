const DAY_MS = 24 * 60 * 60 * 1000
const STALE_WARNING_DAYS = 3
const STALE_CRITICAL_DAYS = 5

const PRIORITY_WEIGHT = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
}

function startOfDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function parseIsoDate(isoString) {
  if (!isoString || typeof isoString !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoString.trim())
  if (!match) return null
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

function diffDays(laterDate, earlierDate) {
  return Math.floor((startOfDay(laterDate) - startOfDay(earlierDate)) / DAY_MS)
}

export function formatShortDue(isoString) {
  const d = parseIsoDate(isoString)
  if (!d) return isoString || ''
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return ''
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHrs = Math.floor(diffMin / 60)
  if (diffHrs < 24) return `${diffHrs}h ago`
  const diffD = Math.floor(diffHrs / 24)
  if (diffD < 7) return `${diffD}d ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function inferListStage(list) {
  if (list?.stage && ['backlog', 'active', 'review', 'done'].includes(list.stage)) {
    return list.stage
  }
  const title = (list?.title || '').toLowerCase()
  if (title.includes('done') || title.includes('complete') || title.includes('shipped')) return 'done'
  if (title.includes('review') || title.includes('qa') || title.includes('test')) return 'review'
  if (title.includes('backlog') || title.includes('todo') || title.includes('to do')) return 'backlog'
  return 'active'
}

export function analyzeBoardRisks(board, now = new Date()) {
  const lists = Array.isArray(board?.lists) ? board.lists : []
  const cardIndex = new Map()
  const allEntries = []

  for (const list of lists) {
    const stage = inferListStage(list)
    for (const card of list.cards || []) {
      const entry = { card, listId: list.id, listTitle: list.title, stage }
      cardIndex.set(card.id, entry)
      allEntries.push(entry)
    }
  }

  const cardSignals = {}
  const doneEntries = []
  const blockedCards = []
  const atRiskCards = []
  const overdueCards = []
  const dueSoonCards = []
  const stalledCards = []
  const dependencyBlockedCards = []
  const unassignedActiveCards = []
  const activeWorkloadByAssignee = new Map()

  for (const entry of allEntries) {
    const { card, stage, listTitle } = entry
    const signals = []

    if (stage === 'done') {
      doneEntries.push(entry)
      cardSignals[card.id] = {
        level: 'done',
        signals: [],
        daysOverdue: 0,
        stalledDays: 0,
        unresolvedDependencies: [],
      }
      continue
    }

    if (card.status === 'blocked') {
      const reason = card.blockerReason?.trim() || 'Marked as blocked without a documented reason'
      signals.push({ type: 'blocked', severity: 'critical', label: 'Blocked', detail: reason })
      blockedCards.push({ ...entry, reason })
    } else if (card.status === 'at_risk') {
      const reason = card.blockerReason?.trim() || 'Flagged at risk by the team'
      signals.push({ type: 'at_risk', severity: 'warning', label: 'At Risk', detail: reason })
      atRiskCards.push({ ...entry, reason })
    }

    const unresolvedDependencies = []
    for (const depId of card.blockedByCardIds || []) {
      const depEntry = cardIndex.get(depId)
      if (depEntry && depEntry.stage !== 'done') {
        unresolvedDependencies.push({
          id: depEntry.card.id,
          key: depEntry.card.key || depEntry.card.id,
          title: depEntry.card.title,
          listTitle: depEntry.listTitle,
          status: depEntry.card.status,
        })
      }
    }
    if (unresolvedDependencies.length > 0) {
      signals.push({
        type: 'dependency',
        severity: stage === 'active' || stage === 'review' ? 'critical' : 'warning',
        label: `Waits on ${unresolvedDependencies.map((d) => d.key).join(', ')}`,
        detail: `Depends on unfinished ${unresolvedDependencies.map((d) => `${d.key} (${d.title})`).join('; ')}`,
      })
      dependencyBlockedCards.push({ ...entry, unresolvedDependencies })
    }

    let daysOverdue = 0
    const parsedDue = parseIsoDate(card.dueDate)
    if (parsedDue) {
      const deltaFromDue = diffDays(now, parsedDue)
      if (deltaFromDue > 0) {
        daysOverdue = deltaFromDue
        const severity =
          deltaFromDue >= 2 || card.priority === 'urgent' || card.priority === 'high'
            ? 'critical'
            : 'warning'
        signals.push({
          type: 'overdue',
          severity,
          label: `Overdue ${deltaFromDue}d`,
          detail: `Due ${card.dueDate} (${deltaFromDue} ${deltaFromDue === 1 ? 'day' : 'days'} overdue in ${listTitle})`,
        })
        overdueCards.push({ ...entry, daysOverdue: deltaFromDue })
      } else if (deltaFromDue >= -1) {
        const label = deltaFromDue === 0 ? 'Due today' : 'Due tomorrow'
        signals.push({
          type: 'due_soon',
          severity: 'warning',
          label,
          detail: `${label} (${card.dueDate}) while still in ${listTitle}`,
        })
        dueSoonCards.push({ ...entry, dueLabel: label })
      }
    }

    let stalledDays = 0
    if (stage === 'active' || stage === 'review') {
      const lastTouch = card.updatedAt
        ? new Date(card.updatedAt)
        : card.movedToListAt
          ? new Date(card.movedToListAt)
          : null
      if (lastTouch && !Number.isNaN(lastTouch.getTime())) {
        const ageDays = Math.max(0, diffDays(now, lastTouch))
        if (ageDays >= STALE_WARNING_DAYS) {
          stalledDays = ageDays
          signals.push({
            type: 'stalled',
            severity: ageDays >= STALE_CRITICAL_DAYS ? 'critical' : 'warning',
            label: `Stalled ${ageDays}d`,
            detail: `No updates for ${ageDays} days in ${listTitle}`,
          })
          stalledCards.push({ ...entry, stalledDays: ageDays })
        }
      }

      if (!card.assigneeEmail && !card.assigneeName) {
        signals.push({
          type: 'unassigned',
          severity: 'warning',
          label: 'Unassigned',
          detail: `Active card in ${listTitle} has no assigned owner`,
        })
        unassignedActiveCards.push(entry)
      } else {
        const key = (card.assigneeEmail || card.assigneeName).toLowerCase()
        if (!activeWorkloadByAssignee.has(key)) {
          activeWorkloadByAssignee.set(key, {
            email: card.assigneeEmail,
            name: card.assigneeName || card.assigneeInitials || 'Teammate',
            initials: card.assigneeInitials || 'TM',
            entries: [],
          })
        }
        activeWorkloadByAssignee.get(key).entries.push(entry)
      }
    }

    const hasCritical = signals.some((s) => s.severity === 'critical')
    const hasWarning = signals.some((s) => s.severity === 'warning')
    cardSignals[card.id] = {
      level: hasCritical ? 'critical' : hasWarning ? 'warning' : 'healthy',
      signals,
      daysOverdue,
      stalledDays,
      unresolvedDependencies,
    }
  }

  const wipBreaches = []
  for (const list of lists) {
    if (list.wipLimit && list.cards.length > list.wipLimit) {
      wipBreaches.push({
        listId: list.id,
        listTitle: list.title,
        count: list.cards.length,
        limit: list.wipLimit,
        cardIds: list.cards.map((c) => c.id),
      })
    }
  }

  const overloadedAssignees = []
  for (const workload of activeWorkloadByAssignee.values()) {
    if (workload.entries.length >= 3) {
      overloadedAssignees.push({ ...workload, cardIds: workload.entries.map((e) => e.card.id) })
    }
  }

  doneEntries.sort((a, b) => {
    const tA = new Date(a.card.completedAt || a.card.updatedAt || 0).getTime()
    const tB = new Date(b.card.completedAt || b.card.updatedAt || 0).getTime()
    return tB - tA
  })

  const uniqueRiskCardIds = new Set(
    Object.entries(cardSignals)
      .filter(([, meta]) => meta.level === 'critical' || meta.level === 'warning')
      .map(([id]) => id),
  )

  let penalty = 0
  penalty += blockedCards.length * 14
  penalty += overdueCards.length * 9
  penalty += stalledCards.length * 7
  penalty += wipBreaches.length * 8
  penalty += overloadedAssignees.length * 5
  penalty += atRiskCards.length * 5
  penalty += dueSoonCards.length * 3
  penalty += unassignedActiveCards.length * 4

  const score = Math.max(15, Math.min(100, 100 - penalty))
  const status = score >= 80 ? 'healthy' : score >= 55 ? 'attention' : 'at_risk'
  const label = status === 'healthy' ? 'On Track' : status === 'attention' ? 'Needs Attention' : 'At Risk'

  const stageCounts = { backlog: 0, active: 0, review: 0, done: 0 }
  for (const entry of allEntries) stageCounts[entry.stage] = (stageCounts[entry.stage] || 0) + 1

  const cardLookup = {}
  for (const entry of allEntries) {
    const { card, listId, listTitle, stage } = entry
    cardLookup[card.id] = {
      id: card.id,
      key: card.key || card.id.slice(-4).toUpperCase(),
      title: card.title,
      listId,
      listTitle,
      stage,
      status: card.status,
      priority: card.priority,
      dueDate: card.dueDate || '',
      assigneeName: card.assigneeName || '',
      assigneeInitials: card.assigneeInitials || '',
      riskLevel: cardSignals[card.id]?.level || 'healthy',
    }
  }

  return {
    nowIso: now.toISOString(),
    cardSignals,
    cardLookup,
    doneEntries,
    blockedCards,
    atRiskCards,
    overdueCards,
    dueSoonCards,
    stalledCards,
    dependencyBlockedCards,
    unassignedActiveCards,
    wipBreaches,
    overloadedAssignees,
    health: {
      score,
      status,
      label,
      metrics: {
        total: allEntries.length,
        done: stageCounts.done,
        active: stageCounts.active,
        review: stageCounts.review,
        backlog: stageCounts.backlog,
        blocked: blockedCards.length,
        atRisk: uniqueRiskCardIds.size,
        overdue: overdueCards.length,
        stalled: stalledCards.length,
        wipBreaches: wipBreaches.length,
      },
    },
  }
}

export function buildLocalPulse(board) {
  const analysis = analyzeBoardRisks(board)
  const {
    doneEntries,
    blockedCards,
    overdueCards,
    stalledCards,
    dependencyBlockedCards,
    wipBreaches,
    overloadedAssignees,
    dueSoonCards,
    atRiskCards,
    unassignedActiveCards,
    health,
    cardLookup,
  } = analysis

  const done = []
  if (doneEntries.length === 0) {
    done.push({
      id: 'done-empty',
      summary: 'No cards have reached Done yet in this sprint.',
      detail: `${health.metrics.active} active and ${health.metrics.review} in-review cards are in flight.`,
      cardIds: [],
    })
  } else {
    const pct = health.metrics.total > 0 ? Math.round((doneEntries.length / health.metrics.total) * 100) : 0
    done.push({
      id: 'done-velocity',
      summary: `${doneEntries.length} of ${health.metrics.total} sprint tasks completed (${pct}% completion).`,
      detail: `Completed work spans ${[...new Set(doneEntries.flatMap((e) => e.card.labels || []))]
        .slice(0, 4)
        .join(', ') || 'core sprint deliverables'}.`,
      cardIds: doneEntries.slice(0, 4).map((e) => e.card.id),
    })

    for (const entry of doneEntries.slice(0, 3)) {
      const doneChecks = (entry.card.checklist || []).filter((i) => i.done).length
      const totalChecks = (entry.card.checklist || []).length
      const checkNote = totalChecks > 0 ? ` (${doneChecks}/${totalChecks} subtasks verified)` : ''
      done.push({
        id: `done-${entry.card.id}`,
        summary: entry.card.title,
        detail: `${entry.card.assigneeName ? `Delivered by ${entry.card.assigneeName}` : 'Completed'}${checkNote}.`,
        cardIds: [entry.card.id],
      })
    }
  }

  const risks = []
  const seen = new Set()

  for (const item of blockedCards) {
    const downstream = dependencyBlockedCards.filter((d) =>
      d.unresolvedDependencies.some((dep) => dep.id === item.card.id),
    )
    const cascadeNote =
      downstream.length > 0 ? ` Also blocking downstream work (${downstream.map((d) => d.card.key).join(', ')}).` : ''
    const overdueEntry = overdueCards.find((o) => o.card.id === item.card.id)
    const overdueNote = overdueEntry ? ` Already ${overdueEntry.daysOverdue}d overdue.` : ''

    risks.push({
      id: `risk-blocked-${item.card.id}`,
      severity: 'critical',
      category: 'Blocker',
      title: `${item.card.key} is blocked in ${item.listTitle}`,
      why: `${item.reason}.${overdueNote}${cascadeNote}`,
      cardIds: [item.card.id, ...downstream.map((d) => d.card.id)],
    })
    seen.add(item.card.id)
  }

  const overdueSorted = [...overdueCards].sort(
    (a, b) =>
      b.daysOverdue - a.daysOverdue ||
      (PRIORITY_WEIGHT[b.card.priority] || 0) - (PRIORITY_WEIGHT[a.card.priority] || 0),
  )

  for (const item of overdueSorted) {
    if (seen.has(item.card.id)) continue
    const stalled = stalledCards.find((s) => s.card.id === item.card.id)
    const parts = [`Missed due date (${item.card.dueDate}) by ${item.daysOverdue} ${item.daysOverdue === 1 ? 'day' : 'days'}`]
    if (stalled) parts.push(`no card activity for ${stalled.stalledDays} days`)
    if (item.card.blockerReason) parts.push(item.card.blockerReason)

    risks.push({
      id: `risk-overdue-${item.card.id}`,
      severity: item.daysOverdue >= 2 || stalled ? 'critical' : 'high',
      category: stalled ? 'Overdue & Stalled' : 'Overdue',
      title: `${item.card.key} slipped past deadline in ${item.listTitle}`,
      why: `${parts.join(' — ')}.`,
      cardIds: [item.card.id],
    })
    seen.add(item.card.id)
  }

  for (const item of stalledCards) {
    if (seen.has(item.card.id)) continue
    risks.push({
      id: `risk-stalled-${item.card.id}`,
      severity: item.stalledDays >= STALE_CRITICAL_DAYS ? 'high' : 'medium',
      category: 'Stalled',
      title: `${item.card.key} has stalled in ${item.listTitle} for ${item.stalledDays} days`,
      why: `No updates recorded for ${item.stalledDays} days${item.card.dueDate ? ` with target date ${item.card.dueDate}` : ''}. Needs a quick status check or handoff.`,
      cardIds: [item.card.id],
    })
    seen.add(item.card.id)
  }

  for (const item of dependencyBlockedCards) {
    if (seen.has(item.card.id)) continue
    risks.push({
      id: `risk-dep-${item.card.id}`,
      severity: item.stage === 'active' ? 'high' : 'medium',
      category: 'Dependency',
      title: `${item.card.key} is gated on unfinished ${item.unresolvedDependencies.map((d) => d.key).join(', ')}`,
      why: `${item.card.blockerReason ? `${item.card.blockerReason}. ` : ''}Cannot finish until ${item.unresolvedDependencies
        .map((d) => `${d.key} (${d.listTitle})`)
        .join(' and ')} moves to Done.`,
      cardIds: [item.card.id, ...item.unresolvedDependencies.map((d) => d.id)],
    })
    seen.add(item.card.id)
  }

  for (const breach of wipBreaches) {
    risks.push({
      id: `risk-wip-${breach.listId}`,
      severity: 'high',
      category: 'WIP Overload',
      title: `${breach.listTitle} exceeds WIP limit (${breach.count}/${breach.limit})`,
      why: `Running ${breach.count} concurrent items against a cap of ${breach.limit} fragments focus and lengthens cycle time.`,
      cardIds: breach.cardIds.slice(0, 4),
    })
  }

  for (const person of overloadedAssignees) {
    risks.push({
      id: `risk-load-${person.initials}`,
      severity: 'medium',
      category: 'Bottleneck',
      title: `${person.name} carries ${person.entries.length} concurrent active/review tasks`,
      why: `High individual WIP creates a single-person delivery bottleneck across ${person.entries.map((e) => e.card.key).join(', ')}.`,
      cardIds: person.cardIds,
    })
  }

  for (const item of [...atRiskCards, ...dueSoonCards]) {
    if (seen.has(item.card.id)) continue
    risks.push({
      id: `risk-watch-${item.card.id}`,
      severity: 'medium',
      category: item.dueLabel ? 'Due Soon' : 'At Risk',
      title: `${item.card.key} needs attention (${item.dueLabel || 'At Risk'})`,
      why: item.reason || `Target date is ${item.card.dueDate} while still in ${item.listTitle}.`,
      cardIds: [item.card.id],
    })
    seen.add(item.card.id)
  }

  if (unassignedActiveCards.length > 0) {
    risks.push({
      id: 'risk-unassigned',
      severity: 'medium',
      category: 'Ownership Gap',
      title: `${unassignedActiveCards.length} active ${unassignedActiveCards.length === 1 ? 'task lacks' : 'tasks lack'} an owner`,
      why: 'In-flight work without an explicit assignee tends to drift silently between stand-ups.',
      cardIds: unassignedActiveCards.map((e) => e.card.id),
    })
  }

  const nextSteps = []
  let priority = 1

  if (blockedCards.length > 0) {
    const primary = blockedCards[0]
    const downstream = dependencyBlockedCards.filter((d) =>
      d.unresolvedDependencies.some((dep) => dep.id === primary.card.id),
    )
    nextSteps.push({
      id: 'next-unblock',
      priority: priority++,
      action: `Escalate and clear the blocker on ${primary.card.key} first`,
      rationale: `${primary.reason}.${downstream.length > 0 ? ` Unblocking immediately frees ${downstream.map((d) => d.card.key).join(', ')}.` : ''}`,
      ownerHint: primary.card.assigneeName || 'Board Owner',
      cardIds: [primary.card.id, ...downstream.map((d) => d.card.id)],
    })
  }

  const nonBlockedOverdue = overdueSorted.find((o) => !blockedCards.some((b) => b.card.id === o.card.id))
  if (nonBlockedOverdue) {
    nextSteps.push({
      id: 'next-overdue',
      priority: priority++,
      action: `Pair to close or re-scope ${nonBlockedOverdue.card.key} today`,
      rationale: `Overdue by ${nonBlockedOverdue.daysOverdue}d in ${nonBlockedOverdue.listTitle}${nonBlockedOverdue.card.blockerReason ? ` (${nonBlockedOverdue.card.blockerReason})` : ''}.`,
      ownerHint: nonBlockedOverdue.card.assigneeName || 'Team',
      cardIds: [nonBlockedOverdue.card.id],
    })
  }

  const reviewCards = Object.values(cardLookup).filter((c) => c.stage === 'review')
  if (reviewCards.length > 0) {
    const stalledReview = stalledCards.find((s) => s.stage === 'review')
    nextSteps.push({
      id: 'next-review',
      priority: priority++,
      action: stalledReview
        ? `Complete review sign-off on ${stalledReview.card.key} to clear review queue`
        : 'Merge ready items in In Review to lock in sprint progress',
      rationale: stalledReview
        ? `Sitting in ${stalledReview.listTitle} for ${stalledReview.stalledDays} days — fast win before pulling new work.`
        : `${reviewCards.length} ${reviewCards.length === 1 ? 'card is' : 'cards are'} one review away from Done.`,
      ownerHint: 'Peer Reviewer',
      cardIds: stalledReview ? [stalledReview.card.id] : reviewCards.slice(0, 2).map((c) => c.id),
    })
  }

  if (wipBreaches.length > 0) {
    const breach = wipBreaches[0]
    nextSteps.push({
      id: 'next-wip',
      priority: priority++,
      action: `Pause pulling new cards until ${breach.listTitle} drops to ${breach.limit} items`,
      rationale: `Currently at ${breach.count}/${breach.limit}; swarm on active work instead of adding parallel WIP.`,
      ownerHint: 'Whole Team',
      cardIds: breach.cardIds.slice(0, 3),
    })
  }

  if (nextSteps.length === 0) {
    nextSteps.push({
      id: 'next-steady',
      priority: 1,
      action: 'Maintain momentum on active sprint tasks and prep upcoming backlog work',
      rationale: 'No critical blockers or overdue cards detected — stay within WIP limits.',
      ownerHint: 'Team',
      cardIds: Object.values(cardLookup)
        .filter((c) => c.stage === 'active')
        .slice(0, 2)
        .map((c) => c.id),
    })
  }

  const headline =
    risks.length === 0
      ? `Sprint is healthy (${health.score}/100) with ${doneEntries.length} completed and zero active blockers.`
      : `${blockedCards.length} blocked, ${overdueCards.length} overdue, and ${stalledCards.length} stalled ${
          stalledCards.length === 1 ? 'task' : 'tasks'
        } need attention to protect the sprint goal.`

  return {
    generatedAt: analysis.nowIso,
    engine: {
      mode: 'deterministic',
      label: 'Risk Signal Engine · Offline Grounded',
      model: 'local-risk-engine-v1',
    },
    health: { ...health, headline },
    done,
    risks,
    nextSteps: nextSteps.slice(0, 4),
    cardLookup,
  }
}

export function formatPulseAsMarkdown(boardTitle, pulse) {
  if (!pulse) return ''
  const cite = (ids = []) =>
    ids
      .map((id) => pulse.cardLookup?.[id])
      .filter(Boolean)
      .map((c) => `\`${c.key}\``)
      .join(', ')

  const lines = [
    `## SprintSignal Board Pulse — ${boardTitle}`,
    `**Health:** ${pulse.health.score}/100 (${pulse.health.label}) — ${pulse.health.headline}`,
    '',
    '### What got done',
    ...pulse.done.map((item) => `- **${item.summary}** — ${item.detail}${item.cardIds?.length ? ` (${cite(item.cardIds)})` : ''}`),
    '',
    '### Blocked or at risk — and why',
    ...(pulse.risks.length > 0
      ? pulse.risks.map(
          (r) =>
            `- **[${r.severity.toUpperCase()} · ${r.category}] ${r.title}**: ${r.why}${r.cardIds?.length ? ` (${cite(r.cardIds)})` : ''}`,
        )
      : ['- No active blockers or overdue items detected.']),
    '',
    '### Recommended next steps',
    ...pulse.nextSteps.map(
      (n, idx) =>
        `${idx + 1}. **${n.action}** (${n.ownerHint}) — ${n.rationale}${n.cardIds?.length ? ` (${cite(n.cardIds)})` : ''}`,
    ),
  ]

  return lines.join('\n')
}

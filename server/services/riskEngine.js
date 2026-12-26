/**
 * Deterministic Risk Signal Engine
 *
 * Computes verifiable sprint metrics and per-card risk signals directly from board state.
 * Used both for real-time visual risk indicators and as the grounded fact layer
 * passed to the AI Board Pulse synthesizer so insights never hallucinate tasks or dates.
 */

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

function parseIsoDate(isoString) {
  if (!isoString || typeof isoString !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoString.trim())
  if (!match) return null
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

function diffDays(laterDate, earlierDate) {
  return Math.floor((startOfDay(laterDate) - startOfDay(earlierDate)) / DAY_MS)
}

function inferListStage(list) {
  if (list.stage && ['backlog', 'active', 'review', 'done'].includes(list.stage)) {
    return list.stage
  }
  const title = (list.title || '').toLowerCase()
  if (title.includes('done') || title.includes('complete') || title.includes('shipped')) return 'done'
  if (title.includes('review') || title.includes('qa') || title.includes('test')) return 'review'
  if (title.includes('backlog') || title.includes('todo') || title.includes('to do') || title.includes('icebox')) {
    return 'backlog'
  }
  return 'active'
}

export function analyzeBoardRisks(board, now = new Date()) {
  const lists = Array.isArray(board?.lists) ? board.lists : []
  const cardIndex = new Map()
  const allEntries = []

  for (const list of lists) {
    const stage = inferListStage(list)
    for (const card of list.cards || []) {
      const entry = {
        card,
        listId: list.id,
        listTitle: list.title,
        stage,
      }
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

    // 1. Explicit blocker status
    if (card.status === 'blocked') {
      const reason = card.blockerReason?.trim()
        ? card.blockerReason.trim()
        : 'Marked as blocked without a documented reason'
      signals.push({
        type: 'blocked',
        severity: 'critical',
        label: 'Blocked',
        detail: reason,
      })
      blockedCards.push({ ...entry, reason })
    } else if (card.status === 'at_risk') {
      const reason = card.blockerReason?.trim()
        ? card.blockerReason.trim()
        : 'Flagged at risk by the team'
      signals.push({
        type: 'at_risk',
        severity: 'warning',
        label: 'At Risk',
        detail: reason,
      })
      atRiskCards.push({ ...entry, reason })
    }

    // 2. Unresolved card dependencies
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
      const depKeys = unresolvedDependencies.map((d) => d.key).join(', ')
      signals.push({
        type: 'dependency',
        severity: stage === 'active' || stage === 'review' ? 'critical' : 'warning',
        label: `Waits on ${depKeys}`,
        detail: `Depends on unfinished ${unresolvedDependencies.length === 1 ? 'task' : 'tasks'}: ${unresolvedDependencies
          .map((d) => `${d.key} (${d.title})`)
          .join('; ')}`,
      })
      dependencyBlockedCards.push({ ...entry, unresolvedDependencies })
    }

    // 3. Due date pressure (overdue or due soon)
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

    // 4. Stale / stalled in active or review stage
    let stalledDays = 0
    if (stage === 'active' || stage === 'review') {
      const lastTouch = card.updatedAt ? new Date(card.updatedAt) : card.movedToListAt ? new Date(card.movedToListAt) : null
      if (lastTouch && !Number.isNaN(lastTouch.getTime())) {
        const ageDays = Math.max(0, diffDays(now, lastTouch))
        if (ageDays >= STALE_WARNING_DAYS) {
          stalledDays = ageDays
          const severity = ageDays >= STALE_CRITICAL_DAYS ? 'critical' : 'warning'
          signals.push({
            type: 'stalled',
            severity,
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

  // 5. Systemic WIP limit breaches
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

  // 6. Assignee bottleneck / overload (3+ active/review cards)
  const overloadedAssignees = []
  for (const workload of activeWorkloadByAssignee.values()) {
    if (workload.entries.length >= 3) {
      overloadedAssignees.push({
        ...workload,
        cardIds: workload.entries.map((e) => e.card.id),
      })
    }
  }

  // Sort done entries by most recently completed
  doneEntries.sort((a, b) => {
    const tA = new Date(a.card.completedAt || a.card.updatedAt || 0).getTime()
    const tB = new Date(b.card.completedAt || b.card.updatedAt || 0).getTime()
    return tB - tA
  })

  // Compute Board Health Score (15..100)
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
  for (const entry of allEntries) {
    stageCounts[entry.stage] = (stageCounts[entry.stage] || 0) + 1
  }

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

export function buildDeterministicPulse(board, analysisInput) {
  const analysis = analysisInput || analyzeBoardRisks(board)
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

  // 1. WHAT GOT DONE
  const done = []
  if (doneEntries.length === 0) {
    done.push({
      id: 'done-empty',
      summary: 'No cards have reached Done yet in this sprint.',
      detail: `${health.metrics.active} active and ${health.metrics.review} in-review cards are currently in flight.`,
      cardIds: [],
    })
  } else {
    const pct = health.metrics.total > 0 ? Math.round((doneEntries.length / health.metrics.total) * 100) : 0
    done.push({
      id: 'done-velocity',
      summary: `${doneEntries.length} of ${health.metrics.total} sprint tasks completed (${pct}% completion).`,
      detail: `Completed work spans ${[
        ...new Set(doneEntries.flatMap((e) => e.card.labels || [])),
      ]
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
        summary: `${entry.card.title}`,
        detail: `${entry.card.assigneeName ? `Delivered by ${entry.card.assigneeName}` : 'Completed'}${checkNote}.`,
        cardIds: [entry.card.id],
      })
    }
  }

  // 2. WHAT'S BLOCKED OR AT RISK — AND WHY
  const risks = []
  const seenCardRisk = new Set()

  // Explicit blockers first (highest severity)
  for (const item of blockedCards) {
    const downstream = dependencyBlockedCards.filter((d) =>
      d.unresolvedDependencies.some((dep) => dep.id === item.card.id),
    )
    const downstreamIds = downstream.map((d) => d.card.id)
    const cascadeNote =
      downstream.length > 0
        ? ` This is also blocking downstream work (${downstream.map((d) => d.card.key).join(', ')}).`
        : ''
    const overdueEntry = overdueCards.find((o) => o.card.id === item.card.id)
    const overdueNote = overdueEntry ? ` Already ${overdueEntry.daysOverdue}d overdue.` : ''

    risks.push({
      id: `risk-blocked-${item.card.id}`,
      severity: 'critical',
      category: 'Blocker',
      title: `${item.card.key} is blocked in ${item.listTitle}`,
      why: `${item.reason}.${overdueNote}${cascadeNote}`,
      cardIds: [item.card.id, ...downstreamIds],
    })
    seenCardRisk.add(item.card.id)
  }

  // Overdue + Stalled cards (not already covered as explicit blocker)
  const overdueSorted = [...overdueCards].sort(
    (a, b) =>
      b.daysOverdue - a.daysOverdue ||
      (PRIORITY_WEIGHT[b.card.priority] || 0) - (PRIORITY_WEIGHT[a.card.priority] || 0),
  )
  for (const item of overdueSorted) {
    if (seenCardRisk.has(item.card.id)) continue
    const stalled = stalledCards.find((s) => s.card.id === item.card.id)
    const reasonParts = [`Missed due date (${item.card.dueDate}) by ${item.daysOverdue} ${item.daysOverdue === 1 ? 'day' : 'days'}`]
    if (stalled) reasonParts.push(`no card activity for ${stalled.stalledDays} days`)
    if (item.card.blockerReason) reasonParts.push(item.card.blockerReason)

    risks.push({
      id: `risk-overdue-${item.card.id}`,
      severity: item.daysOverdue >= 2 || stalled ? 'critical' : 'high',
      category: stalled ? 'Overdue & Stalled' : 'Overdue',
      title: `${item.card.key} slipped past deadline in ${item.listTitle}`,
      why: `${reasonParts.join(' — ')}.`,
      cardIds: [item.card.id],
    })
    seenCardRisk.add(item.card.id)
  }

  // Remaining stalled active/review cards
  for (const item of stalledCards) {
    if (seenCardRisk.has(item.card.id)) continue
    risks.push({
      id: `risk-stalled-${item.card.id}`,
      severity: item.stalledDays >= STALE_CRITICAL_DAYS ? 'high' : 'medium',
      category: 'Stalled',
      title: `${item.card.key} has stalled in ${item.listTitle} for ${item.stalledDays} days`,
      why: `No updates recorded for ${item.stalledDays} days${item.card.dueDate ? ` with target date ${item.card.dueDate}` : ''}. Needs a quick status check or handoff.`,
      cardIds: [item.card.id],
    })
    seenCardRisk.add(item.card.id)
  }

  // Unresolved dependency cards not yet highlighted
  for (const item of dependencyBlockedCards) {
    if (seenCardRisk.has(item.card.id)) continue
    const depNames = item.unresolvedDependencies.map((d) => d.key).join(', ')
    risks.push({
      id: `risk-dep-${item.card.id}`,
      severity: item.stage === 'active' ? 'high' : 'medium',
      category: 'Dependency',
      title: `${item.card.key} is gated on unfinished ${depNames}`,
      why: `${item.card.blockerReason ? `${item.card.blockerReason}. ` : ''}Cannot finish until ${item.unresolvedDependencies
        .map((d) => `${d.key} (${d.listTitle})`)
        .join(' and ')} moves to Done.`,
      cardIds: [item.card.id, ...item.unresolvedDependencies.map((d) => d.id)],
    })
    seenCardRisk.add(item.card.id)
  }

  // Systemic WIP breaches
  for (const breach of wipBreaches) {
    risks.push({
      id: `risk-wip-${breach.listId}`,
      severity: 'high',
      category: 'WIP Overload',
      title: `${breach.listTitle} exceeds WIP limit (${breach.count}/${breach.limit})`,
      why: `Running ${breach.count} concurrent items against a cap of ${breach.limit} fragments focus and lengthens cycle time across active tasks.`,
      cardIds: breach.cardIds.slice(0, 4),
    })
  }

  // Assignee bottleneck
  for (const person of overloadedAssignees) {
    risks.push({
      id: `risk-load-${person.initials}`,
      severity: 'medium',
      category: 'Bottleneck',
      title: `${person.name} carries ${person.entries.length} concurrent active/review tasks`,
      why: `High individual WIP creates a single-person delivery bottleneck across ${person.entries
        .map((e) => e.card.key)
        .join(', ')}.`,
      cardIds: person.cardIds,
    })
  }

  // Manual at-risk or due-soon cards not yet included
  for (const item of [...atRiskCards, ...dueSoonCards]) {
    if (seenCardRisk.has(item.card.id)) continue
    risks.push({
      id: `risk-watch-${item.card.id}`,
      severity: 'medium',
      category: item.dueLabel ? 'Due Soon' : 'At Risk',
      title: `${item.card.key} needs attention (${item.dueLabel || 'At Risk'})`,
      why: item.reason || `Target date is ${item.card.dueDate} while still in ${item.listTitle}.`,
      cardIds: [item.card.id],
    })
    seenCardRisk.add(item.card.id)
  }

  // Unassigned active cards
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

  // 3. WHAT THE TEAM SHOULD DO NEXT
  const nextSteps = []
  let priority = 1

  if (blockedCards.length > 0) {
    const primaryBlocker = blockedCards[0]
    const downstream = dependencyBlockedCards.filter((d) =>
      d.unresolvedDependencies.some((dep) => dep.id === primaryBlocker.card.id),
    )
    nextSteps.push({
      id: 'next-unblock',
      priority: priority++,
      action: `Escalate and clear the blocker on ${primaryBlocker.card.key} first`,
      rationale: `${primaryBlocker.reason}.${downstream.length > 0 ? ` Unblocking this immediately frees ${downstream.map((d) => d.card.key).join(', ')}.` : ''}`,
      ownerHint: primaryBlocker.card.assigneeName || 'Board Owner',
      cardIds: [primaryBlocker.card.id, ...downstream.map((d) => d.card.id)],
    })
  }

  if (overdueSorted.some((o) => !blockedCards.some((b) => b.card.id === o.card.id))) {
    const topOverdue = overdueSorted.find((o) => !blockedCards.some((b) => b.card.id === o.card.id))
    nextSteps.push({
      id: 'next-overdue',
      priority: priority++,
      action: `Pair to close or re-scope ${topOverdue.card.key} today`,
      rationale: `It is ${topOverdue.daysOverdue}d overdue in ${topOverdue.listTitle}${topOverdue.card.blockerReason ? ` (${topOverdue.card.blockerReason})` : ''}.`,
      ownerHint: topOverdue.card.assigneeName || 'Team',
      cardIds: [topOverdue.card.id],
    })
  }

  const reviewCards = Object.values(cardLookup).filter((c) => c.stage === 'review')
  if (reviewCards.length > 0) {
    const stalledReview = stalledCards.find((s) => s.stage === 'review')
    const targetReviews = stalledReview ? [stalledReview.card.id] : reviewCards.slice(0, 2).map((c) => c.id)
    nextSteps.push({
      id: 'next-review',
      priority: priority++,
      action: stalledReview
        ? `Complete review sign-off on ${stalledReview.card.key} to clear review queue`
        : `Merge ready items in In Review to lock in sprint progress`,
      rationale: stalledReview
        ? `Has been sitting in ${stalledReview.listTitle} for ${stalledReview.stalledDays} days — fast win to close out before pulling new work.`
        : `${reviewCards.length} ${reviewCards.length === 1 ? 'card is' : 'cards are'} one review away from Done.`,
      ownerHint: 'Peer Reviewer',
      cardIds: targetReviews,
    })
  }

  if (wipBreaches.length > 0) {
    const breach = wipBreaches[0]
    nextSteps.push({
      id: 'next-wip',
      priority: priority++,
      action: `Pause starting new cards until ${breach.listTitle} drops to ${breach.limit} items`,
      rationale: `Currently at ${breach.count}/${breach.limit}; swarm on finishing active items instead of adding WIP.`,
      ownerHint: 'Whole Team',
      cardIds: breach.cardIds.slice(0, 3),
    })
  }

  if (nextSteps.length === 0) {
    const activeIds = Object.values(cardLookup)
      .filter((c) => c.stage === 'active')
      .slice(0, 2)
      .map((c) => c.id)
    nextSteps.push({
      id: 'next-maintain',
      priority: 1,
      action: 'Keep momentum on active sprint tasks and prep upcoming backlog items',
      rationale: 'No critical blockers or overdue tasks detected — stay within WIP limits through sprint close.',
      ownerHint: 'Team',
      cardIds: activeIds,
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
      label: 'Risk Signal Engine · Grounded',
      model: 'local-risk-engine-v1',
    },
    health: {
      ...health,
      headline,
    },
    done,
    risks,
    nextSteps: nextSteps.slice(0, 4),
    cardLookup,
  }
}

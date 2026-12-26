import { analyzeBoardRisks, buildDeterministicPulse } from './riskEngine.js'

const LLM_TIMEOUT_MS = 9000

export function getConfiguredAiEngine() {
  if (process.env.GEMINI_API_KEY) {
    return {
      mode: 'gemini',
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
      label: 'Gemini AI + Risk Engine',
    }
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      mode: 'openai',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      label: 'OpenAI + Risk Engine',
    }
  }
  return {
    mode: 'deterministic',
    model: 'local-risk-engine-v1',
    label: 'Risk Signal Engine · Grounded',
  }
}

function buildCompactPromptPayload(board, analysis) {
  return {
    boardTitle: board.title,
    sprintGoal: board.sprintGoal || '',
    today: analysis.nowIso.slice(0, 10),
    healthScore: analysis.health.score,
    metrics: analysis.health.metrics,
    wipBreaches: analysis.wipBreaches,
    overloadedAssignees: analysis.overloadedAssignees.map((o) => ({
      name: o.name,
      activeCount: o.entries.length,
      cardIds: o.cardIds,
    })),
    cards: board.lists.flatMap((list) =>
      list.cards.map((card) => ({
        id: card.id,
        key: card.key,
        title: card.title,
        list: list.title,
        stage: list.stage,
        priority: card.priority,
        status: card.status,
        blockerReason: card.blockerReason || '',
        dueDate: card.dueDate || '',
        assignee: card.assigneeName || 'Unassigned',
        signals: (analysis.cardSignals[card.id]?.signals || []).map((s) => `${s.label}: ${s.detail}`),
      })),
    ),
  }
}

const SYSTEM_INSTRUCTION = `You are SprintSignal's Board Pulse stand-up analyst for small software teams.
Turn the provided grounded board snapshot into a crisp, high-signal daily stand-up update.

STRICT GROUNDING RULES:
1. Only cite card IDs that appear verbatim in the input "cards" array. Never invent card IDs, tasks, dates, or teammates.
2. Keep language direct, concrete, and non-fluffy — like a senior engineering lead running a 5-minute stand-up.
3. Return ONLY valid JSON matching this exact shape:
{
  "headline": "1 crisp sentence summarizing sprint status",
  "done": [
    { "summary": "concise win", "detail": "1 short line with concrete impact", "cardIds": ["card-id"] }
  ],
  "risks": [
    { "severity": "critical|high|medium", "category": "Blocker|Overdue|Stalled|Dependency|WIP Overload|Bottleneck", "title": "short risk title", "why": "concrete reason grounded in board data", "cardIds": ["card-id"] }
  ],
  "nextSteps": [
    { "priority": 1, "action": "concrete next step", "rationale": "why it matters right now", "ownerHint": "assignee or role", "cardIds": ["card-id"] }
  ]
}
4. Limit done to 2-4 items, risks to 1-5 items (or [] if zero risks), nextSteps to 2-4 prioritized items.`

async function callGemini(promptText, model) {
  const apiKey = process.env.GEMINI_API_KEY
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    })

    if (!response.ok) {
      throw new Error(`Gemini API HTTP ${response.status}`)
    }

    const data = await response.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!rawText) throw new Error('Gemini returned empty response')
    return JSON.parse(rawText)
  } finally {
    clearTimeout(timer)
  }
}

async function callOpenAICompatible(promptText, model) {
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS)

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          { role: 'user', content: promptText },
        ],
      }),
    })

    if (!response.ok) {
      throw new Error(`OpenAI-compatible API HTTP ${response.status}`)
    }

    const data = await response.json()
    const rawText = data?.choices?.[0]?.message?.content
    if (!rawText) throw new Error('LLM returned empty content')
    return JSON.parse(rawText)
  } finally {
    clearTimeout(timer)
  }
}

function sanitizeCardIds(ids, validCardIds) {
  if (!Array.isArray(ids)) return []
  return [...new Set(ids.filter((id) => typeof id === 'string' && validCardIds.has(id)))]
}

function mergeGroundedLlmPulse(llmJson, fallbackPulse, engineMeta) {
  const validCardIds = new Set(Object.keys(fallbackPulse.cardLookup))

  const done = Array.isArray(llmJson.done) && llmJson.done.length > 0
    ? llmJson.done.slice(0, 4).map((item, idx) => ({
        id: `llm-done-${idx}`,
        summary: String(item.summary || '').trim(),
        detail: String(item.detail || '').trim(),
        cardIds: sanitizeCardIds(item.cardIds, validCardIds),
      })).filter((i) => i.summary)
    : fallbackPulse.done

  const risks = Array.isArray(llmJson.risks)
    ? llmJson.risks.slice(0, 6).map((item, idx) => ({
        id: `llm-risk-${idx}`,
        severity: ['critical', 'high', 'medium'].includes(item.severity) ? item.severity : 'medium',
        category: String(item.category || 'Risk').trim(),
        title: String(item.title || '').trim(),
        why: String(item.why || '').trim(),
        cardIds: sanitizeCardIds(item.cardIds, validCardIds),
      })).filter((i) => i.title && i.why)
    : fallbackPulse.risks

  const nextSteps = Array.isArray(llmJson.nextSteps) && llmJson.nextSteps.length > 0
    ? llmJson.nextSteps.slice(0, 4).map((item, idx) => ({
        id: `llm-next-${idx}`,
        priority: idx + 1,
        action: String(item.action || '').trim(),
        rationale: String(item.rationale || '').trim(),
        ownerHint: String(item.ownerHint || 'Team').trim(),
        cardIds: sanitizeCardIds(item.cardIds, validCardIds),
      })).filter((i) => i.action)
    : fallbackPulse.nextSteps

  return {
    ...fallbackPulse,
    engine: engineMeta,
    health: {
      ...fallbackPulse.health,
      headline: typeof llmJson.headline === 'string' && llmJson.headline.trim()
        ? llmJson.headline.trim()
        : fallbackPulse.health.headline,
    },
    done: done.length > 0 ? done : fallbackPulse.done,
    risks: risks.length > 0 || fallbackPulse.risks.length === 0 ? risks : fallbackPulse.risks,
    nextSteps: nextSteps.length > 0 ? nextSteps : fallbackPulse.nextSteps,
  }
}

export async function generateBoardPulse(board) {
  const analysis = analyzeBoardRisks(board)
  const fallbackPulse = buildDeterministicPulse(board, analysis)
  const configured = getConfiguredAiEngine()

  if (configured.mode === 'deterministic') {
    return fallbackPulse
  }

  const promptPayload = buildCompactPromptPayload(board, analysis)
  const promptText = `Analyze this board state and produce the grounded Board Pulse stand-up JSON:\n${JSON.stringify(
    promptPayload,
  )}`

  try {
    const llmJson =
      configured.mode === 'gemini'
        ? await callGemini(promptText, configured.model)
        : await callOpenAICompatible(promptText, configured.model)

    return mergeGroundedLlmPulse(llmJson, fallbackPulse, configured)
  } catch (err) {
    console.warn(`[BoardPulse] ${configured.mode} failed (${err.message}); using grounded deterministic fallback.`)
    return {
      ...fallbackPulse,
      engine: {
        mode: 'deterministic',
        label: 'Risk Engine · Grounded Fallback',
        model: 'local-risk-engine-v1',
        fallbackReason: 'Live LLM temporarily unavailable; generated via deterministic risk engine.',
      },
    }
  }
}

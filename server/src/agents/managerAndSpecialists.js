import { AGENT_DEFINITIONS } from './agentDefinitions.js'
import { executionPlanSchema, specialistFindingSchema } from './agentSchemas.js'
import { generateStructuredJson } from './geminiRunner.js'
import { createTraceStore } from './traceStore.js'
import { agentToolRegistry, DATASET_LIMITATIONS_DISCLOSURE } from './toolRegistry.js'
import { AppError } from '../utils/AppError.js'

const AGENT_DEF_BY_KEY = new Map(AGENT_DEFINITIONS.map((a) => [a.agentKey, a]))

const SPECIALIST_TOOL_CALLS = {
  sales: [
    { tool: 'getSalesAnalytics', args: {} },
    { tool: 'getProductPerformance', args: { limit: 10, sortBy: 'revenue' } },
  ],
  inventory: [{ tool: 'getInventoryStatus', args: { lowStockOnly: false } }],
  finance: [{ tool: 'getFinancialSummary', args: {} }],
  customer_insights: [{ tool: 'getCustomerInsights', args: { limit: 10 } }],
}

function requireBusinessId(businessId) {
  if (!businessId || typeof businessId !== 'string' || !businessId.trim()) {
    throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
  }
  return businessId.trim()
}

export async function runManagerPlan({
  question,
  businessId,
  geminiClient,
  toolRegistry = agentToolRegistry,
  traceStore,
  queryId,
  runnerOptions = {},
}) {
  const safeBusinessId = requireBusinessId(businessId)
  const overview = await toolRegistry.executeTool('getBusinessOverview', {}, { businessId: safeBusinessId })

  const systemInstruction = [
    'You are the SmartBiz AI Manager Agent.',
    'Decompose the user business question into a single JSON object (NOT an array) with exact keys:',
    '{ "goal": string, "rationale": string, "selectedAgents": ["sales"|"inventory"|"finance"|"customer_insights"], "subTasks": [{ "agentKey": string, "taskTitle": string, "instruction": string }] }.',
    'Never invent business metrics or include businessId.',
  ].join(' ')

  const prompt = JSON.stringify({
    question,
    businessOverview: overview.data,
    disclosures: DATASET_LIMITATIONS_DISCLOSURE,
  })

  const plan = await generateStructuredJson({
    geminiClient,
    systemInstruction,
    prompt,
    schema: executionPlanSchema,
    ...runnerOptions,
  })

  await traceStore.updateQuery(queryId, { status: 'running', executionPlan: plan })
  return plan
}

export async function runSpecialistAgent({
  agentKey,
  subTask,
  businessId,
  geminiClient,
  toolRegistry = agentToolRegistry,
  traceStore,
  queryId,
  runnerOptions = {},
}) {
  const safeBusinessId = requireBusinessId(businessId)
  const startedAt = Date.now()
  const def = AGENT_DEF_BY_KEY.get(agentKey)
  if (!def || !SPECIALIST_TOOL_CALLS[agentKey]) {
    throw new AppError(`Unsupported specialist agent: ${agentKey}`, 400, 'UNKNOWN_SPECIALIST')
  }

  const task = await traceStore.createTask({
    businessId: safeBusinessId,
    queryId,
    agentKey,
    taskTitle: subTask.taskTitle,
    status: 'running',
  })

  try {
    const observations = []
    for (const call of SPECIALIST_TOOL_CALLS[agentKey]) {
      await traceStore.appendLog({
        businessId: safeBusinessId,
        taskId: task._id,
        agentKey,
        logType: 'tool_call',
        message: `Calling ${call.tool}`,
        payload: { tool: call.tool, args: call.args },
      })

      const result = await toolRegistry.executeTool(call.tool, call.args, {
        businessId: safeBusinessId,
      })
      observations.push({ tool: call.tool, data: result.data })

      await traceStore.appendLog({
        businessId: safeBusinessId,
        taskId: task._id,
        agentKey,
        logType: 'tool_result',
        message: `Observed ${call.tool} output`,
        payload: { tool: call.tool, keys: Object.keys(result.data) },
      })
    }

    const systemInstruction = [
      `You are the SmartBiz AI ${def.name} (${def.role}).`,
      `Analyze ONLY the provided tool observations and return a single JSON object with exact keys: { "agentKey": "${agentKey}", "summary": string, "observedMetrics": object, "evidence": string[], "caveats": string[], "disclosures": string[] }.`,
      'Never invent missing metrics. Explicitly disclose 2024 theLook dataset limitations.',
    ].join(' ')

    const finding = await generateStructuredJson({
      geminiClient,
      systemInstruction,
      prompt: JSON.stringify({
        agentKey,
        instruction: subTask.instruction,
        observations,
        disclosures: DATASET_LIMITATIONS_DISCLOSURE,
      }),
      schema: specialistFindingSchema,
      onRetry: async ({ attempt, status, delayMs }) => {
        await traceStore.appendLog({
          businessId: safeBusinessId,
          taskId: task._id,
          agentKey,
          logType: 'planning_summary',
          message: `Retry attempt ${attempt} for ${agentKey} after ${delayMs}ms (status ${status})`,
          payload: { queryId: String(queryId), agentKey, attempt, status, delayMs },
        })
      },
      ...runnerOptions,
    })

    const mergedFinding = {
      ...finding,
      agentKey,
      disclosures: Array.from(new Set([...finding.disclosures, ...DATASET_LIMITATIONS_DISCLOSURE])),
    }

    const durationMs = Date.now() - startedAt
    await traceStore.updateTask(task._id, {
      status: 'completed',
      completedAt: new Date(),
    })
    await traceStore.appendLog({
      businessId: safeBusinessId,
      taskId: task._id,
      agentKey,
      logType: 'reasoning',
      message: mergedFinding.summary,
      payload: { durationMs },
    })

    return { agentKey, taskId: task._id, status: 'completed', durationMs, finding: mergedFinding }
  } catch (err) {
    const durationMs = Date.now() - startedAt
    await traceStore.updateTask(task._id, {
      status: 'failed',
      completedAt: new Date(),
    })
    await traceStore.appendLog({
      businessId: safeBusinessId,
      taskId: task._id,
      agentKey,
      logType: 'error',
      message: err.message,
      payload: { code: err.code || 'SPECIALIST_ERROR', durationMs },
    })
    throw Object.assign(err, { agentKey, taskId: task._id, durationMs })
  }
}

export async function executeManagerAndSpecialists({
  question,
  businessId,
  geminiClient,
  toolRegistry = agentToolRegistry,
  traceStore = createTraceStore(),
  runnerOptions = {},
}) {
  const safeBusinessId = requireBusinessId(businessId)
  if (!question || typeof question !== 'string' || !question.trim()) {
    throw new AppError('A plain-language business question is required.', 400, 'INVALID_QUESTION')
  }

  const queryDoc = await traceStore.createQuery({
    businessId: safeBusinessId,
    promptText: question.trim(),
    status: 'queued',
  })

  const executionPlan = await runManagerPlan({
    question: question.trim(),
    businessId: safeBusinessId,
    geminiClient,
    toolRegistry,
    traceStore,
    queryId: queryDoc._id,
    runnerOptions,
  })

  const settled = await Promise.allSettled(
    executionPlan.subTasks.map((subTask) =>
      runSpecialistAgent({
        agentKey: subTask.agentKey,
        subTask,
        businessId: safeBusinessId,
        geminiClient,
        toolRegistry,
        traceStore,
        queryId: queryDoc._id,
        runnerOptions,
      }),
    ),
  )

  const specialistResults = settled.map((entry, idx) => {
    const agentKey = executionPlan.subTasks[idx].agentKey
    if (entry.status === 'fulfilled') return entry.value
    return {
      agentKey,
      taskId: entry.reason?.taskId || null,
      status: 'failed',
      durationMs: entry.reason?.durationMs ?? 0,
      error: entry.reason?.message || 'Specialist execution failed',
      finding: null,
    }
  })

  const failedAgents = specialistResults.filter((r) => r.status === 'failed').map((r) => r.agentKey)
  const partialFailureWarning =
    failedAgents.length > 0
      ? `Partial data warning: specialist agent(s) failed (${failedAgents.join(', ')}).`
      : null

  const finalStatus = failedAgents.length === specialistResults.length ? 'failed' : 'completed'
  await traceStore.updateQuery(queryDoc._id, { status: finalStatus })

  return {
    queryId: queryDoc._id,
    status: finalStatus,
    executionPlan,
    specialistResults,
    partialFailureWarning,
    trace: traceStore.getSnapshot(),
  }
}

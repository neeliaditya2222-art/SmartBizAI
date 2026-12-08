import { ObjectId } from 'mongodb'
import { AGENT_DEFINITIONS } from './agentDefinitions.js'
import { strategyOutputSchema } from './agentSchemas.js'
import { generateStructuredJson } from './geminiRunner.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from './toolRegistry.js'
import { AppError } from '../utils/AppError.js'

const AGENT_DEF_BY_KEY = new Map(AGENT_DEFINITIONS.map((a) => [a.agentKey, a]))

function requireBusinessId(businessId) {
  if (!businessId || typeof businessId !== 'string' || !businessId.trim()) {
    throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
  }
  return businessId.trim()
}

export async function runStrategyAgent({
  question,
  executionPlan,
  specialistResults,
  partialFailureWarning = null,
  businessId,
  geminiClient,
  repo = null,
  traceStore,
  queryId,
  runnerOptions = {},
}) {
  const safeBusinessId = requireBusinessId(businessId)
  const strategyDef = AGENT_DEF_BY_KEY.get('strategy')
  const task = await traceStore.createTask({
    businessId: safeBusinessId,
    queryId,
    agentKey: 'strategy',
    taskTitle: 'Synthesize specialist findings into strategy recommendations',
    status: 'running',
  })

  await traceStore.appendLog({
    businessId: safeBusinessId,
    taskId: task._id,
    agentKey: 'strategy',
    logType: 'reasoning',
    message: `Strategy Agent started with ${specialistResults.length} specialist result(s).`,
    payload: {
      completedAgents: specialistResults.filter((r) => r.status === 'completed').map((r) => r.agentKey),
      failedAgents: specialistResults.filter((r) => r.status === 'failed').map((r) => r.agentKey),
    },
  })

  try {
    const systemInstruction = [
      `You are the SmartBiz AI ${strategyDef.name} (${strategyDef.role}).`,
      'Synthesize ONLY the verified specialist findings below into a single JSON object with exact keys:',
      '{ "executiveSummary": string, "recommendations": [{ "recommendationCode": string, "title": string, "category": string, "priority": "High"|"Medium"|"Low", "problemIdentified": string, "supportingData": string[], "suggestedAction": string, "expectedImpact": string, "confidenceScore": integer, "uncertaintyNote": string|null, "requiresApproval": boolean, "actionType": string }], "missingDataAndUncertainty": string[], "disclosures": string[] }.',
      'Never invent business metrics, never include businessId, and never execute business-changing actions.',
      'Flag any high-impact or state-changing action with requiresApproval: true.',
      'Explicitly note missing data, failed specialists, and 2024 theLook dataset limitations.',
    ].join(' ')

    const prompt = JSON.stringify({
      question,
      executionPlan,
      specialistResults: specialistResults.map((r) => ({
        agentKey: r.agentKey,
        status: r.status,
        finding: r.finding,
        error: r.error || null,
      })),
      partialFailureWarning,
      disclosures: DATASET_LIMITATIONS_DISCLOSURE,
    })

    const strategyOutput = await generateStructuredJson({
      geminiClient,
      systemInstruction,
      prompt,
      schema: strategyOutputSchema,
      ...runnerOptions,
    })

    const collaboratingAgents = specialistResults
      .filter((r) => r.status === 'completed')
      .map((r) => {
        const def = AGENT_DEF_BY_KEY.get(r.agentKey)
        return { agentKey: r.agentKey, name: def?.name || r.agentKey }
      })
    collaboratingAgents.push({ agentKey: 'strategy', name: strategyDef.name })

    const persistedRecommendations = []
    const duplicateRecommendations = []
    const createdApprovals = []

    for (const rec of strategyOutput.recommendations) {
      if (repo && typeof repo.createRecommendation === 'function') {
        try {
          const saved = await repo.createRecommendation(safeBusinessId, {
            recommendationCode: rec.recommendationCode,
            queryId: queryId ? String(queryId) : null,
            title: rec.title,
            category: rec.category,
            priority: rec.priority,
            status: 'Pending Review',
            problemIdentified: rec.problemIdentified,
            supportingData: rec.supportingData,
            suggestedAction: rec.suggestedAction,
            expectedImpact: rec.expectedImpact,
            confidenceScore: rec.confidenceScore,
            uncertaintyNote: rec.uncertaintyNote,
            collaboratingAgents,
          })
          persistedRecommendations.push(saved)
          await traceStore.appendLog({
            businessId: safeBusinessId,
            taskId: task._id,
            agentKey: 'strategy',
            logType: 'tool_result',
            message: `Persisted recommendation ${rec.recommendationCode}`,
            payload: { recommendationCode: rec.recommendationCode },
          })
        } catch (err) {
          if (err.code === 'DUPLICATE_RECOMMENDATION') {
            duplicateRecommendations.push(rec.recommendationCode)
            await traceStore.appendLog({
              businessId: safeBusinessId,
              taskId: task._id,
              agentKey: 'strategy',
              logType: 'reasoning',
              message: `Skipped duplicate recommendation ${rec.recommendationCode}`,
              payload: { recommendationCode: rec.recommendationCode },
            })
          } else {
            throw err
          }
        }
      }

      if (rec.requiresApproval && repo && typeof repo.createApprovalRequest === 'function') {
        const approval = await repo.createApprovalRequest(safeBusinessId, {
          queryId: queryId || new ObjectId(),
          taskId: task._id,
          requestedByAgentId: task.agentId,
          actionType: rec.actionType || 'strategy_recommendation',
          actionSummary: `${rec.title}: ${rec.suggestedAction}`,
          proposedPayload: rec.proposedPayload || {
            recommendationCode: rec.recommendationCode,
            suggestedAction: rec.suggestedAction,
          },
        })
        createdApprovals.push(approval)
        await traceStore.appendLog({
          businessId: safeBusinessId,
          taskId: task._id,
          agentKey: 'strategy',
          logType: 'tool_result',
          message: `Created human approval request for ${rec.recommendationCode}`,
          payload: { approvalId: String(approval?._id || '') },
        })
      }
    }

    await traceStore.updateTask(task._id, {
      status: 'completed',
      completedAt: new Date(),
    })

    return {
      taskId: task._id,
      status: 'completed',
      strategyOutput: {
        ...strategyOutput,
        disclosures: Array.from(new Set([...strategyOutput.disclosures, ...DATASET_LIMITATIONS_DISCLOSURE])),
      },
      persistedRecommendations,
      duplicateRecommendations,
      createdApprovals,
    }
  } catch (err) {
    await traceStore.updateTask(task._id, {
      status: 'failed',
      completedAt: new Date(),
    })
    await traceStore.appendLog({
      businessId: safeBusinessId,
      taskId: task._id,
      agentKey: 'strategy',
      logType: 'error',
      message: err.message,
      payload: { code: err.code || 'STRATEGY_ERROR' },
    })
    throw err
  }
}

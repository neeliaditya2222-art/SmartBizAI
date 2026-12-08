// Multi-Agent Orchestration Service
// Keeps AI agent coordination separate from core business data access.
// Live LLM / multi-agent execution will be implemented in a later phase.

import { env } from '../config/env.js'
import { getDb } from '../config/mongodb.js'
import { getActiveRepository } from '../repositories/repositoryFactory.js'
import { createGeminiClient } from '../config/geminiClient.js'
import { executeManagerAndSpecialists, runSpecialistAgent } from '../agents/managerAndSpecialists.js'
import { runStrategyAgent } from '../agents/strategyAgent.js'
import { createTraceStore } from '../agents/traceStore.js'
import { agentToolRegistry } from '../agents/toolRegistry.js'
import { AppError } from '../utils/AppError.js'

export const PLANNED_AGENT_ROLES = [
  'Manager Agent',
  'Sales Agent',
  'Inventory Agent',
  'Finance Agent',
  'Customer Insights Agent',
  'Strategy Agent',
]

async function defaultResolveDb() {
  if (env.DATA_SOURCE_MODE === 'mongodb') {
    return getDb()
  }
  return null
}

function safeParseFinalResponse(raw) {
  if (!raw || typeof raw !== 'string') return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function createAgentOrchestrationService(
  getRepo = getActiveRepository,
  getDbOverride = defaultResolveDb,
) {
  const queryTraceCache = new Map()
  const activeRetries = new Set()

  return {
    async getAgentsOverview() {
      const repo = getRepo()
      const [agents, workflowSteps] = await Promise.all([
        repo.getAgents(),
        repo.getAgentWorkflow(),
      ])

      return {
        orchestrationMode: 'multi_agent_gemini',
        plannedAgents: PLANNED_AGENT_ROLES,
        agents,
        workflowSteps,
      }
    },

    async getRecommendations({ businessId, priority } = {}) {
      const repo = getRepo()
      const recommendations = await repo.getRecommendations(businessId)
      if (!priority || priority === 'All') return recommendations
      return recommendations.filter((r) => r.priority.toLowerCase() === priority.toLowerCase())
    },

    async runAgentQuery({
      question,
      businessId,
      geminiClient = createGeminiClient(),
      toolRegistry = agentToolRegistry,
      traceStore = null,
      runnerOptions = {},
    } = {}) {
      const repo = getRepo()
      const db = typeof getDbOverride === 'function' ? await getDbOverride() : null
      const activeTraceStore = traceStore || createTraceStore(db)
      const specialistStage = await executeManagerAndSpecialists({
        question,
        businessId,
        geminiClient,
        toolRegistry,
        traceStore: activeTraceStore,
        runnerOptions,
      })

      let strategyStage = null
      let strategyError = null
      try {
        strategyStage = await runStrategyAgent({
          question,
          executionPlan: specialistStage.executionPlan,
          specialistResults: specialistStage.specialistResults,
          partialFailureWarning: specialistStage.partialFailureWarning,
          businessId,
          geminiClient,
          repo,
          traceStore: activeTraceStore,
          queryId: specialistStage.queryId,
          runnerOptions,
        })
      } catch (err) {
        if (
          err?.statusCode === 503 ||
          err?.code === 'GEMINI_UNAVAILABLE' ||
          err?.code === 'GEMINI_RATE_LIMITED'
        ) {
          strategyError = err?.message || 'Strategy synthesis is temporarily unavailable.'
        } else {
          throw err
        }
      }

      const failedStage = strategyError ? 'strategy' : null
      const finalStatus = strategyError ? 'failed' : specialistStage.status
      const finalPayload = {
        executionPlan: specialistStage.executionPlan,
        specialistResults: specialistStage.specialistResults,
        partialFailureWarning: specialistStage.partialFailureWarning,
        strategy: strategyStage?.strategyOutput || null,
        failedStage,
        strategyError,
      }
      await activeTraceStore.updateQuery(specialistStage.queryId, {
        status: finalStatus,
        finalResponse: JSON.stringify(finalPayload),
        completedAt: new Date(),
      })

      const trace = activeTraceStore.getSnapshot()
      const result = {
        queryId: String(specialistStage.queryId),
        businessId,
        status: finalStatus,
        failedStage,
        strategyError,
        executionPlan: specialistStage.executionPlan,
        specialistResults: specialistStage.specialistResults,
        partialFailureWarning: specialistStage.partialFailureWarning,
        strategy: strategyStage?.strategyOutput || null,
        recommendations: strategyStage?.persistedRecommendations || [],
        duplicateRecommendations: strategyStage?.duplicateRecommendations || [],
        approvalRequests: strategyStage?.createdApprovals || [],
        trace,
      }

      queryTraceCache.set(`${businessId}:${result.queryId}`, result)
      return result
    },

    async getQueryTrace({ queryId, businessId } = {}) {
      if (!businessId) {
        throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
      }
      const cached = queryTraceCache.get(`${businessId}:${queryId}`)
      if (cached) return cached

      const db = typeof getDbOverride === 'function' ? await getDbOverride() : null
      if (db) {
        const persisted = await createTraceStore(db).getQueryTraceById({ queryId, businessId })
        if (persisted) {
          const parsed = safeParseFinalResponse(persisted.query.finalResponse)
          return {
            queryId: String(persisted.query._id),
            businessId,
            status: persisted.query.status,
            executionPlan: parsed.executionPlan || persisted.query.executionPlan || null,
            specialistResults: parsed.specialistResults || [],
            partialFailureWarning: parsed.partialFailureWarning || null,
            strategy: parsed.strategy || null,
            trace: {
              queries: [persisted.query],
              tasks: persisted.tasks,
              logs: persisted.logs,
            },
          }
        }
      }

      throw new AppError('Agent query trace not found.', 404, 'QUERY_TRACE_NOT_FOUND')
    },

    async listQueries({ businessId, limit = 20 } = {}) {
      if (!businessId) {
        throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
      }
      const db = typeof getDbOverride === 'function' ? await getDbOverride() : null
      if (db) {
        const rows = await createTraceStore(db).listQueriesByBusiness({ businessId, limit })
        return rows.map((row) => {
          const parsed = safeParseFinalResponse(row.query.finalResponse)
          return {
            queryId: String(row.query._id),
            businessId,
            question: row.query.promptText,
            status: row.query.status,
            createdAt: row.query.createdAt,
            completedAt: row.query.completedAt || null,
            executionPlan: parsed.executionPlan || null,
            specialistResults: parsed.specialistResults || [],
            partialFailureWarning: parsed.partialFailureWarning || null,
            strategy: parsed.strategy || null,
            recommendations: row.recommendations || [],
            approvalRequests: row.approvalRequests || [],
            trace: {
              queries: [row.query],
              tasks: row.tasks,
              logs: row.logs,
            },
          }
        })
      }

      return Array.from(queryTraceCache.values())
        .filter((item) => item.businessId === businessId)
        .reverse()
        .slice(0, limit)
    },

    async retryFailedSpecialists({
      queryId,
      businessId,
      geminiClient = createGeminiClient(),
      toolRegistry = agentToolRegistry,
      runnerOptions = {},
    } = {}) {
      if (!businessId) {
        throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
      }
      const lockKey = `${businessId}:${queryId}`
      if (activeRetries.has(lockKey)) {
        throw new AppError(
          'A retry is already in progress for this query.',
          409,
          'RETRY_ALREADY_IN_PROGRESS',
        )
      }

      activeRetries.add(lockKey)
      try {
        const existing = await this.getQueryTrace({ queryId, businessId })
        const specialistResults = existing.specialistResults || []
        const failedEntries = specialistResults.filter((r) => r.status === 'failed')

        if (failedEntries.length === 0) {
          return {
            ...existing,
            retriedAgents: [],
            message: 'No failed specialists to retry.',
          }
        }

        const repo = getRepo()
        const db = typeof getDbOverride === 'function' ? await getDbOverride() : null
        const activeTraceStore = createTraceStore(db)
        const subTasks = existing.executionPlan?.subTasks || []

        const settled = await Promise.allSettled(
          failedEntries.map((failed) => {
            const subTask = subTasks.find((t) => t.agentKey === failed.agentKey) || {
              agentKey: failed.agentKey,
              taskTitle: `Retry ${failed.agentKey}`,
              instruction: `Analyze ${failed.agentKey} data for the original question.`,
            }
            return runSpecialistAgent({
              agentKey: failed.agentKey,
              subTask,
              businessId,
              geminiClient,
              toolRegistry,
              traceStore: activeTraceStore,
              queryId,
              runnerOptions,
            })
          }),
        )

        const retriedByKey = new Map()
        settled.forEach((entry, idx) => {
          const agentKey = failedEntries[idx].agentKey
          if (entry.status === 'fulfilled') {
            retriedByKey.set(agentKey, entry.value)
          } else {
            retriedByKey.set(agentKey, {
              agentKey,
              taskId: entry.reason?.taskId || failedEntries[idx].taskId || null,
              status: 'failed',
              durationMs: entry.reason?.durationMs ?? 0,
              error: entry.reason?.message || 'Specialist retry failed',
              finding: null,
            })
          }
        })

        const mergedSpecialists = specialistResults.map((r) =>
          retriedByKey.has(r.agentKey) ? retriedByKey.get(r.agentKey) : r,
        )
        const stillFailed = mergedSpecialists.filter((r) => r.status === 'failed').map((r) => r.agentKey)
        const partialFailureWarning =
          stillFailed.length > 0
            ? `Partial data warning: specialist agent(s) failed (${stillFailed.join(', ')}).`
            : null
        const finalStatus = stillFailed.length === mergedSpecialists.length ? 'failed' : 'completed'

        const strategyStage = await runStrategyAgent({
          question: existing.question || existing.executionPlan?.goal || 'Business analysis',
          executionPlan: existing.executionPlan,
          specialistResults: mergedSpecialists,
          partialFailureWarning,
          businessId,
          geminiClient,
          repo,
          traceStore: activeTraceStore,
          queryId,
          runnerOptions,
        })

        const finalPayload = {
          executionPlan: existing.executionPlan,
          specialistResults: mergedSpecialists,
          partialFailureWarning,
          strategy: strategyStage.strategyOutput,
        }
        await activeTraceStore.updateQuery(queryId, {
          status: finalStatus,
          finalResponse: JSON.stringify(finalPayload),
          completedAt: new Date(),
        })

        const updated = {
          ...existing,
          status: finalStatus,
          specialistResults: mergedSpecialists,
          partialFailureWarning,
          strategy: strategyStage.strategyOutput,
          recommendations: strategyStage.persistedRecommendations,
          approvalRequests: strategyStage.createdApprovals,
          retriedAgents: failedEntries.map((f) => f.agentKey),
          trace: activeTraceStore.getSnapshot(),
        }

        queryTraceCache.set(lockKey, updated)
        return updated
      } finally {
        activeRetries.delete(lockKey)
      }
    },

    async retryStrategy({
      queryId,
      businessId,
      geminiClient = createGeminiClient(),
      runnerOptions = {},
    } = {}) {
      if (!businessId) {
        throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
      }
      const lockKey = `${businessId}:${queryId}`
      if (activeRetries.has(lockKey)) {
        throw new AppError(
          'A retry is already in progress for this query.',
          409,
          'RETRY_ALREADY_IN_PROGRESS',
        )
      }

      activeRetries.add(lockKey)
      try {
        const existing = await this.getQueryTrace({ queryId, businessId })
        const repo = getRepo()
        const db = typeof getDbOverride === 'function' ? await getDbOverride() : null
        const activeTraceStore = createTraceStore(db)

        const strategyStage = await runStrategyAgent({
          question: existing.question || existing.executionPlan?.goal || 'Business analysis',
          executionPlan: existing.executionPlan,
          specialistResults: existing.specialistResults || [],
          partialFailureWarning: existing.partialFailureWarning || null,
          businessId,
          geminiClient,
          repo,
          traceStore: activeTraceStore,
          queryId,
          runnerOptions,
        })

        const stillFailed = (existing.specialistResults || []).filter((r) => r.status === 'failed')
        const finalStatus =
          stillFailed.length === (existing.specialistResults || []).length ? 'failed' : 'completed'

        const finalPayload = {
          executionPlan: existing.executionPlan,
          specialistResults: existing.specialistResults || [],
          partialFailureWarning: existing.partialFailureWarning || null,
          strategy: strategyStage.strategyOutput,
          failedStage: null,
          strategyError: null,
        }
        await activeTraceStore.updateQuery(queryId, {
          status: finalStatus,
          finalResponse: JSON.stringify(finalPayload),
          completedAt: new Date(),
        })

        const updated = {
          ...existing,
          status: finalStatus,
          failedStage: null,
          strategyError: null,
          strategy: strategyStage.strategyOutput,
          recommendations: strategyStage.persistedRecommendations,
          approvalRequests: strategyStage.createdApprovals,
          trace: activeTraceStore.getSnapshot(),
        }

        queryTraceCache.set(lockKey, updated)
        return updated
      } finally {
        activeRetries.delete(lockKey)
      }
    },

    async reviewApproval({ businessId, approvalId, decision, reviewedByUserId, reviewerRole } = {}) {
      const repo = getRepo()
      if (typeof repo.reviewApprovalRequest !== 'function') {
        throw new AppError('Approval review is not supported in current repository mode.', 501, 'NOT_IMPLEMENTED')
      }
      return repo.reviewApprovalRequest(businessId, {
        approvalId,
        decision,
        reviewedByUserId,
        reviewerRole,
      })
    },

    async listApprovals({ businessId, status } = {}) {
      if (!businessId) {
        throw new AppError('Authenticated businessId is required.', 401, 'UNAUTHORIZED')
      }
      const repo = getRepo()
      if (typeof repo.listApprovalRequests !== 'function') {
        return []
      }
      return repo.listApprovalRequests(businessId, { status })
    },
  }
}

export const agentOrchestrationService = createAgentOrchestrationService()

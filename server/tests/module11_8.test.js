import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'

function createMockTraceDb() {
  const collections = {
    agent_queries: [],
    agent_tasks: [],
    agent_execution_logs: [],
  }

  function matchFilter(doc, filter = {}) {
    return Object.entries(filter).every(([k, v]) => {
      if (v && typeof v === 'object' && '$in' in v) {
        return v.$in.some((item) => String(item) === String(doc[k]))
      }
      return String(doc[k]) === String(v)
    })
  }

  return {
    collections,
    collection(name) {
      return {
        async insertOne(doc) {
          collections[name].push(doc)
          return { insertedId: doc._id }
        },
        async updateOne(filter, update) {
          const target = collections[name].find((d) => matchFilter(d, filter))
          if (target && update.$set) Object.assign(target, update.$set)
        },
        async findOne(filter) {
          return collections[name].find((d) => matchFilter(d, filter)) || null
        },
        find(filter) {
          const matched = collections[name].filter((d) => matchFilter(d, filter))
          return {
            sort() {
              return this
            },
            async toArray() {
              return [...matched]
            },
          }
        },
      }
    },
  }
}

describe('Module 11.8: Persistent Trace Retrieval Across Backend Restart', () => {
  it('persists query, tasks, and logs to MongoDB and retrieves them from a fresh service instance', async () => {
    const mockDb = createMockTraceDb()
    const mockRepo = {
      async getRecommendations() {
        return []
      },
      async createRecommendation(businessId, input) {
        return { _id: new ObjectId(), businessId, ...input }
      },
    }
    const mockToolRegistry = {
      async executeTool(toolName, _args, ctx) {
        return {
          tool: toolName,
          readOnly: true,
          businessId: ctx.businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: { revenue: 14993.29 },
        }
      },
    }
    const mockGemini = {
      models: {
        async generateContent({ config }) {
          if (config.systemInstruction.includes('Manager Agent')) {
            return {
              text: JSON.stringify({
                goal: 'Check finance',
                rationale: 'Finance needed',
                selectedAgents: ['finance'],
                subTasks: [{ agentKey: 'finance', taskTitle: 'Finance', instruction: 'Check P&L' }],
              }),
            }
          }
          if (config.systemInstruction.includes('Finance Agent')) {
            return {
              text: JSON.stringify({
                agentKey: 'finance',
                summary: 'Revenue $14,993.29',
                observedMetrics: { revenue: 14993.29 },
                evidence: ['getFinancialSummary'],
                caveats: [],
                disclosures: [],
              }),
            }
          }
          return {
            text: JSON.stringify({
              executiveSummary: 'Maintain margin focus.',
              recommendations: [
                {
                  recommendationCode: 'REC-118',
                  title: 'Review OpEx',
                  category: 'Finance',
                  priority: 'Medium',
                  problemIdentified: 'Synthetic OpEx exceeds gross profit',
                  supportingData: ['$14,993.29 revenue'],
                  suggestedAction: 'Audit marketing spend',
                  expectedImpact: 'Improve net margin',
                  confidenceScore: 80,
                  uncertaintyNote: null,
                  requiresApproval: false,
                },
              ],
              missingDataAndUncertainty: [],
              disclosures: [],
            }),
          }
        },
      },
    }

    const bizId = new ObjectId().toString()
    const serviceBeforeRestart = createAgentOrchestrationService(() => mockRepo, () => mockDb)
    const runResult = await serviceBeforeRestart.runAgentQuery({
      question: 'How is profitability?',
      businessId: bizId,
      geminiClient: mockGemini,
      toolRegistry: mockToolRegistry,
    })

    assert.equal(mockDb.collections.agent_queries.length, 1)
    assert.equal(mockDb.collections.agent_tasks.length, 2)
    assert.ok(mockDb.collections.agent_execution_logs.length >= 4)

    // Simulate backend restart: brand new service instance with empty in-memory queryTraceCache
    const serviceAfterRestart = createAgentOrchestrationService(() => mockRepo, () => mockDb)
    const restored = await serviceAfterRestart.getQueryTrace({
      queryId: runResult.queryId,
      businessId: bizId,
    })

    assert.equal(restored.queryId, runResult.queryId)
    assert.equal(restored.trace.queries.length, 1)
    assert.equal(restored.trace.tasks.length, 2)
    assert.ok(restored.trace.logs.length >= 4)

    // Cross-tenant trace access rejected even after restart
    await assert.rejects(
      () =>
        serviceAfterRestart.getQueryTrace({
          queryId: runResult.queryId,
          businessId: new ObjectId().toString(),
        }),
      (err) => err.code === 'QUERY_TRACE_NOT_FOUND',
    )
  })
})

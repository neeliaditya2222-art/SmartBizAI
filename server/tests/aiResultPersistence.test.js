import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ObjectId } from 'mongodb'
import { createAgentOrchestrationService } from '../src/services/agentOrchestrationService.js'
import { DATASET_LIMITATIONS_DISCLOSURE } from '../src/agents/toolRegistry.js'

function createMockPersistentDb() {
  const collections = {
    agent_queries: [],
    agent_tasks: [],
    agent_execution_logs: [],
    recommendations: [],
    agent_approval_requests: [],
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
            limit(n) {
              return {
                async toArray() {
                  return matched.slice(0, n)
                },
              }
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

describe('AI Result Persistence: MongoDB & Demo History Restoration', () => {
  it('persists complete finalResponse in agent_queries and restores it across service restarts with tenant isolation', async () => {
    const mockDb = createMockPersistentDb()
    const mockRepo = {
      async getRecommendations() {
        return []
      },
      async createRecommendation(businessId, input) {
        const doc = { _id: new ObjectId(), businessId: new ObjectId(businessId), ...input, createdAt: new Date() }
        mockDb.collections.recommendations.push(doc)
        return doc
      },
    }
    const mockToolRegistry = {
      async executeTool(toolName, _args, ctx) {
        return {
          tool: toolName,
          readOnly: true,
          businessId: ctx.businessId,
          disclosures: DATASET_LIMITATIONS_DISCLOSURE,
          data: { totalRevenue: 14993.29 },
        }
      },
    }
    const mockGemini = {
      models: {
        async generateContent({ config }) {
          if (config.systemInstruction.includes('Manager Agent')) {
            return {
              text: JSON.stringify({
                goal: 'Increase revenue',
                rationale: 'Check sales',
                selectedAgents: ['sales'],
                subTasks: [{ agentKey: 'sales', taskTitle: 'Sales', instruction: 'Analyze sales' }],
              }),
            }
          }
          if (config.systemInstruction.includes('Sales Agent')) {
            return {
              text: JSON.stringify({
                agentKey: 'sales',
                summary: 'Revenue is $14,993.29',
                observedMetrics: { revenue: 14993.29 },
                evidence: ['getSalesAnalytics'],
                caveats: [],
                disclosures: [],
              }),
            }
          }
          return {
            text: JSON.stringify({
              executiveSummary: 'Focus on top SKUs.',
              recommendations: [
                {
                  recommendationCode: 'REC-PERSIST-1',
                  title: 'Grow top SKUs',
                  category: 'Sales',
                  priority: 'High',
                  problemIdentified: 'Concentration in top SKUs',
                  supportingData: ['$14,993.29 revenue'],
                  suggestedAction: 'Bundle top SKUs',
                  expectedImpact: 'Higher AOV',
                  confidenceScore: 85,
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

    const bizA = new ObjectId().toString()
    const bizB = new ObjectId().toString()
    const service1 = createAgentOrchestrationService(() => mockRepo, async () => mockDb)

    const created = await service1.runAgentQuery({
      question: 'How do we grow revenue?',
      businessId: bizA,
      geminiClient: mockGemini,
      toolRegistry: mockToolRegistry,
    })

    // Simulate page navigation / backend restart with a fresh service instance
    const service2 = createAgentOrchestrationService(() => mockRepo, async () => mockDb)
    const historyA = await service2.listQueries({ businessId: bizA })
    assert.equal(historyA.length, 1)
    assert.equal(historyA[0].queryId, created.queryId)
    assert.equal(historyA[0].question, 'How do we grow revenue?')
    assert.equal(historyA[0].executionPlan.goal, 'Increase revenue')
    assert.equal(historyA[0].specialistResults.length, 1)
    assert.equal(historyA[0].strategy.executiveSummary, 'Focus on top SKUs.')
    assert.equal(historyA[0].recommendations.length, 1)

    // Tenant isolation: bizB sees 0 queries
    const historyB = await service2.listQueries({ businessId: bizB })
    assert.equal(historyB.length, 0)
  })

  it('preserves temporary_demo in-memory history when db is null', async () => {
    const demoService = createAgentOrchestrationService(
      () => ({ async getRecommendations() { return [] } }),
      async () => null,
    )
    const list = await demoService.listQueries({ businessId: 'demo-business' })
    assert.deepEqual(list, [])
  })
})

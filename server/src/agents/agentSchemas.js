import { z } from 'zod'

export const SPECIALIST_AGENT_KEYS = ['sales', 'inventory', 'finance', 'customer_insights']

export const specialistKeySchema = z.enum(SPECIALIST_AGENT_KEYS)

export const executionPlanSchema = z.object({
  goal: z.string().trim().min(1),
  rationale: z.string().trim().min(1),
  selectedAgents: z.array(specialistKeySchema).min(1).max(4),
  subTasks: z
    .array(
      z.object({
        agentKey: specialistKeySchema,
        taskTitle: z.string().trim().min(1),
        instruction: z.string().trim().min(1),
      }),
    )
    .min(1)
    .max(4),
})

export const specialistFindingSchema = z.object({
  agentKey: specialistKeySchema,
  summary: z.string().trim().min(1),
  observedMetrics: z.record(z.string(), z.unknown()),
  evidence: z.array(z.string().trim().min(1)).min(1),
  caveats: z.array(z.string().trim().min(1)).default([]),
  disclosures: z.array(z.string().trim().min(1)).default([]),
})

export const strategyRecommendationSchema = z.object({
  recommendationCode: z.string().trim().min(1).max(32),
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(80),
  priority: z.enum(['High', 'Medium', 'Low']),
  problemIdentified: z.string().trim().min(1),
  supportingData: z.array(z.string().trim().min(1)).min(1),
  suggestedAction: z.string().trim().min(1),
  expectedImpact: z.string().trim().min(1),
  confidenceScore: z.number().int().min(0).max(100),
  uncertaintyNote: z.string().trim().nullable().default(null),
  requiresApproval: z.boolean().default(false),
  actionType: z.string().trim().min(1).max(64).optional(),
  proposedPayload: z.record(z.string(), z.unknown()).optional(),
})

export const strategyOutputSchema = z.object({
  executiveSummary: z.string().trim().min(1),
  recommendations: z.array(strategyRecommendationSchema).min(1).max(5),
  missingDataAndUncertainty: z.array(z.string().trim().min(1)).default([]),
  disclosures: z.array(z.string().trim().min(1)).default([]),
})

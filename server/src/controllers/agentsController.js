import { env } from '../config/env.js'
import { agentOrchestrationService } from '../services/agentOrchestrationService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export const DEMO_BUSINESS_ID = 'demo-business'

function resolveBusinessId(req) {
  if (env.DATA_SOURCE_MODE === 'temporary_demo') {
    return req.auth?.businessId || DEMO_BUSINESS_ID
  }
  return req.auth?.businessId
}

export async function getAgentsOverview(_req, res, next) {
  try {
    const data = await agentOrchestrationService.getAgentsOverview()
    return sendSuccess(res, data, {
      count: data.agents.length,
      orchestrationMode: data.orchestrationMode,
    })
  } catch (err) {
    return next(err)
  }
}

export async function postAgentQuery(req, res, next) {
  try {
    const data = await agentOrchestrationService.runAgentQuery({
      question: req.body.question,
      businessId: resolveBusinessId(req),
    })
    return sendSuccess(res, data, { queryId: data.queryId }, 201)
  } catch (err) {
    return next(err)
  }
}

export async function getAgentQueryTrace(req, res, next) {
  try {
    const data = await agentOrchestrationService.getQueryTrace({
      queryId: req.params.queryId,
      businessId: resolveBusinessId(req),
    })
    return sendSuccess(res, data)
  } catch (err) {
    return next(err)
  }
}

export async function postApprovalDecision(req, res, next) {
  try {
    const data = await agentOrchestrationService.reviewApproval({
      businessId: resolveBusinessId(req),
      approvalId: req.params.approvalId,
      decision: req.body.decision,
      reviewedByUserId: req.auth?.userId,
      reviewerRole: req.auth?.role,
    })
    return sendSuccess(res, data)
  } catch (err) {
    return next(err)
  }
}

export async function getAgentApprovals(req, res, next) {
  try {
    const data = await agentOrchestrationService.listApprovals({
      businessId: resolveBusinessId(req),
      status: req.query?.status,
    })
    return sendSuccess(res, data, { count: data.length })
  } catch (err) {
    return next(err)
  }
}

export async function getAgentQueries(req, res, next) {
  try {
    const data = await agentOrchestrationService.listQueries({
      businessId: resolveBusinessId(req),
    })
    return sendSuccess(res, data, { count: data.length })
  } catch (err) {
    return next(err)
  }
}

export async function postRetryFailedSpecialists(req, res, next) {
  try {
    const data = await agentOrchestrationService.retryFailedSpecialists({
      queryId: req.params.queryId,
      businessId: resolveBusinessId(req),
    })
    return sendSuccess(res, data, { queryId: data.queryId })
  } catch (err) {
    return next(err)
  }
}

export async function postRetryStrategy(req, res, next) {
  try {
    const data = await agentOrchestrationService.retryStrategy({
      queryId: req.params.queryId,
      businessId: resolveBusinessId(req),
    })
    return sendSuccess(res, data, { queryId: data.queryId })
  } catch (err) {
    return next(err)
  }
}

import { agentOrchestrationService } from '../services/agentOrchestrationService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getRecommendations(req, res, next) {
  try {
    const recommendations = await agentOrchestrationService.getRecommendations({
      ...req.validatedQuery,
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, recommendations, {
      count: recommendations.length,
      orchestrationMode: 'demonstration_only',
    })
  } catch (err) {
    return next(err)
  }
}

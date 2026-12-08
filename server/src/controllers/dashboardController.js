import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getDashboardOverview(req, res, next) {
  try {
    const overview = await businessService.getDashboardOverview({
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, overview)
  } catch (err) {
    return next(err)
  }
}

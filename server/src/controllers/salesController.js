import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getSalesOverview(req, res, next) {
  try {
    const sales = await businessService.getSalesOverview({
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, sales)
  } catch (err) {
    return next(err)
  }
}

import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getFinanceOverview(req, res, next) {
  try {
    const finance = await businessService.getFinanceOverview({
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, finance)
  } catch (err) {
    return next(err)
  }
}

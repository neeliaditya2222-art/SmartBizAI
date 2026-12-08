import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getReports(req, res, next) {
  try {
    const reports = await businessService.getReports({
      ...req.validatedQuery,
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, reports, { count: reports.length })
  } catch (err) {
    return next(err)
  }
}

import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getCustomersOverview(req, res, next) {
  try {
    const data = await businessService.getCustomers({
      ...req.validatedQuery,
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, data, { count: data.customers.length })
  } catch (err) {
    return next(err)
  }
}

export async function getCustomerById(req, res, next) {
  try {
    const customer = await businessService.getCustomerById(req.validatedParams.id, {
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, customer)
  } catch (err) {
    return next(err)
  }
}

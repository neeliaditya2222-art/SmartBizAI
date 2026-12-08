import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function listOrders(req, res, next) {
  try {
    const orders = await businessService.getOrders({
      ...req.validatedQuery,
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, orders, { count: orders.length })
  } catch (err) {
    return next(err)
  }
}

export async function getOrderById(req, res, next) {
  try {
    const order = await businessService.getOrderById(req.validatedParams.id, {
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, order)
  } catch (err) {
    return next(err)
  }
}

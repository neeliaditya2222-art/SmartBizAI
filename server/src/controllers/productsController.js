import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function listProducts(req, res, next) {
  try {
    const products = await businessService.getProducts({
      ...req.validatedQuery,
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, products, { count: products.length })
  } catch (err) {
    return next(err)
  }
}

export async function getProductById(req, res, next) {
  try {
    const product = await businessService.getProductById(req.validatedParams.id, {
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, product)
  } catch (err) {
    return next(err)
  }
}

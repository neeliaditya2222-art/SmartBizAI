import { businessService } from '../services/businessService.js'
import { sendSuccess } from '../utils/apiResponse.js'

export async function getInventory(req, res, next) {
  try {
    const inventory = await businessService.getInventory({
      ...req.validatedQuery,
      businessId: req.auth?.businessId,
    })
    return sendSuccess(res, inventory, { count: inventory.items.length })
  } catch (err) {
    return next(err)
  }
}

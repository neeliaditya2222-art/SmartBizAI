export function validateRequest({ query, params, body } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        req.validatedParams = params.parse(req.params)
      }
      if (query) {
        req.validatedQuery = query.parse(req.query)
      }
      if (body) {
        req.validatedBody = body.parse(req.body)
      }
      next()
    } catch (err) {
      next(err)
    }
  }
}

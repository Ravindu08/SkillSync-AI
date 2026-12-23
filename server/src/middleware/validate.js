import { ApiError } from './errorHandler.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return next(
      new ApiError(400, 'Validation error', result.error.flatten().fieldErrors)
    );
  }
  req[source] = result.data;
  next();
};

export function getUserBearerAuthorization(request: Request) {
  const authorization = request.headers.get("authorization")?.trim();
  return authorization && /^Bearer\s+\S+$/i.test(authorization) ? authorization : null;
}
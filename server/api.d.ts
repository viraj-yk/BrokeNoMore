export interface ApiEnv {
  DB?: unknown;
  __db?: unknown;
}

export function handleApiRequest(request: Request, env?: ApiEnv): Promise<Response>;

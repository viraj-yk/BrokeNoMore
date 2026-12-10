export interface CoachEnv {
  UNOROUTER_API_KEY?: string;
  UNOROUTER_MODEL?: string;
  UNOROUTER_BASE_URL?: string;
}

export function handleCoachRequest(request: Request, env?: CoachEnv): Promise<Response>;
export function handleCoachStatus(request: Request, env?: CoachEnv): Response;

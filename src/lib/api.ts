/** Client for the BrokeNoMore account API. Cookies do the authentication. */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 0, code = "error") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      headers: init.body ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" },
      ...init,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection.", 0, "network");
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    /* empty body */
  }

  if (!response.ok) {
    const message =
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "Something went wrong. Please try again.";
    throw new ApiError(message, response.status, typeof data.code === "string" ? data.code : `http_${response.status}`);
  }
  return data as T;
}

export const authApi = {
  async me(): Promise<AuthUser | null> {
    try {
      const data = await request<{ user: AuthUser }>("/api/auth/me");
      return data.user ?? null;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  login(email: string, password: string) {
    return request<{ user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },
  register(name: string, email: string, password: string) {
    return request<{ user: AuthUser; recoveryCode: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
  },
  recover(email: string, recoveryCode: string, password: string) {
    return request<{ ok: boolean }>("/api/auth/recover", {
      method: "POST",
      body: JSON.stringify({ email, recoveryCode, password }),
    });
  },
  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
  },
  updateProfile(name: string, email: string) {
    return request<{ user: AuthUser }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify({ name, email }),
    });
  },
};

export const stateApi = {
  async load<T>(): Promise<T | null> {
    const data = await request<{ state: T | null }>("/api/state");
    return data.state ?? null;
  },
  save(state: unknown) {
    return request<{ savedAt: string }>("/api/state", {
      method: "PUT",
      body: JSON.stringify({ state }),
    });
  },
};

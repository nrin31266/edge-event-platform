export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
}

export interface AuthSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    user: AuthUser;
    session: AuthSession;
  };
};

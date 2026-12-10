// O cadastro local exige senha com pelo menos 12 caracteres no servidor.
// A tela aceitava 6, então senha curta voltava como erro 400 cru.
export const LOCAL_SIGNUP_MIN_PASSWORD = 12;

export function needsLocalSignupPassword(password: string, socialLoginEnabled: boolean): boolean {
  return !socialLoginEnabled && password.length < LOCAL_SIGNUP_MIN_PASSWORD;
}

export interface AuthErrorMessages {
  signupInvalid: string;
  signupExists: string;
  loginInvalid: string;
  tooMany: string;
  generic: string;
}

// Nunca mostra a mensagem crua do servidor ou da biblioteca HTTP.
export function authErrorMessage(error: unknown, isLogin: boolean, messages: AuthErrorMessages): string {
  const status = (error as { response?: { status?: unknown }; status?: unknown } | null)?.response?.status
    ?? (error as { status?: unknown } | null)?.status;
  if (status === 429) return messages.tooMany;
  if (!isLogin && status === 409) return messages.signupExists;
  if (!isLogin && status === 400) return messages.signupInvalid;
  if (isLogin && (status === 400 || status === 401)) return messages.loginInvalid;
  return messages.generic;
}

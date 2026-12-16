type Token = { accessToken: string; expiresAtUtc: string };

export function validToken(stored: Token) {
  return !!stored?.accessToken && Date.parse(stored.expiresAtUtc) > Date.now();
}

export function customerSession<T extends { roles: string[] }>(stored: Token, user: T) {
  return validToken(stored) && user.roles.includes('Customer') ? { ...stored, user } : null;
}

export async function restoreCustomer<T extends { roles: string[] }>(
  saved: string, loadUser: (token: string) => Promise<T>,
) {
  const stored = JSON.parse(saved) as Token;
  if (!validToken(stored)) return null;
  return customerSession(stored, await loadUser(stored.accessToken));
}

export async function logout(clear: (value: null) => void, save: (value: null) => Promise<void>) {
  clear(null);
  await save(null);
}

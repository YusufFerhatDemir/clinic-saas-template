import { supabase } from "@/lib/supabase";

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

async function callEdgeFunction<T>(
  functionName: string,
  body: Record<string, unknown>,
  accessToken?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
  };
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${FUNCTIONS_URL}/${functionName}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `Edge Function error: ${res.status}`);
  }

  return res.json();
}

export interface PasskeyCredential {
  id: string;
  credential_id: string;
  device_name: string;
  device_type: string;
  last_used_at: string | null;
  created_at: string;
  backup_eligible: boolean;
  backup_state: boolean;
}

export interface PasskeyAuthResult {
  verified: boolean;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: {
    id: string;
    email: string;
    role: string;
    first_name: string;
    last_name: string;
  };
}

export interface PasskeyRegistrationResult {
  verified: boolean;
  credential?: {
    id: string;
    device_name: string;
    created_at: string;
  };
}

export const passkeyService = {
  // === Registration ===
  async getRegistrationOptions(deviceName?: string) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Not authenticated");
    return callEdgeFunction("passkey-registration-options", { deviceName }, session.access_token);
  },

  async verifyRegistration(response: unknown, deviceName: string): Promise<PasskeyRegistrationResult> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Not authenticated");
    return callEdgeFunction("passkey-registration-verify", { response, deviceName }, session.access_token);
  },

  // === Authentication ===
  async getAuthenticationOptions(email?: string) {
    return callEdgeFunction("passkey-authentication-options", { email });
  },

  async verifyAuthentication(response: unknown): Promise<PasskeyAuthResult> {
    return callEdgeFunction("passkey-authentication-verify", { response });
  },

  // === Token Refresh ===
  async refreshToken(refreshToken: string): Promise<{
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }> {
    return callEdgeFunction("passkey-token-refresh", { refresh_token: refreshToken });
  },

  // === Token Revocation ===
  async revokeRefreshToken(refreshToken: string): Promise<void> {
    await callEdgeFunction("passkey-revoke-token", { refresh_token: refreshToken });
  },

  // === Credential Management (direct Supabase queries) ===
  async getCredentials(): Promise<PasskeyCredential[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any)
      .schema("webauthn").from("credentials").select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async deleteCredential(id: string): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .schema("webauthn").from("credentials").delete().eq("id", id);
    if (error) throw error;
  },

  async renameCredential(id: string, deviceName: string): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .schema("webauthn").from("credentials").update({ device_name: deviceName }).eq("id", id);
    if (error) throw error;
  },

  async isPasskeyEnabled(): Promise<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc("is_passkey_enabled");
    if (error) return false; // Fail closed
    return data === true;
  },
};

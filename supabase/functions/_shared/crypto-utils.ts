// SHA-256 hashing for refresh tokens
export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// User data fetch -- used by auth-verify and token-refresh
// deno-lint-ignore no-explicit-any
export async function getUserWithRole(supabaseAdmin: any, userId: string) {
  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (authError || !user) throw new Error("User not found");

  const { data: publicUser } = await supabaseAdmin
    .from("users")
    .select("role, first_name, last_name, status")
    .eq("id", userId)
    .single();

  // Check user status -- don't issue tokens for blocked/pending users
  if (publicUser?.status && publicUser.status !== "active") {
    throw new Error(`User account is ${publicUser.status}`);
  }

  return {
    id: user.id,
    email: user.email || "",
    phone: user.phone || "",
    role: publicUser?.role || user.user_metadata?.role || "patient",
    first_name: publicUser?.first_name || user.user_metadata?.first_name || "",
    last_name: publicUser?.last_name || user.user_metadata?.last_name || "",
  };
}

// Device type auto-detection from User-Agent
export function detectDeviceType(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|kindle/i.test(ua)) return "tablet";
  if (/mobile|iphone|android|ipod/i.test(ua)) return "mobile";
  if (/macintosh|windows|linux/i.test(ua)) return "desktop";
  return "security_key";
}

export function suggestDeviceName(userAgent: string): string {
  const ua = userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows PC";
  if (/Android/.test(ua)) {
    const match = ua.match(/;\s*([^;)]+)\s*Build/);
    return match ? match[1].trim() : "Android Device";
  }
  if (/Linux/.test(ua)) return "Linux PC";
  return "Security Key";
}

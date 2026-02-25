import { createClient } from "@supabase/supabase-js";

export interface PasswordPolicy {
  min_length: number;
  require_uppercase: boolean;
  require_lowercase: boolean;
  require_numbers: boolean;
  require_special: boolean;
  min_strength_score: number;
  hibp_enabled: boolean;
}

const DEFAULT_POLICY: PasswordPolicy = {
  min_length: 8,
  require_uppercase: true,
  require_lowercase: true,
  require_numbers: true,
  require_special: false,
  min_strength_score: 3,
  hibp_enabled: false,
};

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  strength: number;
}

export async function getPasswordPolicy(
  supabase: ReturnType<typeof createClient>
): Promise<PasswordPolicy> {
  try {
    const { data, error } = await supabase.rpc("get_password_policy");
    if (error || !data) return DEFAULT_POLICY;
    return data as PasswordPolicy;
  } catch {
    return DEFAULT_POLICY;
  }
}

export function validatePassword(
  password: string,
  policy: PasswordPolicy
): ValidationResult {
  const errors: string[] = [];

  if (password.length < policy.min_length) {
    errors.push(`Minimum ${policy.min_length} characters required`);
  }

  if (policy.require_uppercase && !/[A-Z]/.test(password)) {
    errors.push("At least one uppercase letter required");
  }

  if (policy.require_lowercase && !/[a-z]/.test(password)) {
    errors.push("At least one lowercase letter required");
  }

  if (policy.require_numbers && !/\d/.test(password)) {
    errors.push("At least one number required");
  }

  if (policy.require_special && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push("At least one special character required");
  }

  // Simple strength scoring (0-5)
  let strength = 0;
  if (password.length >= 8) strength++;
  if (password.length >= 12) strength++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) strength++;
  if (/\d/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;

  if (strength < policy.min_strength_score) {
    errors.push("Password is too weak");
  }

  return {
    valid: errors.length === 0,
    errors,
    strength,
  };
}

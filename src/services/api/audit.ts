import { supabase } from "@/lib/supabase";
import type { AuditLog } from "@/types/database";

type SupabaseRpcCall = (
  ...args: unknown[]
) => PromiseLike<{ data: unknown; error: unknown }>;

interface AuditLogFilters {
  userId?: string;
  action?: string;
  actionPrefix?: string;
  tableName?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}

interface AuditLogUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AuditLogWithUser extends AuditLog {
  user?: AuditLogUser | null;
}

export interface AuditLogStats {
  total: number;
  logins: number;
  warnings: number;
  errors: number;
}

export const auditService = {
  /**
   * Get audit logs with filters and user details via server-side RPC
   */
  async getLogs(filters?: AuditLogFilters): Promise<AuditLogWithUser[]> {
    const { data, error } = await (supabase.rpc as SupabaseRpcCall)(
      "get_audit_logs_with_users",
      {
        p_limit: filters?.limit || 50,
        p_offset: filters?.offset || 0,
        p_action: filters?.action || null,
        p_action_prefix: filters?.actionPrefix || null,
        p_user_id: filters?.userId || null,
        p_table_name: filters?.tableName || null,
        p_start_date: filters?.startDate || null,
        p_end_date: filters?.endDate || null,
      },
    );

    if (error) throw error;
    if (!data) return [];

    const rows = data as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: row.id as string,
      user_id: (row.user_id as string) || null,
      action: row.action as string,
      table_name: (row.table_name as string) || "",
      record_id: (row.record_id as string) || null,
      old_data: row.old_data ?? null,
      new_data: row.new_data ?? null,
      ip_address: (row.ip_address as string) || null,
      user_agent: (row.user_agent as string) || null,
      created_at: row.created_at as string,
      user: row.user_id
        ? {
            id: row.user_id as string,
            email: (row.user_email as string) || "",
            name: (row.user_name as string) || "Unknown",
            role: (row.user_role as string) || "patient",
          }
        : null,
    })) as AuditLogWithUser[];
  },

  async getStats(): Promise<AuditLogStats> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: logs, error } = await supabase
      .from("audit_logs")
      .select("action")
      .gte("created_at", today.toISOString());

    if (error) throw error;

    const total = logs?.length || 0;
    const logins = logs?.filter((l) => l.action === "auth.login").length || 0;
    const warnings =
      logs?.filter((l) =>
        ["user.suspended", "auth.password_reset"].includes(l.action),
      ).length || 0;
    const errors =
      logs?.filter((l) => ["auth.failed", "auth.blocked"].includes(l.action)).length || 0;

    return { total, logins, warnings, errors };
  },

  async getActionTypes(): Promise<string[]> {
    const { data, error } = await supabase
      .from("audit_logs")
      .select("action")
      .order("action");

    if (error) throw error;
    return [...new Set(data?.map((d) => d.action) || [])];
  },

  async getLogsCount(filters?: AuditLogFilters): Promise<number> {
    let query = supabase
      .from("audit_logs")
      .select("id", { count: "exact", head: true });

    if (filters?.userId) query = query.eq("user_id", filters.userId);
    if (filters?.action) query = query.eq("action", filters.action);
    if (filters?.actionPrefix)
      query = query.like("action", `${filters.actionPrefix}%`);
    if (filters?.tableName) query = query.eq("table_name", filters.tableName);
    if (filters?.startDate) query = query.gte("created_at", filters.startDate);
    if (filters?.endDate) query = query.lte("created_at", filters.endDate);

    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  },

  async getRecentActivity(limit: number = 10): Promise<AuditLogWithUser[]> {
    return this.getLogs({ limit });
  },

  async logEvent(params: {
    action: string;
    tableName?: string;
    recordId?: string;
    oldData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
    userId?: string;
  }): Promise<void> {
    try {
      await (supabase.rpc as SupabaseRpcCall)("log_audit_event", {
        p_action: params.action,
        p_table_name: params.tableName ?? "auth",
        p_record_id: params.recordId ?? null,
        p_old_data: params.oldData ?? null,
        p_new_data: params.newData ?? null,
        p_user_id: params.userId ?? null,
        p_user_agent: navigator.userAgent,
      });
    } catch {
      // Fire-and-forget: never block auth flow
    }
  },
};

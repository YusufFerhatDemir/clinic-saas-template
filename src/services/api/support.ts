import { supabase, getCachedUser } from "@/lib/supabase";
import type {
  SupportTicket,
  SupportTicketInsert,
  SupportTicketUpdate,
  SupportMessage,
  SupportMessageInsert,
  TicketStatus,
  TicketPriority,
  TicketCategory,
} from "@/types/database";
import { supportAttachments } from "@/lib/file-upload";

// Re-export for backward compatibility
export {
  validateAttachmentFile,
  isVideoType,
  MAX_FILES_PER_MESSAGE,
} from "@/lib/file-upload";
export type { AttachmentValidationError } from "@/lib/file-upload";

interface TicketUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
}

export interface TicketMessageWithSender extends SupportMessage {
  sender?: TicketUser | null;
}

export interface SupportTicketWithDetails extends SupportTicket {
  messages?: TicketMessageWithSender[];
  user?: TicketUser | null;
  assigned_user?: TicketUser | null;
}

interface TicketFilters {
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  assignedTo?: string;
  userId?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export const supportService = {
  async getTickets(
    filters?: TicketFilters,
  ): Promise<SupportTicketWithDetails[]> {
    let query = supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false });

    if (filters?.status) query = query.eq("status", filters.status);
    if (filters?.priority) query = query.eq("priority", filters.priority);
    if (filters?.category) query = query.eq("category", filters.category);
    if (filters?.assignedTo)
      query = query.eq("assigned_to", filters.assignedTo);
    if (filters?.userId) query = query.eq("user_id", filters.userId);
    if (filters?.search) {
      query = query.or(
        `subject.ilike.%${filters.search}%,description.ilike.%${filters.search}%`,
      );
    }
    if (filters?.limit) query = query.limit(filters.limit);
    if (filters?.offset) {
      query = query.range(
        filters.offset,
        filters.offset + (filters.limit || 10) - 1,
      );
    }

    const { data: tickets, error } = await query;
    if (error) throw error;
    if (!tickets) return [];

    // Enrich with user details
    const userIds = new Set<string>();
    tickets.forEach((t) => {
      userIds.add(t.user_id);
      if (t.assigned_to) userIds.add(t.assigned_to);
    });

    const { data: users } = await supabase
      .from("users")
      .select("id, email, role, phone")
      .in("id", [...userIds]);

    const { data: patientProfiles } = await supabase
      .from("patient_profiles")
      .select("user_id, first_name, last_name")
      .in("user_id", [...userIds]);

    const { data: doctorProfiles } = await supabase
      .from("doctor_profiles")
      .select("user_id, first_name, last_name, title")
      .in("user_id", [...userIds]);

    const userMap = new Map<string, TicketUser>();
    users?.forEach((u) => {
      const patientProfile = patientProfiles?.find((p) => p.user_id === u.id);
      const doctorProfile = doctorProfiles?.find((d) => d.user_id === u.id);

      let name = u.email.split("@")[0];
      if (patientProfile) {
        name =
          `${patientProfile.first_name} ${patientProfile.last_name}`.trim();
      } else if (doctorProfile) {
        name = doctorProfile.title
          ? `${doctorProfile.title} ${doctorProfile.first_name} ${doctorProfile.last_name}`.trim()
          : `${doctorProfile.first_name} ${doctorProfile.last_name}`.trim();
      }

      userMap.set(u.id, { id: u.id, email: u.email, name, phone: u.phone, role: u.role });
    });

    return tickets.map((ticket) => ({
      ...ticket,
      user: userMap.get(ticket.user_id) || null,
      assigned_user: ticket.assigned_to
        ? userMap.get(ticket.assigned_to) || null
        : null,
    }));
  },

  async getTicketById(
    ticketId: string,
  ): Promise<SupportTicketWithDetails | null> {
    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("id", ticketId)
      .single();

    if (error && error.code !== "PGRST116") throw error;
    if (!ticket) return null;

    const { data: messages } = await supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });

    const userIds = new Set<string>([ticket.user_id]);
    if (ticket.assigned_to) userIds.add(ticket.assigned_to);
    messages?.forEach((m) => userIds.add(m.sender_id));

    const { data: users } = await supabase
      .from("users")
      .select("id, email, role, phone")
      .in("id", [...userIds]);

    const { data: patientProfiles } = await supabase
      .from("patient_profiles")
      .select("user_id, first_name, last_name")
      .in("user_id", [...userIds]);

    const { data: doctorProfiles } = await supabase
      .from("doctor_profiles")
      .select("user_id, first_name, last_name, title")
      .in("user_id", [...userIds]);

    const userMap = new Map<string, TicketUser>();
    users?.forEach((u) => {
      const patientProfile = patientProfiles?.find((p) => p.user_id === u.id);
      const doctorProfile = doctorProfiles?.find((d) => d.user_id === u.id);
      let name = u.email.split("@")[0];
      if (patientProfile) {
        name = `${patientProfile.first_name} ${patientProfile.last_name}`.trim();
      } else if (doctorProfile) {
        name = doctorProfile.title
          ? `${doctorProfile.title} ${doctorProfile.first_name} ${doctorProfile.last_name}`.trim()
          : `${doctorProfile.first_name} ${doctorProfile.last_name}`.trim();
      }
      userMap.set(u.id, { id: u.id, email: u.email, name, phone: u.phone, role: u.role });
    });

    const enrichedMessages: TicketMessageWithSender[] =
      messages?.map((m) => ({ ...m, sender: userMap.get(m.sender_id) || null })) || [];

    return {
      ...ticket,
      messages: enrichedMessages,
      user: userMap.get(ticket.user_id) || null,
      assigned_user: ticket.assigned_to
        ? userMap.get(ticket.assigned_to) || null
        : null,
    };
  },

  async createTicket(
    ticket: Omit<SupportTicketInsert, "user_id">,
  ): Promise<SupportTicket> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { data, error } = await supabase
      .from("support_tickets")
      .insert({ ...ticket, user_id: user.id })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateTicket(
    ticketId: string,
    updates: SupportTicketUpdate,
  ): Promise<SupportTicket> {
    const { data, error } = await supabase
      .from("support_tickets")
      .update(updates)
      .eq("id", ticketId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateTicketStatus(
    ticketId: string,
    status: TicketStatus,
  ): Promise<SupportTicket> {
    const updates: SupportTicketUpdate = { status };
    if (status === "resolved" || status === "closed") {
      updates.resolved_at = new Date().toISOString();
    }
    const { data, error } = await supabase
      .from("support_tickets")
      .update(updates)
      .eq("id", ticketId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async assignTicket(
    ticketId: string,
    assignedTo: string,
  ): Promise<SupportTicket> {
    const { data, error } = await supabase
      .from("support_tickets")
      .update({ assigned_to: assignedTo, status: "in_progress" as TicketStatus })
      .eq("id", ticketId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteTicket(ticketId: string): Promise<void> {
    const { error } = await supabase
      .from("support_tickets")
      .delete()
      .eq("id", ticketId);
    if (error) throw error;
  },

  async getTicketMessages(ticketId: string): Promise<SupportMessage[]> {
    const { data, error } = await supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async addMessage(
    message: Omit<SupportMessageInsert, "sender_id">,
  ): Promise<SupportMessage> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { data, error } = await supabase
      .from("support_messages")
      .insert({ ...message, sender_id: user.id })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async getTicketStats(): Promise<{
    open: number;
    inProgress: number;
    waitingCustomer: number;
    resolved: number;
    closed: number;
    total: number;
    avgResolutionTime: number | null;
  }> {
    const { data, error } = await supabase
      .from("support_tickets")
      .select("status, created_at, resolved_at");
    if (error) throw error;

    const stats = {
      open: 0,
      inProgress: 0,
      waitingCustomer: 0,
      resolved: 0,
      closed: 0,
      total: data?.length || 0,
      avgResolutionTime: null as number | null,
    };

    let totalResolutionTime = 0;
    let resolvedCount = 0;

    data?.forEach((ticket) => {
      switch (ticket.status) {
        case "open": stats.open++; break;
        case "in_progress": stats.inProgress++; break;
        case "waiting_customer": stats.waitingCustomer++; break;
        case "resolved": stats.resolved++; break;
        case "closed": stats.closed++; break;
      }
      if (ticket.resolved_at) {
        totalResolutionTime +=
          new Date(ticket.resolved_at).getTime() -
          new Date(ticket.created_at).getTime();
        resolvedCount++;
      }
    });

    if (resolvedCount > 0) {
      stats.avgResolutionTime =
        totalResolutionTime / resolvedCount / (1000 * 60 * 60);
    }

    return stats;
  },

  async getMyTickets(): Promise<SupportTicket[]> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  },

  subscribeToTickets(
    callback: (payload: {
      eventType: "INSERT" | "UPDATE" | "DELETE";
      new: SupportTicket | null;
      old: SupportTicket | null;
    }) => void,
  ) {
    return supabase
      .channel("support-tickets-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_tickets" },
        (payload) => {
          callback({
            eventType: payload.eventType as "INSERT" | "UPDATE" | "DELETE",
            new: payload.new as SupportTicket | null,
            old: payload.old as SupportTicket | null,
          });
        },
      )
      .subscribe();
  },

  uploadAttachment: (file: File) => supportAttachments.uploadAttachment(file),
  uploadAttachments: (files: File[]) => supportAttachments.uploadAttachments(files),
  getAttachmentUrl: (path: string) => supportAttachments.getAttachmentUrl(path),
  getAttachmentUrls: (paths: string[]) => supportAttachments.getAttachmentUrls(paths),

  subscribeToTicketMessages(
    ticketId: string,
    callback: (payload: { eventType: "INSERT"; new: SupportMessage }) => void,
  ) {
    return supabase
      .channel(`ticket-${ticketId}-messages`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          callback({ eventType: "INSERT", new: payload.new as SupportMessage });
        },
      )
      .subscribe();
  },
};

import {
  supabase,
  getCachedUser,
  getCachedDoctorProfileId,
} from "@/lib/supabase";
import type { Message } from "@/types/database";
import { sendMessageSchema, validateInput } from "./validation";

export const messagesService = {
  async getInbox(options?: {
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<Message[]> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    let query = supabase
      .from("messages")
      .select(
        `
        *,
        sender:users!sender_id (
          id,
          email,
          patient_profiles!user_id (first_name, last_name, avatar_url),
          doctor_profiles!user_id (first_name, last_name, title, avatar_url)
        )
      `,
      )
      .eq("recipient_id", user.id)
      .is("parent_message_id", null)
      .order("created_at", { ascending: false });

    if (options?.unreadOnly) {
      query = query.is("read_at", null);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getSent(options?: { limit?: number }): Promise<Message[]> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    let query = supabase
      .from("messages")
      .select(
        `
        *,
        recipient:users!recipient_id (
          id,
          email,
          patient_profiles!user_id (first_name, last_name, avatar_url),
          doctor_profiles!user_id (first_name, last_name, title, avatar_url)
        )
      `,
      )
      .eq("sender_id", user.id)
      .is("parent_message_id", null)
      .order("created_at", { ascending: false });

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getThread(messageId: string): Promise<Message[]> {
    const { data: rootMessage, error: rootError } = await supabase
      .from("messages")
      .select("*")
      .eq("id", messageId)
      .single();

    if (rootError) throw rootError;

    const { data: replies, error: repliesError } = await supabase
      .from("messages")
      .select(
        `
        *,
        sender:users!sender_id (
          id,
          email,
          patient_profiles!user_id (first_name, last_name, avatar_url),
          doctor_profiles!user_id (first_name, last_name, title, avatar_url)
        )
      `,
      )
      .eq("parent_message_id", messageId)
      .order("created_at", { ascending: true });

    if (repliesError) throw repliesError;
    return [rootMessage, ...(replies || [])];
  },

  async sendMessage(message: {
    recipientId: string;
    subject?: string;
    body: string;
    parentMessageId?: string;
    attachments?: string[];
  }): Promise<Message> {
    validateInput(sendMessageSchema, message, "sendMessage");

    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: user.id,
        recipient_id: message.recipientId,
        subject: message.subject,
        body: message.body,
        parent_message_id: message.parentMessageId,
        attachments: message.attachments ?? [],
      })
      .select()
      .single();

    if (error) throw error;

    // Create notification for recipient (fire-and-forget)
    try {
      await supabase.from("notifications").insert({
        user_id: message.recipientId,
        type: "message",
        title: "New Message",
        body: message.subject || "You have received a new message",
        data: { message_id: data.id },
      });
    } catch (notifErr) {
      console.warn("[Messages] Notification insert exception:", notifErr);
    }

    return data;
  },

  async markAsRead(messageId: string): Promise<void> {
    const { error } = await supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("id", messageId);
    if (error) throw error;
  },

  async markAllAsRead(): Promise<void> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { error } = await supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", user.id)
      .is("read_at", null);
    if (error) throw error;
  },

  async getUnreadCount(): Promise<number> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { count, error } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .is("read_at", null);

    if (error) throw error;
    return count || 0;
  },

  async deleteMessage(messageId: string): Promise<void> {
    const { error } = await supabase
      .from("messages")
      .delete()
      .eq("id", messageId);
    if (error) throw error;
  },

  async getContacts(): Promise<
    {
      id: string;
      name: string;
      avatar_url: string | null;
      type: "doctor" | "patient";
    }[]
  > {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!userData) return [];

    if (userData.role === "patient") {
      // Patients can message any approved/active doctor
      const { data: doctors, error } = await supabase
        .from("doctor_profiles")
        .select(
          `
          id, user_id, first_name, last_name, title, avatar_url,
          users!user_id!inner ( status )
        `,
        )
        .not("approved_at", "is", null);

      if (error) throw error;

      return (
        (doctors || []) as unknown as Array<{
          id: string;
          user_id: string;
          first_name: string;
          last_name: string;
          title: string | null;
          avatar_url: string | null;
          users: { status: string };
        }>
      )
        .filter((doc) => doc.users.status === "active")
        .map((doc) => ({
          id: doc.user_id,
          name: `${doc.title || ""} ${doc.first_name} ${doc.last_name}`.trim(),
          avatar_url: doc.avatar_url,
          type: "doctor" as const,
        }));
    } else if (userData.role === "doctor") {
      // Doctors can message only their own patients
      const doctorProfileId = await getCachedDoctorProfileId();
      if (!doctorProfileId) return [];

      const { data: appointmentRows, error: appointmentsError } = await supabase
        .from("appointments")
        .select("patient_id")
        .eq("doctor_id", doctorProfileId);

      if (appointmentsError) throw appointmentsError;

      const patientProfileIds = [
        ...new Set((appointmentRows || []).map((row) => row.patient_id)),
      ];
      if (patientProfileIds.length === 0) return [];

      const { data: patientProfiles, error: profilesError } = await supabase
        .from("patient_profiles")
        .select(
          `
          id, user_id, first_name, last_name, avatar_url,
          users!user_id!inner ( status )
        `,
        )
        .in("id", patientProfileIds);

      if (profilesError) throw profilesError;

      const uniquePatients = new Map<
        string,
        { id: string; name: string; avatar_url: string | null; type: "patient" }
      >();

      (
        (patientProfiles || []) as unknown as Array<{
          id: string;
          user_id: string;
          first_name: string;
          last_name: string;
          avatar_url: string | null;
          users: { status: string } | { status: string }[] | null;
        }>
      ).forEach((profile) => {
        const userStatus = Array.isArray(profile.users)
          ? profile.users[0]?.status
          : profile.users?.status;
        if (userStatus !== "active") return;
        if (!uniquePatients.has(profile.user_id)) {
          uniquePatients.set(profile.user_id, {
            id: profile.user_id,
            name: `${profile.first_name} ${profile.last_name}`.trim(),
            avatar_url: profile.avatar_url,
            type: "patient" as const,
          });
        }
      });

      return Array.from(uniquePatients.values());
    }

    return [];
  },

  subscribeToMessages(callback: (payload: Record<string, unknown>) => void) {
    return supabase
      .channel("messages-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        callback,
      )
      .subscribe();
  },
};

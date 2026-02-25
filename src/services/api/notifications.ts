import { supabase, getCachedUser } from "@/lib/supabase";
import type {
  Json,
  Notification,
  NotificationInsert,
  NotificationType,
} from "@/types/database";

export const notificationsService = {
  async getNotifications(options?: {
    unreadOnly?: boolean;
    type?: NotificationType;
    limit?: number;
  }): Promise<Notification[]> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    let query = supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (options?.unreadOnly) {
      query = query.is("read_at", null);
    }
    if (options?.type) {
      query = query.eq("type", options.type);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getUnreadCount(): Promise<number> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null);

    if (error) throw error;
    return count || 0;
  },

  async markAsRead(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId);
    if (error) throw error;
  },

  async markAllAsRead(): Promise<void> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);
    if (error) throw error;
  },

  async deleteNotification(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId);
    if (error) throw error;
  },

  async deleteReadNotifications(): Promise<void> {
    const user = await getCachedUser();
    if (!user) throw new Error("Not authenticated");

    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("user_id", user.id)
      .not("read_at", "is", null);
    if (error) throw error;
  },

  async createNotification(
    notification: Omit<NotificationInsert, "id">,
  ): Promise<Notification> {
    const { data, error } = await supabase
      .from("notifications")
      .insert(notification)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async createAppointmentReminder(
    userId: string,
    appointment: { date: string; time: string; doctorName: string },
  ): Promise<void> {
    await this.createNotification({
      user_id: userId,
      type: "reminder",
      title: "Upcoming Appointment",
      body: `You have an appointment with ${appointment.doctorName} on ${appointment.date} at ${appointment.time}`,
      data: { appointment },
    });
  },

  async createPaymentNotification(
    userId: string,
    payment: { amount: number; status: string; description: string },
  ): Promise<void> {
    await this.createNotification({
      user_id: userId,
      type: "payment",
      title:
        payment.status === "succeeded"
          ? "Payment Successful"
          : "Payment Update",
      body: payment.description,
      data: { payment },
    });
  },

  async createSystemNotification(
    userId: string,
    title: string,
    body: string,
    data?: Json,
  ): Promise<void> {
    await this.createNotification({
      user_id: userId,
      type: "system",
      title,
      body,
      data,
    });
  },

  subscribeToNotifications(
    callback: (payload: Record<string, unknown>) => void,
  ) {
    return supabase
      .channel("notifications-changes")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
        },
        callback,
      )
      .subscribe();
  },
};

import { supabase, getCachedPatientProfileId } from "@/lib/supabase";
import { captureException } from "@/lib/sentry";
import type { Payment, PaymentInsert, PaymentStatus } from "@/types/database";
import { getAllPaymentsSchema, validateInput } from "./validation";

export const paymentsService = {
  /**
   * Get patient's payments
   */
  async getMyPayments(options?: {
    status?: PaymentStatus;
    limit?: number;
  }): Promise<Payment[]> {
    const patientId = await getCachedPatientProfileId();
    if (!patientId) return [];

    let query = supabase
      .from("payments")
      .select(
        `
        *,
        treatments (
          id,
          type,
          date
        ),
        appointments (
          id,
          date,
          type
        )
      `,
      )
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });

    if (options?.status) {
      query = query.eq("status", options.status);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  },

  /**
   * Get payment by ID
   */
  async getPaymentById(paymentId: string): Promise<Payment | null> {
    const { data, error } = await supabase
      .from("payments")
      .select(
        `
        *,
        treatments (
          id,
          type,
          date,
          notes
        ),
        appointments (
          id,
          date,
          type,
          doctor_profiles (
            first_name,
            last_name,
            title
          )
        )
      `,
      )
      .eq("id", paymentId)
      .single();

    if (error && error.code !== "PGRST116") throw error;
    return data;
  },

  /**
   * Get payment statistics
   */
  async getPaymentStats(): Promise<{
    total: number;
    pending: number;
    thisMonth: number;
  }> {
    const patientId = await getCachedPatientProfileId();
    if (!patientId) return { total: 0, pending: 0, thisMonth: 0 };

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [allPayments, pendingPayments, monthPayments] = await Promise.all([
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("patient_id", patientId)
        .eq("status", "succeeded"),
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("patient_id", patientId)
        .eq("status", "pending"),
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("patient_id", patientId)
        .eq("status", "succeeded")
        .gte("created_at", startOfMonth.toISOString()),
    ]);

    const total = (allPayments.data || []).reduce(
      (sum, p) => sum + p.amount_cents,
      0,
    );
    const pending = (pendingPayments.data || []).reduce(
      (sum, p) => sum + p.amount_cents,
      0,
    );
    const thisMonth = (monthPayments.data || []).reduce(
      (sum, p) => sum + p.amount_cents,
      0,
    );

    return {
      total: total / 100,
      pending: pending / 100,
      thisMonth: thisMonth / 100,
    };
  },

  /**
   * Create a payment record (called after Stripe payment intent)
   */
  async createPayment(
    payment: Omit<PaymentInsert, "patient_id">,
  ): Promise<Payment> {
    const patientId = await getCachedPatientProfileId();
    if (!patientId) throw new Error("Patient profile not found");

    const { data, error } = await supabase
      .from("payments")
      .insert({
        ...payment,
        patient_id: patientId,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Update payment status (usually from webhook)
   */
  async updatePaymentStatus(
    paymentIntentId: string,
    status: PaymentStatus,
    updates?: Partial<Payment>,
  ): Promise<void> {
    const { error } = await supabase
      .from("payments")
      .update({ status, ...updates })
      .eq("stripe_payment_intent_id", paymentIntentId);

    if (error) throw error;
  },

  /**
   * Get all payments with patient and treatment details (admin)
   */
  async getAllPayments(options?: {
    page?: number;
    limit?: number;
    status?: PaymentStatus;
    from?: string;
    to?: string;
  }): Promise<{
    data: (Payment & {
      patientName?: string;
      treatmentType?: string;
    })[];
    count: number;
  }> {
    // Validate pagination and filter inputs
    if (options) {
      validateInput(getAllPaymentsSchema, options, "getAllPayments");
    }

    const page = options?.page || 1;
    const limit = options?.limit || 20;
    const fromIdx = (page - 1) * limit;
    const toIdx = fromIdx + limit - 1;

    // Build base query
    let query = supabase.from("payments").select("*", { count: "exact" });

    if (options?.status) {
      query = query.eq("status", options.status);
    }

    if (options?.from) {
      query = query.gte("created_at", options.from);
    }

    if (options?.to) {
      query = query.lte("created_at", options.to);
    }

    const {
      data: payments,
      error,
      count,
    } = await query
      .order("created_at", { ascending: false })
      .range(fromIdx, toIdx);

    if (error) throw error;
    if (!payments || payments.length === 0) {
      return { data: [], count: count || 0 };
    }

    // Get unique patient and treatment IDs
    const patientIds = [...new Set(payments.map((p) => p.patient_id))];
    const treatmentIds = [
      ...new Set(payments.map((p) => p.treatment_id).filter(Boolean)),
    ] as string[];

    // Fetch patient profiles in separate query
    const { data: patients } = await supabase
      .from("patient_profiles")
      .select("id, first_name, last_name")
      .in("id", patientIds);

    // Fetch treatments in separate query
    const { data: treatments } =
      treatmentIds.length > 0
        ? await supabase
            .from("treatments")
            .select("id, type")
            .in("id", treatmentIds)
        : { data: [] };

    // Create lookup maps
    const patientMap = new Map(
      (patients || []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]),
    );
    const treatmentMap = new Map((treatments || []).map((t) => [t.id, t.type]));

    // Enrich payments with patient and treatment details
    const enrichedPayments = payments.map((payment) => ({
      ...payment,
      patientName: patientMap.get(payment.patient_id) || "Unknown",
      treatmentType: payment.treatment_id
        ? treatmentMap.get(payment.treatment_id) ||
          payment.description ||
          "Treatment"
        : payment.description || "Treatment",
    }));

    return { data: enrichedPayments, count: count || 0 };
  },

  /**
   * Get revenue statistics (admin)
   */
  async getRevenueStats(
    period: "day" | "week" | "month" | "year" = "month",
  ): Promise<{
    current: number;
    previous: number;
    change: number;
    byDate: { date: string; amount: number }[];
  }> {
    const now = new Date();
    let currentStart: Date;
    let previousStart: Date;
    let previousEnd: Date;

    switch (period) {
      case "day":
        currentStart = new Date(now.setHours(0, 0, 0, 0));
        previousEnd = new Date(currentStart);
        previousStart = new Date(
          previousEnd.setDate(previousEnd.getDate() - 1),
        );
        break;
      case "week":
        currentStart = new Date(now.setDate(now.getDate() - now.getDay()));
        previousEnd = new Date(currentStart);
        previousStart = new Date(
          previousEnd.setDate(previousEnd.getDate() - 7),
        );
        break;
      case "month":
        currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
        previousEnd = new Date(currentStart);
        previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        break;
      case "year":
        currentStart = new Date(now.getFullYear(), 0, 1);
        previousEnd = new Date(currentStart);
        previousStart = new Date(now.getFullYear() - 1, 0, 1);
        break;
    }

    const [currentPayments, previousPayments] = await Promise.all([
      supabase
        .from("payments")
        .select("amount_cents, created_at")
        .eq("status", "succeeded")
        .gte("created_at", currentStart.toISOString()),
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("status", "succeeded")
        .gte("created_at", previousStart.toISOString())
        .lt("created_at", previousEnd.toISOString()),
    ]);

    const current =
      (currentPayments.data || []).reduce((sum, p) => sum + p.amount_cents, 0) /
      100;
    const previous =
      (previousPayments.data || []).reduce(
        (sum, p) => sum + p.amount_cents,
        0,
      ) / 100;
    const change = previous > 0 ? ((current - previous) / previous) * 100 : 0;

    // Group by date
    const byDateMap = new Map<string, number>();
    (currentPayments.data || []).forEach((p) => {
      const date = p.created_at.split("T")[0];
      byDateMap.set(date, (byDateMap.get(date) || 0) + p.amount_cents / 100);
    });

    const byDate = Array.from(byDateMap.entries())
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return { current, previous, change: Math.round(change * 10) / 10, byDate };
  },

  /**
   * Get revenue breakdown by treatment type (admin)
   */
  async getRevenueByTreatment(options?: {
    from?: string;
    to?: string;
  }): Promise<
    {
      name: string;
      revenue: number;
      count: number;
      percentage: number;
    }[]
  > {
    let query = supabase
      .from("payments")
      .select(
        `
        amount_cents,
        treatment_id,
        treatments (
          type
        )
      `,
      )
      .eq("status", "succeeded");

    if (options?.from) {
      query = query.gte("created_at", options.from);
    }

    if (options?.to) {
      query = query.lte("created_at", options.to);
    }

    const { data, error } = await query;

    if (error) {
      captureException(error, {
        service: "payments",
        method: "getRevenueByTreatment",
      });
      return [];
    }

    // Aggregate by treatment type
    const treatmentMap = new Map<string, { revenue: number; count: number }>();
    let totalRevenue = 0;

    (data || []).forEach((payment) => {
      const treatmentType =
        (payment.treatments as { type?: string } | null)?.type || "Other";

      const amount = payment.amount_cents / 100;
      totalRevenue += amount;

      const existing = treatmentMap.get(treatmentType) || {
        revenue: 0,
        count: 0,
      };
      treatmentMap.set(treatmentType, {
        revenue: existing.revenue + amount,
        count: existing.count + 1,
      });
    });

    // Convert to array and calculate percentages
    const result = Array.from(treatmentMap.entries())
      .map(([name, { revenue, count }]) => ({
        name,
        revenue: Math.round(revenue * 100) / 100,
        count,
        percentage:
          totalRevenue > 0 ? Math.round((revenue / totalRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return result;
  },

  /**
   * Get monthly revenue trend (admin)
   */
  async getMonthlyTrend(options?: {
    months?: number;
    dateRange?: "today" | "thisWeek" | "thisMonth" | "thisYear";
  }): Promise<
    {
      label: string;
      revenue: number;
    }[]
  > {
    const dateRange = options?.dateRange || "thisMonth";
    const now = new Date();
    let startDate: Date;
    let groupBy: "hour" | "day" | "month";

    switch (dateRange) {
      case "today":
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        groupBy = "hour";
        break;
      case "thisWeek": {
        // Start of week (Monday)
        const dayOfWeek = now.getDay();
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        startDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + diff,
        );
        groupBy = "day";
        break;
      }
      case "thisYear":
        startDate = new Date(now.getFullYear(), 0, 1);
        groupBy = "month";
        break;
      case "thisMonth":
      default:
        // Last 6 months
        startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        groupBy = "month";
        break;
    }

    const { data, error } = await supabase
      .from("payments")
      .select("amount_cents, created_at")
      .eq("status", "succeeded")
      .gte("created_at", startDate.toISOString())
      .order("created_at", { ascending: true });

    if (error) {
      captureException(error, {
        service: "payments",
        method: "getMonthlyTrend",
      });
      return [];
    }

    // Group by period — use generic "en-US" locale
    const locale = "en-US";
    const periodMap = new Map<string, number>();

    (data || []).forEach((payment) => {
      const date = new Date(payment.created_at);
      let key: string;

      switch (groupBy) {
        case "hour":
          key = `${date.getHours()}:00`;
          break;
        case "day":
          key = date.toLocaleDateString(locale, { weekday: "short" });
          break;
        case "month":
        default:
          key = date.toLocaleDateString(locale, { month: "short" });
          break;
      }

      const existing = periodMap.get(key) || 0;
      periodMap.set(key, existing + payment.amount_cents / 100);
    });

    // Generate all expected labels
    const labels: string[] = [];
    switch (groupBy) {
      case "hour":
        for (let h = 9; h <= 17; h += 2) {
          labels.push(`${h}:00`);
        }
        break;
      case "day": {
        // Generate localized weekday labels (Mon-Fri)
        const baseMonday = new Date(2024, 0, 1); // A known Monday
        for (let d = 0; d < 5; d++) {
          const day = new Date(baseMonday);
          day.setDate(baseMonday.getDate() + d);
          labels.push(day.toLocaleDateString(locale, { weekday: "short" }));
        }
        break;
      }
      case "month":
        if (dateRange === "thisYear") {
          for (let m = 0; m < 12; m++) {
            labels.push(
              new Date(now.getFullYear(), m).toLocaleDateString(locale, {
                month: "short",
              }),
            );
          }
        } else {
          // Last 6 months
          for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            labels.push(d.toLocaleDateString(locale, { month: "short" }));
          }
        }
        break;
    }

    // Build result with all labels
    return labels.map((label) => ({
      label,
      revenue: Math.round((periodMap.get(label) || 0) * 100) / 100,
    }));
  },

  /**
   * Get comprehensive financial stats (admin)
   */
  async getFinancialStats(options?: {
    dateRange?: "today" | "thisWeek" | "thisMonth" | "thisYear";
  }): Promise<{
    periodRevenue: number;
    previousPeriodRevenue: number;
    growth: number;
    yearToDate: number;
    avgPerPatient: number;
    pendingPayments: number;
  }> {
    const dateRange = options?.dateRange || "thisMonth";
    const now = new Date();
    let currentStart: Date;
    let previousStart: Date;
    let previousEnd: Date;

    switch (dateRange) {
      case "today":
        currentStart = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
        );
        previousEnd = new Date(currentStart);
        previousStart = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - 1,
        );
        break;
      case "thisWeek": {
        const dayOfWeek = now.getDay();
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        currentStart = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + diff,
        );
        previousEnd = new Date(currentStart);
        previousStart = new Date(
          previousEnd.getFullYear(),
          previousEnd.getMonth(),
          previousEnd.getDate() - 7,
        );
        break;
      }
      case "thisYear":
        currentStart = new Date(now.getFullYear(), 0, 1);
        previousEnd = new Date(currentStart);
        previousStart = new Date(now.getFullYear() - 1, 0, 1);
        break;
      case "thisMonth":
      default:
        currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
        previousEnd = new Date(currentStart);
        previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        break;
    }

    // Year to date start
    const yearStart = new Date(now.getFullYear(), 0, 1);

    // Run all queries in parallel
    const [
      currentPayments,
      previousPayments,
      ytdPayments,
      pendingPayments,
      patientCount,
    ] = await Promise.all([
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("status", "succeeded")
        .gte("created_at", currentStart.toISOString()),
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("status", "succeeded")
        .gte("created_at", previousStart.toISOString())
        .lt("created_at", previousEnd.toISOString()),
      supabase
        .from("payments")
        .select("amount_cents")
        .eq("status", "succeeded")
        .gte("created_at", yearStart.toISOString()),
      supabase.from("payments").select("amount_cents").eq("status", "pending"),
      supabase
        .from("payments")
        .select("patient_id")
        .eq("status", "succeeded")
        .gte("created_at", currentStart.toISOString()),
    ]);

    const periodRevenue =
      (currentPayments.data || []).reduce((sum, p) => sum + p.amount_cents, 0) /
      100;
    const previousPeriodRevenue =
      (previousPayments.data || []).reduce(
        (sum, p) => sum + p.amount_cents,
        0,
      ) / 100;
    const yearToDate =
      (ytdPayments.data || []).reduce((sum, p) => sum + p.amount_cents, 0) /
      100;
    const pendingAmount =
      (pendingPayments.data || []).reduce((sum, p) => sum + p.amount_cents, 0) /
      100;

    // Calculate unique patients in period
    const uniquePatients = new Set(
      (patientCount.data || []).map((p) => p.patient_id),
    ).size;
    const avgPerPatient =
      uniquePatients > 0
        ? Math.round((periodRevenue / uniquePatients) * 100) / 100
        : 0;

    // Calculate growth percentage
    const growth =
      previousPeriodRevenue > 0
        ? Math.round(
            ((periodRevenue - previousPeriodRevenue) / previousPeriodRevenue) *
              1000,
          ) / 10
        : 0;

    return {
      periodRevenue,
      previousPeriodRevenue,
      growth,
      yearToDate,
      avgPerPatient,
      pendingPayments: pendingAmount,
    };
  },
};

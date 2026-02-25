/**
 * Centralized TanStack Query key factory
 *
 * Provides type-safe, hierarchical query keys for the entire application.
 * Using a factory pattern ensures consistent key structures and enables
 * efficient cache invalidation at any granularity level.
 *
 * @example
 * // Invalidate all content queries
 * queryClient.invalidateQueries({ queryKey: queryKeys.content.all })
 *
 * // Invalidate only the content list
 * queryClient.invalidateQueries({ queryKey: queryKeys.content.list() })
 */
export const queryKeys = {
  notifications: {
    all: ["notifications"] as const,
    list: () => [...queryKeys.notifications.all, "list"] as const,
  },
  content: {
    all: ["content"] as const,
    list: () => [...queryKeys.content.all, "list"] as const,
    detail: (id: string) => [...queryKeys.content.all, "detail", id] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.users.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.users.all, "detail", id] as const,
    count: () => [...queryKeys.users.all, "count"] as const,
  },
  locations: {
    all: ["locations"] as const,
    list: () => [...queryKeys.locations.all, "list"] as const,
    detail: (id: string) => [...queryKeys.locations.all, "detail", id] as const,
    stats: () => [...queryKeys.locations.all, "stats"] as const,
  },
  tickets: {
    all: ["tickets"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.tickets.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.tickets.all, "detail", id] as const,
    stats: () => [...queryKeys.tickets.all, "stats"] as const,
    adminUsers: () => [...queryKeys.tickets.all, "adminUsers"] as const,
  },
  payments: {
    all: ["payments"] as const,
    list: () => [...queryKeys.payments.all, "list"] as const,
    invoices: () => [...queryKeys.payments.all, "invoices"] as const,
    balance: () => [...queryKeys.payments.all, "balance"] as const,
    methods: () => [...queryKeys.payments.all, "methods"] as const,
  },
  patientDetail: {
    all: ["patientDetail"] as const,
    byId: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId] as const,
    treatments: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "treatments"] as const,
    vitals: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "vitals"] as const,
    appointments: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "appointments"] as const,
    prescriptions: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "prescriptions"] as const,
    notes: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "notes"] as const,
    documents: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "documents"] as const,
    messages: (patientId: string) =>
      [...queryKeys.patientDetail.all, patientId, "messages"] as const,
  },
  prescriptions: {
    all: ["prescriptions"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.prescriptions.all, "list", filters] as const,
    detail: (id: string) =>
      [...queryKeys.prescriptions.all, "detail", id] as const,
  },
  appointments: {
    all: ["appointments"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.appointments.all, "list", filters] as const,
    detail: (id: string) =>
      [...queryKeys.appointments.all, "detail", id] as const,
    preferences: () => [...queryKeys.appointments.all, "preferences"] as const,
    doctorRequests: () =>
      [...queryKeys.appointments.all, "doctorRequests"] as const,
    sentRequests: () =>
      [...queryKeys.appointments.all, "sentRequests"] as const,
  },
  messages: {
    all: ["messages"] as const,
    list: (conversationId?: string) =>
      [...queryKeys.messages.all, "list", conversationId] as const,
    conversations: () => [...queryKeys.messages.all, "conversations"] as const,
  },
  dashboard: {
    all: ["dashboard"] as const,
    stats: () => [...queryKeys.dashboard.all, "stats"] as const,
    activity: () => [...queryKeys.dashboard.all, "activity"] as const,
    adminStats: (days?: number) =>
      [...queryKeys.dashboard.all, "admin", days] as const,
    treatments: () => [...queryKeys.dashboard.all, "treatments"] as const,
    appointments: () => [...queryKeys.dashboard.all, "appointments"] as const,
    latestVitals: () => [...queryKeys.dashboard.all, "latestVitals"] as const,
  },
  vitals: {
    all: ["vitals"] as const,
    list: (patientId?: string) =>
      [...queryKeys.vitals.all, "list", patientId] as const,
    latest: (patientId?: string) =>
      [...queryKeys.vitals.all, "latest", patientId] as const,
  },
  documents: {
    all: ["documents"] as const,
    list: () => [...queryKeys.documents.all, "list"] as const,
    detail: (id: string) => [...queryKeys.documents.all, "detail", id] as const,
  },
  settings: {
    all: ["settings"] as const,
    admin: () => [...queryKeys.settings.all, "admin"] as const,
    patient: () => [...queryKeys.settings.all, "patient"] as const,
  },
  doctorApproval: {
    all: ["doctorApproval"] as const,
    pending: () => [...queryKeys.doctorApproval.all, "pending"] as const,
    approved: () => [...queryKeys.doctorApproval.all, "approved"] as const,
    rejected: () => [...queryKeys.doctorApproval.all, "rejected"] as const,
  },
  calendar: {
    all: ["calendar"] as const,
    byDate: (start: string, end: string) =>
      [...queryKeys.calendar.all, start, end] as const,
  },
  notes: {
    all: ["notes"] as const,
    list: (patientId?: string) =>
      [...queryKeys.notes.all, "list", patientId] as const,
    detail: (id: string) => [...queryKeys.notes.all, "detail", id] as const,
  },
  remoteMonitoring: {
    all: ["remoteMonitoring"] as const,
    list: () => [...queryKeys.remoteMonitoring.all, "list"] as const,
    devices: () => [...queryKeys.remoteMonitoring.all, "devices"] as const,
  },
  loginHistory: {
    all: ["loginHistory"] as const,
    list: () => [...queryKeys.loginHistory.all, "list"] as const,
  },
  medicalData: {
    all: ["medicalData"] as const,
    profile: () => [...queryKeys.medicalData.all, "profile"] as const,
  },
  phiAccessLog: {
    all: ["phiAccessLog"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.phiAccessLog.all, "list", filters] as const,
    stats: () => [...queryKeys.phiAccessLog.all, "stats"] as const,
  },
  auditLog: {
    all: ["auditLog"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.auditLog.all, "list", filters] as const,
  },
  webhookIssues: {
    all: ["webhookIssues"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.webhookIssues.all, "list", filters] as const,
    stats: (days?: number) =>
      [...queryKeys.webhookIssues.all, "stats", days] as const,
  },
  googleCalendar: {
    all: ["googleCalendar"] as const,
    status: (doctorId: string) =>
      [...queryKeys.googleCalendar.all, "status", doctorId] as const,
    patientStatus: (patientId: string) =>
      [...queryKeys.googleCalendar.all, "patientStatus", patientId] as const,
  },
} as const;

// Shared webhook utilities for service -> GitHub issue mapping
// Used by stripe-webhook, resend-webhook, twilio-webhook, daily-webhook

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type WebhookSource = "stripe" | "resend" | "twilio" | "daily";
export type IssuePriority = "P0" | "P1" | "P2";

export interface StoreServiceMappingParams {
  source: WebhookSource;
  sourceEventType: string;
  sourceEventId: string;
  sourceMetadata?: Record<string, unknown>;
  githubIssueNumber: number;
  githubIssueUrl: string;
  githubProjectItemId?: string | null;
  priority: IssuePriority;
  title: string;
  description?: string;
}

/**
 * Check if a service event has already been processed (dedup)
 */
export async function isDuplicateServiceEvent(
  supabase: ReturnType<typeof createClient>,
  source: WebhookSource,
  eventId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("service_github_issues")
    .select("id")
    .eq("source", source)
    .eq("source_event_id", eventId)
    .maybeSingle();

  if (error) {
    console.error("Error checking duplicate service event:", error);
    return false;
  }

  return !!data;
}

/**
 * Store a service -> GitHub issue mapping
 */
export async function storeServiceMapping(
  supabase: ReturnType<typeof createClient>,
  params: StoreServiceMappingParams,
): Promise<void> {
  const { error } = await supabase.from("service_github_issues").insert({
    source: params.source,
    source_event_type: params.sourceEventType,
    source_event_id: params.sourceEventId,
    source_metadata: params.sourceMetadata || {},
    github_issue_number: params.githubIssueNumber,
    github_issue_url: params.githubIssueUrl,
    github_project_item_id: params.githubProjectItemId || null,
    priority: params.priority,
    title: params.title,
    description: params.description || null,
  });

  if (error) {
    console.error("Error storing service mapping:", error);
  }
}

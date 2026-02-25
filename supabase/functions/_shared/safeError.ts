// Safe Error Response Utility for Edge Functions
// Prevents internal error details from leaking to clients (OWASP A09:2021)

/**
 * Create a safe error response that logs the real error server-side
 * but returns only a generic message to the client.
 *
 * @param error - The actual error (logged server-side only)
 * @param genericMsg - Safe message returned to the client
 * @param corsHeaders - CORS headers to include in the response
 * @param status - HTTP status code (default: 500)
 */
export function safeErrorResponse(
  error: unknown,
  genericMsg: string,
  corsHeaders: Record<string, string>,
  status = 500,
): Response {
  console.error(`[${genericMsg}]`, error);
  return new Response(JSON.stringify({ error: genericMsg }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

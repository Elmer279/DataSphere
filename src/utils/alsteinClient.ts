/**
 * Client-Side Service for communicating with the ALStein Orchestrator Agent (/api/chat)
 * Bridges WebApp in-app chat, voice, telegram, messenger, and educational supervision workflows.
 */

export interface ALSteinRequestOptions {
  channel?: 'webapp' | 'voice' | 'telegram_private' | 'telegram_group' | 'fb_messenger' | 'fb_page_post';
  role?: 'admin' | 'staff' | 'guest';
  contextData?: Record<string, any>;
}

export interface ALSteinResponse {
  success: boolean;
  reply: string;
  auditTrailId?: string;
  channel?: string;
  role?: string;
  modelUsed?: string;
  timestamp?: string;
  code?: string;
  error?: string;
  executionLog?: Array<{
    systemOrAgent: string;
    actionExecuted: string;
    outputIdOrStatus: string;
  }>;
}

/**
 * Send a prompt or command to ALStein Orchestrator via the relative '/api/chat' endpoint.
 * Throws an explicit Error on non-OK HTTP status or API failures so the UI can surface them honestly.
 */
export async function sendMessageToALStein(
  userPrompt: string,
  options: ALSteinRequestOptions = {}
): Promise<ALSteinResponse> {
  const {
    channel = 'webapp',
    role = 'admin',
    contextData
  } = options;

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      prompt: userPrompt,
      channel,
      role,
      contextData
    })
  });

  let data: ALSteinResponse | null = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data?.success || !data?.reply) {
    const message =
      data?.error ||
      `HTTP error ${response.status}: ${response.statusText || 'ALStein request failed'}`;
    const err = new Error(message) as Error & { code?: string; auditTrailId?: string; status?: number };
    err.code = data?.code;
    err.auditTrailId = data?.auditTrailId;
    err.status = response.status;
    throw err;
  }

  return data;
}

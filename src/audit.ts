import { CLIENT_ID } from './constants.js';

// Audit of EVERY tool call. The backend also writes an audit_log entry keyed
// to the agent token; this is a duplicate trail on stderr (stdout belongs to
// the MCP protocol and must stay clean). Never silent.
export function auditTool(
  tool: string,
  outcome: 'ok' | 'denied' | 'error',
  meta: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    agent: CLIENT_ID || 'unidentified',
    tool,
    outcome,
    ...meta,
  });
  process.stderr.write(`[audit] ${line}\n`);
}

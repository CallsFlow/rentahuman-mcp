// MCP server configuration from the environment. Identifying the requesting
// agent is mandatory: without client_id/api_key the server refuses to start.
export const BACKEND_URL = process.env.RENTAHUMAN_BACKEND_URL ?? 'http://localhost:3200';
export const CLIENT_ID = process.env.RENTAHUMAN_CLIENT_ID ?? '';
export const API_KEY = process.env.RENTAHUMAN_API_KEY ?? '';

// Per-agent rate limit. The abuse vector here is "any AI dispatches living
// people", so the window and the limits are deliberately conservative.
export const RL_WINDOW_MS = 60_000;
export const RL_MAX_WRITES = Number(process.env.RENTAHUMAN_RL_WRITES ?? 10); // create/assign/confirm
export const RL_MAX_READS = Number(process.env.RENTAHUMAN_RL_READS ?? 60); // search/status

export const CHARACTER_LIMIT = 25_000;
export const REQUEST_TIMEOUT_MS = 15_000;

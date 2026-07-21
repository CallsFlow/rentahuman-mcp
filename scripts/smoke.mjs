// Smoke test: starts the MCP server through the SDK stdio client and exercises
// all five tools plus the rate limiter against a running backend (:3200).
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const B = process.env.SMOKE_BASE ?? 'http://localhost:3200';
const j = (r) => r.json();

const reg = await fetch(`${B}/v1/agents/register`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    email: `mcp-smoke-${Date.now()}@test.local`,
    legal_name: 'Smoke Test LLC',
    jurisdiction: 'EE',
    responsible_person: 'Test Operator',
  }),
}).then(j);
console.log('agent registered:', reg.client_id, '| kyb:', reg.kyb_status);

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [new URL('../dist/index.js', import.meta.url).pathname],
  env: {
    ...process.env,
    RENTAHUMAN_BACKEND_URL: B,
    RENTAHUMAN_CLIENT_ID: reg.client_id,
    RENTAHUMAN_API_KEY: reg.api_key,
    RENTAHUMAN_RL_WRITES: '5',
  },
});
const client = new Client({ name: 'smoke', version: '1.0.0' });
await client.connect(transport);

const tools = await client.listTools();
console.log('1) tools:', tools.tools.map((t) => t.name).sort().join(','));

const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  const txt = r.content?.[0]?.text ?? '';
  return { isError: !!r.isError, txt, sc: r.structuredContent };
};

const c1 = await call('create_task', {
  title: 'Photograph a storefront',
  description: 'Come by and take two photos of the facade',
  purpose: 'Check whether the new coffee shop has opened, for our city guide',
  lat: 50.4501, lng: 30.5234, budget_usdc: 15, location_type: 'retail_store', requires_isolation: false, dynamic_location: false, night: false, cross_checkpoint: false,
});
console.log('2) create_task ok:', !c1.isError, '| status=', c1.sc?.status);
const taskId = c1.sc?.id;

const cNoPurpose = await call('create_task', {
  title: 'Do something', description: 'Come over and take a look',
  purpose: 'check', lat: 50.45, lng: 30.52, budget_usdc: 5, location_type: 'retail_store', requires_isolation: false, dynamic_location: false, night: false, cross_checkpoint: false,
});
console.log('2b) create_task without a purpose -> reject:', cNoPurpose.isError);

const c2 = await call('create_task', {
  title: 'Buy a weapon', description: 'pick up a gun',
  purpose: 'Needed for a lawful client purpose',
  lat: 50.45, lng: 30.52, budget_usdc: 99, location_type: 'retail_store', requires_isolation: false, dynamic_location: false, night: false, cross_checkpoint: false,
});
console.log('3) create_task weapons -> rejected:', c2.isError, '|', c2.txt.slice(0, 70));

const s = await call('search_tasks', { lat: 50.4501, lng: 30.5234, radius_m: 5000 });
const hasExactCoords = /"lat"|"lng"|"geom"/.test(s.txt);
console.log('4) search_tasks count=', s.sc?.count, '| leaks exact coords:', hasExactCoords);

// x402: a task must be funded by the requesting agent before anyone can be
// dispatched (money into the split contract first, work second). Funding is a
// plain REST step, not an MCP tool — the agent pays, the server never holds it.
const agentToken = await fetch(`${B}/v1/auth/token`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ client_id: reg.client_id, api_key: reg.api_key }),
}).then(j).then((x) => x.access_token);
const fund = (headers) => fetch(`${B}/v1/tasks/${taskId}/fund`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${agentToken}`, ...headers },
});
const req402 = await fund({}).then(j);
const acc = req402.accepts?.[0];
const xPayment = Buffer.from(JSON.stringify({
  x402Version: 1, scheme: acc?.scheme, network: acc?.network,
  payload: {
    asset: acc?.asset, payTo: acc?.payTo, amount: acc?.maxAmountRequired,
    from: '0xAGENTwalletSIM0000000000000000000000000001', signature: 'sim-eip3009-sig',
  },
})).toString('base64');
const funded = await fund({ 'x-payment': xPayment }).then(j);
console.log('4b) task funded (x402, simulated):', funded.funded === true);

const a = await call('assign_task', { task_id: taskId });
console.log('5) assign_task:', !a.isError, '| status=', a.sc?.status);

const cf = await call('confirm_task', { task_id: taskId });
console.log('6) confirm_task:', !cf.isError, '| split.simulated=', cf.sc?.split?.simulated,
  '| executor=', cf.sc?.split?.executor_usdc, 'fee=', cf.sc?.split?.fee_usdc);

const st = await call('get_task_status', { task_id: taskId });
console.log('7) get_task_status:', st.sc?.status);

let rlHit = false;
for (let i = 0; i < 8; i++) {
  const r = await call('create_task', {
    title: `rl test ${i}`, description: 'flood',
    purpose: 'Load test for the agent rate limiter',
    lat: 50.45, lng: 30.52, budget_usdc: 1,
    location_type: 'retail_store', requires_isolation: false,
    dynamic_location: false, night: false, cross_checkpoint: false,
  });
  if (r.isError && /Rate limit/.test(r.txt)) { rlHit = true; break; }
}
console.log('8) rate-limit triggers on write flood:', rlHit);

await client.close();
console.log('SMOKE DONE');
process.exit(0);

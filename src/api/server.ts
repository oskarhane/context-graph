import { traceQueries, type TraceQueryParams } from './queries.ts';
import { verifyTrace } from '../trace/verify.ts';
import { traceReplay } from '../trace/replay.ts';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

// Parse query params from URL
function parseQueryParams(url: URL): TraceQueryParams {
  const params: TraceQueryParams = {};

  const agent_id = url.searchParams.get('agent_id');
  if (agent_id) params.agent_id = agent_id;

  const decision_type = url.searchParams.get('decision_type');
  if (decision_type) params.decision_type = decision_type;

  const date_from = url.searchParams.get('date_from');
  if (date_from) params.date_from = date_from;

  const date_to = url.searchParams.get('date_to');
  if (date_to) params.date_to = date_to;

  const limit = url.searchParams.get('limit');
  if (limit) params.limit = parseInt(limit);

  return params;
}

// Create JSON response helper
function jsonResponse(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

// Start the server
export function startServer() {
  const server = Bun.serve({
    port: PORT,
    fetch: async (req) => {
      const url = new URL(req.url);
      const path = url.pathname;

      // GET /traces - Get all traces with optional filtering
      if (path === '/traces' && req.method === 'GET') {
        try {
          const params = parseQueryParams(url);
          const traces = await traceQueries.getAllTraces(params);
          return jsonResponse(traces);
        } catch (error) {
          console.error('Error fetching traces:', error);
          return jsonResponse({ error: 'Failed to fetch traces' }, 500);
        }
      }

      // POST /traces/:id/replay - Replay a trace
      if (path.match(/^\/traces\/[^/]+\/replay$/) && req.method === 'POST') {
        const trace_id = path.split('/')[2];
        if (!trace_id) {
          return jsonResponse({ error: 'Trace ID required' }, 400);
        }

        try {
          const replayResult = await traceReplay.replay(trace_id);
          if (!replayResult) {
            return jsonResponse({ error: 'Trace not found' }, 404);
          }
          return jsonResponse(replayResult);
        } catch (error) {
          console.error('Error replaying trace:', error);
          return jsonResponse({ error: 'Failed to replay trace' }, 500);
        }
      }

      // GET /traces/:id/verify - Verify trace hash integrity
      if (path.match(/^\/traces\/[^/]+\/verify$/) && req.method === 'GET') {
        const trace_id = path.split('/')[2];
        if (!trace_id) {
          return jsonResponse({ error: 'Trace ID required' }, 400);
        }

        try {
          const verification = await verifyTrace(trace_id);
          if (!verification) {
            return jsonResponse({ error: 'Trace not found' }, 404);
          }
          return jsonResponse(verification);
        } catch (error) {
          console.error('Error verifying trace:', error);
          return jsonResponse({ error: 'Failed to verify trace' }, 500);
        }
      }

      // GET /traces/:id - Get single trace by ID
      if (path.startsWith('/traces/') && req.method === 'GET') {
        const trace_id = path.split('/')[2];
        if (!trace_id) {
          return jsonResponse({ error: 'Trace ID required' }, 400);
        }

        try {
          const trace = await traceQueries.getTraceById(trace_id);
          if (!trace) {
            return jsonResponse({ error: 'Trace not found' }, 404);
          }
          return jsonResponse(trace);
        } catch (error) {
          console.error('Error fetching trace:', error);
          return jsonResponse({ error: 'Failed to fetch trace' }, 500);
        }
      }

      // GET /agents/:id/traces - Get all traces for an agent
      if (path.match(/^\/agents\/[^/]+\/traces$/) && req.method === 'GET') {
        const agent_id = path.split('/')[2];
        if (!agent_id) {
          return jsonResponse({ error: 'Agent ID required' }, 400);
        }

        try {
          const limit = parseInt(url.searchParams.get('limit') || '100');
          const traces = await traceQueries.getAgentTraces(agent_id, limit);
          return jsonResponse(traces);
        } catch (error) {
          console.error('Error fetching agent traces:', error);
          return jsonResponse({ error: 'Failed to fetch agent traces' }, 500);
        }
      }

      // GET /audit - Serve audit trail viewer UI
      if (path === '/audit' && req.method === 'GET') {
        try {
          const file = Bun.file(new URL('./audit.html', import.meta.url));
          return new Response(file, {
            headers: {
              'Content-Type': 'text/html',
            },
          });
        } catch (error) {
          console.error('Error serving audit UI:', error);
          return jsonResponse({ error: 'Failed to load audit UI' }, 500);
        }
      }

      // Health check
      if (path === '/health' && req.method === 'GET') {
        return jsonResponse({ status: 'ok' });
      }

      // 404 for all other routes
      return jsonResponse({ error: 'Not found' }, 404);
    },
  });

  console.log(`API server running on http://localhost:${server.port}`);
  return server;
}

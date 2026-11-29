// mcp/index.ts
// MCP stdio server for Dependency Graveyard.
// Exposes two tools: exhume_dependencies and autopsy.
//
// Protocol: JSON-RPC 2.0 over stdio (MCP spec).
// Each message is a newline-delimited JSON object.
// Node 18+ global fetch is used as the Fetcher.
//
// Module boundary: imports only from src/core; never from src/ui.

import * as readline from 'node:readline';
import { EXHUME_TOOL_SCHEMA, runExhume } from './tools/exhume.ts';
import { AUTOPSY_TOOL_SCHEMA, runAutopsy } from './tools/autopsy.ts';
import type { Fetcher } from '../src/core/types.ts';

// Use Node 18+ built-in fetch as the Fetcher injected into core functions.
// Node 18+ global fetch matches the Fetcher signature.
const fetcher: Fetcher = (url, init) => fetch(url, init);

// ---------------------------------------------------------------------------
// JSON-RPC 2.0 types
// ---------------------------------------------------------------------------

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: string | number | null;
  method: string;
  params?: unknown;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

// ---------------------------------------------------------------------------
// MCP protocol handlers
// ---------------------------------------------------------------------------

function makeResponse(id: string | number | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, result };
}

function makeError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown
): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message, data } };
}

async function handleRequest(req: JsonRpcRequest): Promise<JsonRpcResponse> {
  const { id, method, params } = req;
  const args = (params != null && typeof params === 'object' && !Array.isArray(params)
    ? params
    : {}) as Record<string, unknown>;

  switch (method) {
    case 'initialize': {
      return makeResponse(id, {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: {
          name: 'dependency-graveyard',
          version: '0.1.0',
        },
      });
    }

    case 'notifications/initialized': {
      // No response needed for notifications
      return makeResponse(id, null);
    }

    case 'tools/list': {
      return makeResponse(id, {
        tools: [EXHUME_TOOL_SCHEMA, AUTOPSY_TOOL_SCHEMA],
      });
    }

    case 'tools/call': {
      const toolName = args['name'];
      const toolArgs = (
        args['arguments'] != null &&
        typeof args['arguments'] === 'object' &&
        !Array.isArray(args['arguments'])
          ? args['arguments']
          : {}
      ) as Record<string, unknown>;

      if (toolName === 'exhume_dependencies') {
        try {
          const result = await runExhume(toolArgs, fetcher);
          return makeResponse(id, result);
        } catch (err) {
          return makeError(
            id,
            -32603,
            'Internal error running exhume_dependencies',
            err instanceof Error ? err.message : String(err)
          );
        }
      }

      if (toolName === 'autopsy') {
        try {
          const result = await runAutopsy(toolArgs, fetcher);
          return makeResponse(id, result);
        } catch (err) {
          return makeError(
            id,
            -32603,
            'Internal error running autopsy',
            err instanceof Error ? err.message : String(err)
          );
        }
      }

      return makeError(id, -32601, `Unknown tool: ${String(toolName)}`);
    }

    default:
      return makeError(id, -32601, `Method not found: ${method}`);
  }
}

// ---------------------------------------------------------------------------
// stdio transport
// ---------------------------------------------------------------------------

const rl = readline.createInterface({
  input: process.stdin,
  terminal: false,
});

rl.on('line', async (line: string) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let req: JsonRpcRequest;
  try {
    req = JSON.parse(trimmed) as JsonRpcRequest;
  } catch {
    const errResp = makeError(null, -32700, 'Parse error');
    process.stdout.write(JSON.stringify(errResp) + '\n');
    return;
  }

  // Notifications (no id) don't get a response
  if (req.id === undefined || req.id === null) {
    // Handle state-changing notifications silently
    return;
  }

  const response = await handleRequest(req);
  process.stdout.write(JSON.stringify(response) + '\n');
});

rl.on('close', () => {
  process.exit(0);
});

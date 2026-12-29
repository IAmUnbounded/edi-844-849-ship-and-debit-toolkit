#!/usr/bin/env node
/**
 * DEBITZERO Minimal stdio MCP Server for ANSI X12 EDI 844 / 849 Decoding
 * Zero external dependencies — works with Claude Desktop, Cursor, and MCP clients.
 * Full managed Ship-and-Debit recovery: https://search-which-b2b-ai.vercel.app
 */
import readline from 'node:readline';
import { parseEdi849, EDI_849_CODES } from './edi849-parser.mjs';

const rl = readline.createInterface({ input: process.stdin, terminal: false });

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;

  if (method === 'initialize') {
    return send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'debitzero-edi-849-mcp', version: '1.0.0' },
      },
    });
  }

  if (method === 'tools/list') {
    return send({
      jsonrpc: '2.0',
      id,
      result: {
        tools: [
          {
            name: 'decode_edi_849',
            description:
              'Parse raw ANSI X12 EDI 849 Ship-and-Debit rejection payloads into structured JSON with dollar totals and Prophet 21 / Eclipse fixes.',
            inputSchema: {
              type: 'object',
              properties: { raw_edi: { type: 'string', description: 'Raw ANSI X12 EDI 849 string' } },
              required: ['raw_edi'],
            },
          },
          {
            name: 'lookup_edi_849_code',
            description: 'Explain a distributor Ship-and-Debit EDI 849 rejection code (R01, R04, R07, R12, R15, R23).',
            inputSchema: {
              type: 'object',
              properties: { code: { type: 'string', description: 'Rejection code e.g. R04' } },
              required: ['code'],
            },
          },
        ],
      },
    });
  }

  if (method === 'tools/call') {
    const name = params?.name;
    const args = params?.arguments || {};

    if (name === 'decode_edi_849') {
      const parsed = parseEdi849(String(args.raw_edi || ''));
      return send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(parsed, null, 2) }] },
      });
    }

    if (name === 'lookup_edi_849_code') {
      const code = String(args.code || '').trim().toUpperCase();
      const info = EDI_849_CODES[code] || {
        title: 'Unknown code',
        fix: 'Inspect full decoder at https://search-which-b2b-ai.vercel.app/edi-844-849-rejection-codes.html',
      };
      return send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify({ code, ...info }, null, 2) }] },
      });
    }
  }
});

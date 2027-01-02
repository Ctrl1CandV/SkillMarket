import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { BridgeClient, parseConversationTarget } from "../src/transport/bridge-client.js";
import { mapTierToBridgeModel } from "../src/transport/schema-mapper.js";

const servers: http.Server[] = [];

async function startMockBridge(
  token: string,
  handler: (
    rpc: { id: number | string; method: string; params?: Record<string, unknown> },
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ) => void,
): Promise<{ port: number; close: () => Promise<void> }> {
  const srv = http.createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (c) => (body += c));
    req.once("end", () => {
      const parsed = JSON.parse(body);
      handler(parsed, req, res);
    });
  });
  await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", resolve));
  servers.push(srv);
  const port = (srv.address() as AddressInfo).port;
  return {
    port,
    close: () => new Promise<void>((resolve) => srv.close(() => resolve())),
  };
}

function mcpText(payload: Record<string, unknown>) {
  return { content: [{ type: "text", text: JSON.stringify(payload) }] };
}

afterEach(async () => {
  while (servers.length > 0) {
    const s = servers.pop()!;
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
});

describe("transport: schema-mapper & BridgeClient against loopback MCP daemon", () => {
  it("maps tiers against live model catalog (including descriptive Gemini Web labels) and falls back cleanly", () => {
    const live = [
      { label: "Hydrogen", description: "Everyday help" },
      { label: "Neon", description: "Deeper analysis" },
      { label: "Carbon", description: "Code & complex work" },
    ];
    expect(mapTierToBridgeModel("carbon", live)).toEqual({
      model: "Carbon",
      matchedFromLiveCatalog: true,
      catalogLabel: "Carbon",
    });
    expect(mapTierToBridgeModel("neon", live)).toEqual({
      model: "Neon",
      matchedFromLiveCatalog: true,
      catalogLabel: "Neon",
    });

    const descriptiveLive = [
      { label: "Everyday help", description: "Helium" },
      { label: "Deeper analysis", description: "Neon" },
      { label: "Code & complex work", description: "Carbon" },
    ];
    expect(mapTierToBridgeModel("helium", descriptiveLive)).toEqual({
      model: "Hydrogen",
      matchedFromLiveCatalog: true,
      catalogLabel: "Everyday help",
    });
    expect(mapTierToBridgeModel("helium", descriptiveLive, undefined, { domMode: true })).toEqual({
      model: "Helium",
      matchedFromLiveCatalog: true,
      catalogLabel: "Everyday help",
    });
    expect(mapTierToBridgeModel("helium", [], "Helium")).toEqual({
      model: "Hydrogen",
      matchedFromLiveCatalog: false,
    });
    expect(mapTierToBridgeModel("carbon", descriptiveLive)).toEqual({
      model: "Carbon",
      matchedFromLiveCatalog: true,
      catalogLabel: "Code & complex work",
    });
    expect(mapTierToBridgeModel("neon", descriptiveLive)).toEqual({
      model: "Neon",
      matchedFromLiveCatalog: true,
      catalogLabel: "Deeper analysis",
    });
    expect(mapTierToBridgeModel("carbon", [])).toEqual({
      model: "Carbon",
      matchedFromLiveCatalog: false,
    });
  });

  it("automatically waits for Chrome extension reconnect when initially offline", async () => {
    const token = "reconnect-token-0123456789abcdef0123456789abcdef";
    let statusChecks = 0;

    const { port } = await startMockBridge(token, (rpc, _req, res) => {
      if (rpc.method === "tools/list") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: rpc.id,
            result: {
              tools: [
                { name: "gemini_status" },
                { name: "gemini_list_models" },
                { name: "gemini_ask" },
              ],
            },
          }),
        );
        return;
      }

      if (rpc.method === "tools/call") {
        const params = rpc.params as { name: string; arguments: Record<string, unknown> };
        if (params.name === "gemini_status") {
          statusChecks += 1;
          const connected = statusChecks >= 2;
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: rpc.id,
              result: mcpText({
                ok: connected,
                ready: connected,
                zeroTabReady: connected,
                diagnostics: { extensionConnected: connected },
                session: { status: connected ? "ready" : "disconnected" },
              }),
            }),
          );
          return;
        }
        if (params.name === "gemini_list_models") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: rpc.id,
              result: mcpText({ ok: true, currentModel: "Neon", models: [] }),
            }),
          );
          return;
        }
        if (params.name === "gemini_ask") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: rpc.id,
              result: mcpText({
                ok: true,
                job: {
                  jobId: "job-reconnect-ok",
                  status: "completed",
                  requestedModel: params.arguments.model,
                  conversationId: "conv-reconn",
                  session: { status: "ready", currentModel: "Neon High" },
                  response: { markdown: "Recovered seamlessly!", truncated: false, totalChars: 21 },
                },
              }),
            }),
          );
          return;
        }
      }
      res.writeHead(404);
      res.end();
    });

    const client = new BridgeClient({
      port,
      token,
      autoStartDaemon: false,
      extensionReconnectWaitMs: 5_000,
      heartbeatIntervalMs: 0,
    });
    try {
      const stages: string[] = [];
      const res = await client.askAndWait({
        prompt: "hi",
        tier: "neon",
        onProgress: (ev) => stages.push(ev.stage),
      });
      expect(res.ok).toBe(true);
      expect(res.markdown).toBe("Recovered seamlessly!");
      expect(statusChecks).toBeGreaterThanOrEqual(2);
    } finally {
      client.dispose();
    }
  });

  it("handles capability probing, async Deep Research auto-confirm plan, polling, and SSE progress", async () => {
    const token = "test-bridge-token-0123456789abcdef0123456789abcdef";
    const observedCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
    let pollStep = 0;

    const { port } = await startMockBridge(token, (rpc, req, res) => {
      if (rpc.method === "tools/list") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: rpc.id,
            result: {
              tools: [
                { name: "gemini_status" },
                { name: "gemini_list_models" },
                { name: "gemini_list_notebooks" },
                { name: "gemini_ask" },
                { name: "gemini_poll" },
                { name: "gemini_sessions" },
              ],
            },
          }),
        );
        return;
      }

      if (rpc.method === "tools/call") {
        const params = rpc.params as { name: string; arguments: Record<string, unknown> };
        observedCalls.push({ name: params.name, args: params.arguments });

        if (params.name === "gemini_status") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: rpc.id,
              result: mcpText({
                ok: true,
                ready: true,
                zeroTabReady: true,
                diagnostics: { extensionConnected: true },
                session: { status: "ready", currentModel: "Carbon" },
              }),
            }),
          );
          return;
        }

        if (params.name === "gemini_list_models") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: rpc.id,
              result: mcpText({
                ok: true,
                currentModel: "Carbon",
                models: [
                  { label: "Neon", description: "Deeper analysis", selected: false },
                  { label: "Carbon", description: "Code & complex work", selected: true },
                ],
              }),
            }),
          );
          return;
        }

        if (params.name === "gemini_ask") {
          // Simulate SSE progress notification followed by async handoff awaiting plan confirmation
          if (req.headers["x-gemini-stream-progress"] === "1") {
            res.writeHead(200, { "Content-Type": "text/event-stream" });
            res.write(
              `data: ${JSON.stringify({
                jsonrpc: "2.0",
                method: "notifications/progress",
                params: { message: "Gemini planning research..." },
              })}\n\n`,
            );
            res.end(
              `data: ${JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: mcpText({
                  ok: true,
                  handedOffToAsync: true,
                  job: {
                    jobId: "job-dr-1",
                    status: "awaiting_research_plan",
                    phase: "awaiting_research_plan",
                    requestedModel: params.model,
                    conversationId: "conv-123",
                    session: { status: "awaiting_research_plan", currentModel: "Carbon" },
                  },
                }),
              })}\n\n`,
            );
            return;
          }
        }

        if (params.name === "gemini_poll") {
          pollStep += 1;
          res.writeHead(200, { "Content-Type": "application/json" });
          if (pollStep === 1) {
            expect(params.arguments.action).toBe("confirm_research_plan");
            res.end(
              JSON.stringify({
                jsonrpc: "2.0",
                id: rpc.id,
                result: mcpText({
                  ok: true,
                  job: {
                    jobId: "job-dr-1",
                    status: "running",
                    phase: "cloud_researching",
                    conversationId: "conv-123",
                    session: { status: "generating", currentModel: "Carbon" },
                  },
                }),
              }),
            );
            return;
          }
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: rpc.id,
              result: mcpText({
                ok: true,
                job: {
                  jobId: "job-dr-1",
                  status: "completed",
                  phase: "completed",
                  requestedModel: "Carbon",
                  conversationId: "conv-123",
                  session: { status: "ready", currentModel: "Carbon" },
                  response: {
                    markdown: "# Research Done\n\nAll verified findings.",
                    truncated: false,
                    totalChars: 39,
                    sources: [{ title: "Official Docs", url: "https://example.dev/docs" }],
                  },
                },
              }),
            }),
          );
          return;
        }
      }

      res.writeHead(404);
      res.end();
    });

    const client = new BridgeClient({
      port,
      token,
      autoStartDaemon: false,
      pollWaitMs: 1_000,
      heartbeatIntervalMs: 0,
    });

    try {
      const caps = await client.probeCapabilities({ forceRefresh: true });
      expect(caps.reachable).toBe(true);
      expect(caps.extensionConnected).toBe(true);
      expect(caps.supportsNotebookList).toBe(true);
      expect(caps.models.length).toBe(2);

      const progressEvents: string[] = [];
      const result = await client.askAndWait({
        prompt: "Research X",
        tier: "carbon",
        feature: "deep_research",
        researchPlanAction: "auto_confirm",
        includeSources: true,
        onProgress: (ev) => progressEvents.push(ev.stage),
      });

      expect(result.ok).toBe(true);
      expect(result.researchPlanConfirmed).toBe(true);
      expect(result.markdown).toContain("Research Done");
      expect(result.sources).toHaveLength(1);
      expect(result.conversationId).toBe("conv-123");
      expect(progressEvents).toContain("streaming");
      expect(progressEvents).toContain("confirming_plan");
      // Verify Turn 1 sent researchPlanAction="pause" on wire to bypass upstream silent reroute
      const askCall = observedCalls.find((c) => c.name === "gemini_ask");
      expect(askCall?.args.feature).toBe("deep_research");
      expect(askCall?.args.researchPlanAction).toBe("pause");
      expect(observedCalls.filter((c) => c.name === "gemini_poll")).toHaveLength(2);
    } finally {
      client.dispose();
    }
  });

  it("coalesces concurrent ensureDaemonRunning() calls without double-spawning", async () => {
    const token = "coalesce-token-0123456789abcdef0123456789abcdef";
    const { port } = await startMockBridge(token, (_rpc, _req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }));
    });

    const client = new BridgeClient({
      port,
      token,
      autoStartDaemon: false,
      heartbeatIntervalMs: 0,
    });
    try {
      const [a, b, c] = await Promise.all([
        client.ensureDaemonRunning(),
        client.ensureDaemonRunning(),
        client.ensureDaemonRunning(),
      ]);
      expect(a.running).toBe(true);
      expect(b.running).toBe(true);
      expect(c.running).toBe(true);
      expect(a.startedByGuh).toBe(false);
    } finally {
      client.dispose();
    }
  });

  it("parses raw IDs, c_-prefixed IDs, and multi-account Gemini conversation URLs cleanly", () => {
    expect(parseConversationTarget("abc12345def")).toEqual({ conversationId: "abc12345def" });
    expect(parseConversationTarget("c_abc12345def")).toEqual({ conversationId: "abc12345def" });
    expect(
      parseConversationTarget("https://gemini.google.com/app/9f8e7d6c5b4a?hl=zh"),
    ).toEqual({ conversationId: "9f8e7d6c5b4a" });
    expect(
      parseConversationTarget("https://gemini.google.com/u/2/app/c_9f8e7d6c5b4a#turn-3"),
    ).toEqual({ conversationId: "9f8e7d6c5b4a", authUser: "2" });
    expect(parseConversationTarget("/u/1/app/1234abcd")).toEqual({
      conversationId: "1234abcd",
      authUser: "1",
    });
    expect(() => parseConversationTarget("   ")).toThrow(/non-empty/i);
    expect(() => parseConversationTarget("https://example.com/not-gemini")).toThrow(
      /Invalid conversationId/i,
    );
  });
});

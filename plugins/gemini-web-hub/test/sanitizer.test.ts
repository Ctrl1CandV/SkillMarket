import { describe, expect, it } from "vitest";
import { isSensitivePath, REDACTED_MARKER, sanitizeText } from "../src/core/sanitizer.js";

describe("sanitizer: sensitive path detection", () => {
  it("blocks high-risk secret filenames and directories", () => {
    const blocked = [
      ".env",
      ".env.local",
      "config/.env.production",
      "certs/server.pem",
      "keys/private.key",
      ".ssh/id_rsa",
      "id_ed25519",
      "gcp/service-account-prod.json",
      "credentials.json",
      "secrets.yaml",
      "bridge.json",
      "extension/local-config.json",
      ".aws/credentials",
    ];
    for (const p of blocked) {
      const res = isSensitivePath(p);
      expect(res.blocked, `Expected ${p} to be blocked`).toBe(true);
    }
  });

  it("allows safe templates and normal source files", () => {
    const allowed = [
      ".env.example",
      ".env.sample",
      "src/core/sanitizer.ts",
      "package.json",
      "README.md",
      "docs/architecture.md",
    ];
    for (const p of allowed) {
      const res = isSensitivePath(p);
      expect(res.blocked, `Expected ${p} to be allowed`).toBe(false);
    }
  });
});

describe("sanitizer: DLP secret redaction", () => {
  it("redacts API keys, tokens, JWTs, DB passwords, and PEM private keys", () => {
    const sample = [
      "GOOGLE_KEY=AIzaSyA1234567890abcdefghijklmnopqrstuvw",
      "OPENAI=sk-proj-abcdefghijklmnopqrstuvwxyz1234567890",
      "ANTHROPIC=sk-ant-api03-abcdefghijklmnopqrstuvwxyz1234567890",
      "GITHUB=ghp_1234567890abcdefghijklmnopqrstuvwxyz1234",
      "AWS=AKIAIOSFODNN7EXAMPLE",
      "JWT=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
      "Authorization: Bearer super_secret_token_value_1234567890",
      "DATABASE_URL=postgres://admin:S3cr3tP4ss!@db.internal:5432/prod",
      'const client_secret = "my_very_real_secret_value_999";',
      "-----BEGIN RSA PRIVATE KEY-----",
      "MIIEowIBAAKCAQEAtestfakekeydata",
      "-----END RSA PRIVATE KEY-----",
    ].join("\n");

    const res = sanitizeText(sample);
    expect(res.redactions.totalRedactions).toBeGreaterThanOrEqual(10);
    expect(res.content).not.toContain("AIzaSyA1234567890");
    expect(res.content).not.toContain("sk-proj-abcdef");
    expect(res.content).not.toContain("sk-ant-api03");
    expect(res.content).not.toContain("ghp_1234567890");
    expect(res.content).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(res.content).not.toContain("dozjgNryP4J3jVmNHl0w5N");
    expect(res.content).not.toContain("super_secret_token_value");
    expect(res.content).not.toContain("S3cr3tP4ss!");
    expect(res.content).not.toContain("my_very_real_secret_value_999");
    expect(res.content).not.toContain("MIIEowIBAAKCAQEA");
    expect(res.content).toContain(`postgres://admin:${REDACTED_MARKER}@db.internal:5432/prod`);
  });

  it("preserves safe placeholders and environment variable references", () => {
    const safe = [
      "api_key = process.env.MY_API_KEY",
      "password = ${DB_PASSWORD}",
      'client_secret: "<YOUR_CLIENT_SECRET>"',
      "token = changeme",
    ].join("\n");

    const res = sanitizeText(safe);
    expect(res.redactions.totalRedactions).toBe(0);
    expect(res.content).toBe(safe);
  });

  it("does not double-redact API_KEY assigned to a Google/OpenAI key", () => {
    const line = 'const API_KEY = "AIzaSyD000111222333444555666777888999aaaa";';
    const res = sanitizeText(line);
    expect(res.redactions.totalRedactions).toBe(1);
    expect(res.content).toBe(`const API_KEY = "${REDACTED_MARKER}";`);
    expect(res.content).not.toContain("]]");
  });
});

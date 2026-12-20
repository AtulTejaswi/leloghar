import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import proxy from "@/proxy";
import { GET as healthGET } from "@/app/api/health/route";
import { buildHealth, checkDatabase } from "@/server/health";
import { sendAlert } from "@/lib/monitoring";

describe("health endpoint", () => {
  it("returns ok when the database answers", async () => {
    const response = await healthGET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as {
      status: string;
      service: string;
      checks: { database: { status: string; latencyMs: number } };
    };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("leloghar");
    expect(body.checks.database.status).toBe("ok");
    expect(body.checks.database.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("returns 503 with no error details when the database check fails", async () => {
    const failed = await checkDatabase(
      () => Promise.reject(new Error("postgres://user:secret@host/db")),
      100,
    );
    expect(failed.status).toBe("fail");
    const result = buildHealth(failed);
    expect(result.statusCode).toBe(503);
    expect(result.body.status).toBe("error");
    expect(JSON.stringify(result.body)).not.toContain("secret");
    expect(JSON.stringify(result.body)).not.toContain("postgres://");
  });

  it("fails the check when the database query hangs", async () => {
    const result = await checkDatabase(() => new Promise(() => {}), 25);
    expect(result.status).toBe("fail");
  });
});

describe("request ids", () => {
  it("adds x-request-id to a public response", () => {
    const response = proxy(new NextRequest("http://localhost/search"));
    const id = response.headers.get("x-request-id");
    expect(id).toBeTruthy();
    expect(id).toMatch(/^[A-Za-z0-9._-]{8,128}$/);
  });

  it("keeps a valid incoming id and replaces a bad one", () => {
    const kept = proxy(
      new NextRequest("http://localhost/api/health", {
        headers: { "x-request-id": "req-12345678" },
      }),
    );
    expect(kept.headers.get("x-request-id")).toBe("req-12345678");

    const replaced = proxy(
      new NextRequest("http://localhost/api/health", {
        headers: { "x-request-id": "short" },
      }),
    );
    expect(replaced.headers.get("x-request-id")).not.toBe("short");
    expect(replaced.headers.get("x-request-id")).toMatch(/^[A-Za-z0-9._-]{8,128}$/);
  });

  it("keeps the login redirect for a protected page and adds an id", () => {
    const response = proxy(new NextRequest("http://localhost/account/profile"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login?next=%2Faccount%2Fprofile");
    expect(response.headers.get("x-request-id")).toBeTruthy();
  });
});

describe("error alerts", () => {
  it("posts one alert and suppresses an immediate repeat", async () => {
    const fetchMock = vi.fn<
      (url: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async () => new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const previous = process.env.ALERT_WEBHOOK_URL;
    process.env.ALERT_WEBHOOK_URL = "https://alerts.example/hook";
    const message = `test alert ${Date.now()}-${Math.random()}`;

    try {
      expect(await sendAlert("test", message, { status: 503 })).toBe(true);
      expect(await sendAlert("test", message, { status: 503 })).toBe(false);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const init = fetchMock.mock.calls[0]?.[1];
      expect(init?.method).toBe("POST");
      const body = JSON.parse(String(init?.body)) as {
        text: string;
        kind: string;
        status: number;
      };
      expect(body.kind).toBe("test");
      expect(body.status).toBe(503);
      expect(body.text).toContain(message);
    } finally {
      if (previous === undefined) delete process.env.ALERT_WEBHOOK_URL;
      else process.env.ALERT_WEBHOOK_URL = previous;
      vi.unstubAllGlobals();
    }
  });
});

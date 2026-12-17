import assert from "node:assert/strict";
import test, { after, beforeEach } from "node:test";

import {
  backendRequestHeaders,
  bffMaxBodyBytes,
  clearSessionCookies,
  DEFAULT_BFF_MAX_BODY_BYTES,
  isSameOrigin,
  readLimitedBody,
  secureCookies,
  setSessionCookies,
} from "../lib/bff.ts";

const SITE = "https://samservicesgroup.example";

function request(method, headers = {}) {
  return new Request(`${SITE}/api/auth/login`, { method, headers });
}

function createCookieStore() {
  const entries = new Map();
  return {
    entries,
    set(name, value, options) {
      entries.set(name, { value, options });
    },
    delete(name) {
      entries.delete(name);
    },
  };
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = SITE;
  delete process.env.NODE_ENV;
  delete process.env.COOKIE_SECURE;
  delete process.env.BFF_ALLOW_INSECURE_LOCALHOST;
});

after(() => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NODE_ENV;
  delete process.env.COOKIE_SECURE;
  delete process.env.BFF_ALLOW_INSECURE_LOCALHOST;
});

test("accepts a same-origin POST", () => {
  assert.equal(
    isSameOrigin(
      request("POST", {
        origin: SITE,
        "sec-fetch-site": "same-origin",
      }),
    ),
    true,
  );
});

test("rejects a foreign Origin POST", () => {
  assert.equal(
    isSameOrigin(
      request("POST", {
        origin: "https://attacker.example",
        "sec-fetch-site": "cross-site",
      }),
    ),
    false,
  );
});

test("rejects a missing Origin POST", () => {
  assert.equal(isSameOrigin(request("POST")), false);
});

test("rejects an invalid Origin POST", () => {
  assert.equal(isSameOrigin(request("POST", { origin: "not-a-url" })), false);
  assert.equal(isSameOrigin(request("POST", { origin: "null" })), false);
});

test("rejects cross-site Fetch Metadata even with a valid Origin", () => {
  assert.equal(
    isSameOrigin(
      request("POST", {
        origin: SITE,
        "sec-fetch-site": "cross-site",
      }),
    ),
    false,
  );
  assert.equal(
    isSameOrigin(
      request("POST", {
        origin: SITE,
        "sec-fetch-site": "same-site",
      }),
    ),
    false,
  );
});

test("allows safe GET requests without an Origin header", () => {
  assert.equal(isSameOrigin(request("GET")), true);
  assert.equal(isSameOrigin(request("HEAD")), true);
});

test("still validates a supplied Origin on GET requests", () => {
  assert.equal(
    isSameOrigin(request("GET", { origin: "https://attacker.example" })),
    false,
  );
});

test("protects login, logout, and admin mutations", () => {
  assert.equal(
    isSameOrigin(
      request("POST", { origin: "https://attacker.example" }),
    ),
    false,
  );
  assert.equal(
    isSameOrigin(
      request("PATCH", { origin: "https://attacker.example" }),
    ),
    false,
  );
  assert.equal(
    isSameOrigin(request("DELETE", { origin: SITE }),),
    true,
  );
});

test("fails closed in production when the site origin is not configured", () => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NODE_ENV = "production";
  try {
    assert.equal(
      isSameOrigin(request("POST", { origin: "https://samservicesgroup.example" })),
      false,
    );
  } finally {
    delete process.env.NODE_ENV;
  }
});

test("uses the request host in development when no site URL is configured", () => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NODE_ENV = "development";
  try {
    const local = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
      },
    });
    assert.equal(isSameOrigin(local), true);
  } finally {
    delete process.env.NODE_ENV;
  }
});

test("uses forwarded host and protocol behind a reverse proxy", () => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NODE_ENV = "development";
  try {
    const proxied = new Request("http://backend:3000/api/auth/login", {
      method: "POST",
      headers: {
        origin: SITE,
        host: "backend:3000",
        "x-forwarded-host": "samservicesgroup.example",
        "x-forwarded-proto": "https",
      },
    });
    assert.equal(isSameOrigin(proxied), true);
  } finally {
    delete process.env.NODE_ENV;
  }
});

test("defaults to Secure cookies for https and production deployments", () => {
  assert.equal(secureCookies(), true);

  delete process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NODE_ENV = "production";
  assert.equal(secureCookies(), true);

  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
  process.env.NODE_ENV = "development";
  assert.equal(secureCookies(), false);
});

test("ignores an insecure cookie override in production", () => {
  process.env.COOKIE_SECURE = "false";
  process.env.NODE_ENV = "production";
  assert.equal(secureCookies(), true);

  process.env.COOKIE_SECURE = "true";
  assert.equal(secureCookies(), true);
});

test("session cookies are HttpOnly, SameSite=Lax, and Secure", () => {
  process.env.NODE_ENV = "production";
  const store = createCookieStore();

  setSessionCookies(store, "access.token.value", "refresh.token.value", {
    email: "dispatcher@example.com",
  });

  assert.equal(store.entries.size, 3);
  assert.deepEqual(
    [...store.entries.keys()].sort(),
    ["sam_access", "sam_refresh", "sam_user"],
  );
  for (const [, cookie] of store.entries) {
    assert.equal(cookie.options.httpOnly, true);
    assert.equal(cookie.options.sameSite, "lax");
    assert.equal(cookie.options.secure, true);
    assert.equal(cookie.options.path, "/");
    assert.ok(cookie.options.maxAge > 0);
  }

  clearSessionCookies(store);
  assert.equal(store.entries.size, 0);
});

test("session cookies use the explicit development override", () => {
  process.env.NODE_ENV = "development";
  process.env.COOKIE_SECURE = "false";
  const store = createCookieStore();

  setSessionCookies(store, "access", "refresh");

  for (const [, cookie] of store.entries) {
    assert.equal(cookie.options.secure, false);
    assert.equal(cookie.options.httpOnly, true);
  }
});

test("fails closed when a production site URL is not HTTPS", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "http://samservicesgroup.example";
  process.env.NODE_ENV = "production";
  try {
    assert.equal(
      isSameOrigin(
        request("POST", {
          origin: "http://samservicesgroup.example",
          "sec-fetch-site": "same-origin",
        }),
      ),
      false,
    );
  } finally {
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
    delete process.env.NODE_ENV;
  }
});

test("allows explicit insecure localhost for Docker development builds", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
  process.env.NODE_ENV = "production";
  process.env.BFF_ALLOW_INSECURE_LOCALHOST = "true";
  try {
    const local = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.equal(isSameOrigin(local), true);
    assert.equal(secureCookies(), false);
    assert.equal(backendRequestHeaders().get("x-forwarded-proto"), null);
  } finally {
    delete process.env.NODE_ENV;
    delete process.env.BFF_ALLOW_INSECURE_LOCALHOST;
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
  }
});

test("does not allow the insecure localhost override for public hosts", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "http://samservicesgroup.example";
  process.env.NODE_ENV = "production";
  process.env.BFF_ALLOW_INSECURE_LOCALHOST = "true";
  try {
    const publicHost = new Request("http://samservicesgroup.example/api/auth/login", {
      method: "POST",
      headers: {
        origin: "http://samservicesgroup.example",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.equal(isSameOrigin(publicHost), false);
    assert.equal(secureCookies(), true);
  } finally {
    delete process.env.NODE_ENV;
    delete process.env.BFF_ALLOW_INSECURE_LOCALHOST;
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
  }
});

test("forwards the client address to the private backend", () => {
  const forwarded = new Request(`${SITE}/api/auth/login`, {
    headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.2" },
  });
  assert.equal(
    backendRequestHeaders(undefined, forwarded).get("x-forwarded-for"),
    "203.0.113.7, 10.0.0.2",
  );

  const realIp = new Request(`${SITE}/api/auth/login`, {
    headers: { "x-real-ip": "203.0.113.9" },
  });
  assert.equal(
    backendRequestHeaders(undefined, realIp).get("x-forwarded-for"),
    "203.0.113.9",
  );
});

test("does not invent a client address when none is provided", () => {
  const headers = backendRequestHeaders(
    undefined,
    new Request(`${SITE}/api/auth/login`),
  );
  assert.equal(headers.get("x-forwarded-for"), null);
});

test("forwards HTTPS scheme to the private backend in production", () => {
  process.env.NODE_ENV = "production";
  try {
    const headers = backendRequestHeaders({ Accept: "application/json" });
    assert.equal(headers.get("x-forwarded-proto"), "https");
    assert.equal(headers.get("accept"), "application/json");
  } finally {
    delete process.env.NODE_ENV;
  }
});

test("does not force HTTPS scheme for local HTTP development", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
  process.env.NODE_ENV = "development";
  try {
    const headers = backendRequestHeaders();
    assert.equal(headers.get("x-forwarded-proto"), null);
  } finally {
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
    delete process.env.NODE_ENV;
  }
});

test("accepts normal and empty request bodies within the limit", async () => {
  const normal = new Request(`${SITE}/api/admin/requests/`, {
    method: "POST",
    body: JSON.stringify({ note: "dispatch" }),
    headers: { "content-length": "20" },
  });
  const result = await readLimitedBody(normal, 1024);
  assert.equal(result.ok, true);
  assert.equal(new TextDecoder().decode(result.body), '{"note":"dispatch"}');

  const empty = await readLimitedBody(
    new Request(`${SITE}/api/admin/requests/`, { method: "POST" }),
    1024,
  );
  assert.equal(empty.ok, true);
  assert.equal(empty.body.byteLength, 0);
});

test("rejects a declared oversized body before reading it", async () => {
  const request = new Request(`${SITE}/api/admin/requests/`, {
    method: "POST",
    body: "small",
    headers: { "content-length": "9999" },
  });
  const result = await readLimitedBody(request, 1024);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "too_large");
});

test("rejects an oversized stream even when Content-Length is misleading", async () => {
  const request = new Request(`${SITE}/api/admin/requests/`, {
    method: "POST",
    body: new Uint8Array(4096),
    headers: { "content-length": "1" },
  });
  const result = await readLimitedBody(request, 1024);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "too_large");
});

test("treats malformed Content-Length headers as unknown and applies the stream cap", async () => {
  for (const value of ["not-a-number", "-1", "1, 2", "99999999999999999999"]) {
    const request = new Request(`${SITE}/api/admin/requests/`, {
      method: "POST",
      body: "ok",
      headers: { "content-length": value },
    });
    const result = await readLimitedBody(request, 1024);
    assert.equal(result.ok, true, value);
  }
});

test("reports an unreadable body without buffering it", async () => {
  const failing = new ReadableStream({
    start(controller) {
      controller.error(new Error("stream failed"));
    },
  });
  const request = new Request(`${SITE}/api/admin/requests/`, {
    method: "POST",
    body: failing,
    duplex: "half",
  });
  const result = await readLimitedBody(request, 1024);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "read_error");
});

test("reads the configured body limit safely", () => {
  delete process.env.BFF_MAX_REQUEST_BYTES;
  assert.equal(bffMaxBodyBytes(), DEFAULT_BFF_MAX_BODY_BYTES);

  process.env.BFF_MAX_REQUEST_BYTES = "2048";
  assert.equal(bffMaxBodyBytes(), 2048);

  for (const invalid of ["0", "-5", "2.5", "abc"]) {
    process.env.BFF_MAX_REQUEST_BYTES = invalid;
    assert.equal(bffMaxBodyBytes(), DEFAULT_BFF_MAX_BODY_BYTES, invalid);
  }

  process.env.BFF_MAX_REQUEST_BYTES = String(100 * 1024 * 1024);
  assert.equal(bffMaxBodyBytes(), 50 * 1024 * 1024);
  delete process.env.BFF_MAX_REQUEST_BYTES;
});

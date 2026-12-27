import { describe, expect, it } from "vitest";
import { isVtEmail, safeNext } from "./vt-email";

const ORIGIN = "http://localhost:3100";

describe("vt email", () => {
  it.each(["hokie@vt.edu", "Jane.Doe@VT.EDU", "  hokie@vt.edu  "])("accepts %s", (e) => expect(isVtEmail(e)).toBe(true));
  it.each(["hokie@gmail.com", "hokie@cs.vt.edu", "hokie@vt.edu.evil.com", "@vt.edu", "vt.edu", "hokie+two@vt.edu", "ho,kie@vt.edu", "h\u00f6kie@vt.edu"])("refuses %s", (e) => expect(isVtEmail(e)).toBe(false));
});

describe("next", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/post", ORIGIN)).toBe("/post");
    expect(safeNext("/listings/abc?x=1", ORIGIN)).toBe("/listings/abc?x=1");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "/\\\t\\evil.example",
    "",
    null,
    undefined,
    "post",
    "javascript:alert(1)",
  ])("sends %j home", (n) => {
    expect(safeNext(n, ORIGIN)).toBe("/");
  });
});

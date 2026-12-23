import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getStorageItem,
  setStorageItem,
  removeStorageItem,
  readStorage,
  writeStorage,
} from "./storage";

describe("safe storage helpers", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("round-trips raw string values", () => {
    setStorageItem("hamplard_token", "abc123");
    expect(getStorageItem("hamplard_token")).toBe("abc123");

    removeStorageItem("hamplard_token");
    expect(getStorageItem("hamplard_token")).toBeNull();
  });

  it("round-trips JSON values via readStorage/writeStorage", () => {
    writeStorage("prefs", { theme: "dark" });
    expect(localStorage.getItem("prefs")).toBe('{"theme":"dark"}');
    expect(readStorage("prefs", { theme: "light" })).toEqual({ theme: "dark" });
    expect(readStorage("missing", { theme: "light" })).toEqual({
      theme: "light",
    });
  });

  it("returns the fallback for invalid JSON", () => {
    localStorage.setItem("prefs", "not-json");
    expect(readStorage("prefs", [])).toEqual([]);
  });

  it("does not throw when localStorage.setItem throws (private mode / quota)", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    expect(() => setStorageItem("hamplard_token", "abc123")).not.toThrow();
    expect(() => writeStorage("prefs", { theme: "dark" })).not.toThrow();
  });

  it("does not throw when localStorage.getItem throws (blocked storage)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("SecurityError");
    });

    expect(getStorageItem("hamplard_token")).toBeNull();
    expect(readStorage("prefs", "fallback")).toBe("fallback");
  });

  it("does not throw when localStorage.removeItem throws", () => {
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("SecurityError");
    });

    expect(() => removeStorageItem("hamplard_token")).not.toThrow();
  });
});

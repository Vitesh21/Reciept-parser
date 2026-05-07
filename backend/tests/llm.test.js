import { describe, expect, it } from "vitest";
import { parseModelOutput } from "../src/llm.js";
describe("parseModelOutput", () => {
    it("parses valid model JSON", () => {
        const result = parseModelOutput(JSON.stringify({
            merchant: "Store",
            date: "2026-05-07",
            lineItems: [{ name: "Milk", amount: 3.5 }],
            total: 3.5,
            confidence: 0.8,
        }));
        expect(result.merchant).toBe("Store");
        expect(result.lineItems).toHaveLength(1);
    });
    it("throws on malformed JSON", () => {
        expect(() => parseModelOutput("{oops")).toThrow();
    });
});

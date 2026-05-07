import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
describe("POST /api/receipts", () => {
    it("saves a validated receipt", async () => {
        const createReceipt = vi.fn(async (payload) => ({
            id: "r_1",
            ...payload,
        }));
        const app = createApp({
            parseReceipt: vi.fn(),
            createReceipt,
            listReceipts: vi.fn(async () => []),
            getReceiptById: vi.fn(async () => null),
        });
        const payload = {
            merchant: "Corner Shop",
            date: "2026-05-07",
            lineItems: [{ name: "Bread", amount: 2.2 }],
            total: 2.2,
            confidence: 0.91,
        };
        const response = await request(app).post("/api/receipts").send(payload);
        expect(response.status).toBe(201);
        expect(response.body.id).toBe("r_1");
        expect(createReceipt).toHaveBeenCalledOnce();
    });
});

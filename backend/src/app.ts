import cors from "cors";
import express from "express";
import multer from "multer";
import { prisma } from "./db.js";
import { parseReceiptWithLLM } from "./llm.js";
import { SaveReceiptSchema, type ParseResponse } from "./schemas.js";

const upload = multer({ storage: multer.memoryStorage() });

type SavePayload = {
  merchant: string;
  date: string;
  lineItems: { name: string; amount: number }[];
  total: number;
  rawText?: string;
  confidence?: number;
};

type AppDeps = {
  parseReceipt: (imageBuffer: Buffer, mimeType: string) => Promise<ParseResponse>;
  createReceipt: (payload: SavePayload) => Promise<unknown>;
  listReceipts: () => Promise<unknown[]>;
  getReceiptById: (id: string) => Promise<unknown | null>;
};

const defaultDeps: AppDeps = {
  parseReceipt: parseReceiptWithLLM,
  createReceipt: (payload) =>
    prisma.receipt.create({
      data: {
        merchant: payload.merchant,
        date: payload.date,
        lineItems: payload.lineItems,
        total: payload.total,
        rawText: payload.rawText,
        confidence: payload.confidence,
      },
    }),
  listReceipts: () =>
    prisma.receipt.findMany({
      orderBy: { createdAt: "desc" },
    }),
  getReceiptById: (id) =>
    prisma.receipt.findUnique({
      where: { id },
    }),
};

export function createApp(deps: AppDeps = defaultDeps) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post(
    "/api/parse-receipt",
    upload.single("receipt"),
    async (req, res): Promise<void> => {
      try {
        if (!req.file?.buffer) {
          res.status(400).json({ error: "Receipt image file is required." });
          return;
        }

        const parsed = await deps.parseReceipt(
          req.file.buffer,
          req.file.mimetype || "image/jpeg",
        );
        res.json(parsed);
      } catch (error) {
        res.status(422).json({
          error:
            "Unable to parse receipt. Please verify the image or correct fields manually.",
          details: String(error),
        });
      }
    },
  );

  app.post("/api/receipts", async (req, res): Promise<void> => {
    try {
      const payload = SaveReceiptSchema.parse(req.body);
      const receipt = await deps.createReceipt(payload);
      res.status(201).json(receipt);
    } catch (error) {
      res.status(400).json({ error: "Invalid receipt payload.", details: String(error) });
    }
  });

  app.get("/api/receipts", async (_req, res): Promise<void> => {
    const receipts = await deps.listReceipts();
    res.json(receipts);
  });

  app.get("/api/receipts/:id", async (req, res): Promise<void> => {
    const receipt = await deps.getReceiptById(req.params.id);
    if (!receipt) {
      res.status(404).json({ error: "Receipt not found." });
      return;
    }
    res.json(receipt);
  });

  return app;
}

import { z } from "zod";

export const LineItemSchema = z.object({
  name: z.string().trim().min(1),
  amount: z.number(),
});

export const ReceiptSchema = z.object({
  id: z.string().optional(),
  merchant: z.string().trim().min(1),
  date: z.string().trim().min(1),
  lineItems: z.array(LineItemSchema),
  total: z.number(),
  rawText: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export const ParseResponseSchema = z.object({
  merchant: z.string().trim().min(1),
  date: z.string().trim(),
  lineItems: z.array(LineItemSchema),
  total: z.number(),
  confidence: z.number().min(0).max(1).optional(),
  notes: z.array(z.string()).optional(),
  rawText: z.string().optional(),
});

export const SaveReceiptSchema = z.object({
  merchant: z.string().trim().min(1),
  date: z.string().trim(),
  lineItems: z.array(LineItemSchema),
  total: z.number(),
  rawText: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export type LineItem = z.infer<typeof LineItemSchema>;
export type Receipt = z.infer<typeof ReceiptSchema>;
export type ParseResponse = z.infer<typeof ParseResponseSchema>;

# Receipt Parser Take-Home

This project parses receipt images with an LLM, lets users correct extracted fields, and saves corrected receipts locally.

## What I built

- `frontend`: React + Vite single-page app with a 3-step flow:
  - Upload receipt image
  - Review/edit extracted fields (merchant, date, total, line items)
  - Save corrected receipt and view saved receipts
- `backend`: Express + TypeScript API:
  - `POST /api/parse-receipt` parses uploaded image with a vision-capable Gemini model
  - `POST /api/receipts` validates and saves corrected receipts
  - `GET /api/receipts` lists saved receipts
  - `GET /api/receipts/:id` fetches one receipt
- Persistence with SQLite using Prisma.
- Validation with Zod and one retry path for malformed LLM JSON.

## Biggest tradeoffs

- I prioritized correction UX and API reliability over visual polish.
- I kept OCR preprocessing minimal and relied on the model + human correction loop.
- Line items intentionally include only purchasable items, excluding subtotal/tax/tip/discount/service charges.

## Where I used the LLM

- In `POST /api/parse-receipt` to extract structured receipt data from the uploaded image.
- Prompt enforces strict JSON output with required fields and business rules.
- If output is malformed, backend retries once with a repair instruction.

## What I would do with another week

- Add stronger normalization for dates/currencies and localized number parsing.
- Add receipt image previews and per-field confidence badges.
- Add UI tests for the full upload -> edit -> save path.
- Add better failure analytics and sample fixtures for regression tests.

## One thing I would push back on in the spec

- Fully accurate line-item extraction across all receipt layouts in a short take-home is unrealistic without broader OCR and post-processing. A correction-first workflow is the practical product decision.

## Setup

### Prerequisites

- Node.js 20+
- npm

### 1) Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

Backend runs at `http://localhost:4000`.

### 2) Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` by default.

## Tests

### Backend

```bash
cd backend
npm test
```

Current tests cover:
- parsing response handling (`parseModelOutput`)
- receipt save endpoint contract (`POST /api/receipts`)

## Assumptions

- User corrects extracted data before saving.
- `date` is stored as a string (ISO when available).
- SQLite local storage is enough for take-home scope.

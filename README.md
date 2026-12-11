# NEON KarobarOS — Asaan Karobar

> **AWSome Build Hackathon 1.0** · **AWS Student Builder Group GIKI × Ninety Nine Technologies**  
> **Theme:** *Karobar, Redefined — Technology that runs the business behind the business.*

**NEON KarobarOS** is an AI-powered, WhatsApp-first Business Operating System built for Pakistani Small & Medium Businesses (SMBs). It unifies **Orders & Operations**, **Customer Support (Text & Voice)**, **Growth & Marketing**, and **People & Teams (HR)** onto a single shared PostgreSQL database, backed by **AWS S3**, **Gemini 3.5 Flash Lite**, and an Owner Dashboard with **Human-in-the-Loop** approval gates.

---

## The Problem & Our Solution

### The Problem
Most Pakistani SMBs are run by a handful of people juggling everything from memory and WhatsApp:
- Chasing orders, stock levels, and courier deliveries across scattered chats
- Replying to customer voice notes at midnight in **Urdu, Roman Urdu, and English**
- Losing warm leads because no one has time to follow up or run marketing
- Tracking staff attendance, leave requests, SOP training, and hiring without an HR department

### The Solution: NEON KarobarOS
Instead of forcing SMB owners and staff to learn complex enterprise software, **NEON KarobarOS** meets them where they already work—**WhatsApp**—and syncs everything in real time with a web storefront, courier tracking portal, attendance/hiring portals, and a central **Owner Command Dashboard**.

- **Zero-friction input:** Customers and staff send normal WhatsApp text, `.ogg` voice notes, or PDF CVs.
- **Multilingual AI Brain:** **Gemini 3.5 Flash Lite** natively understands Urdu, Roman Urdu, and English across text, audio, and PDFs.
- **Single Source of Truth:** All web apps and WhatsApp workflows read and write to one shared **PostgreSQL (Neon)** database.
- **Human-in-the-Loop Safety:** Risky actions—sending customer replies, booking couriers, approving returns/leave, or messaging job applicants—require explicit **Owner Approval** on the dashboard.

---

## Hackathon Tracks Covered

NEON KarobarOS addresses **all 4 tracks** of **AWSome Build Hackathon 1.0**:

| Track | Module | What It Does |
| :--- | :--- | :--- |
| **01 · Orders & Operations** | Storefront, Courier & Inventory | Dual ordering via **Web Storefront** and **WhatsApp** sharing live PostgreSQL stock; Owner approves orders and books **TCS / Courier** tracking IDs; return requests trigger reverse pickup & restocking. |
| **02 · Customers** | Multilingual Text & Voice Inbox | **Green API** receives WhatsApp text & `.ogg` voice notes in **Urdu, Roman Urdu, and English**, archives media to **AWS S3**, transcribes & classifies intent (`ORDER`, `SUPPORT`, `TRACKING`, `RETURN`, `LEAD`) via **Gemini 3.5 Flash Lite**, and drafts replies for Owner approval. |
| **03 · Growth** | Leads, Reviews & Social Posts | Automatically captures non-order inquiries as **Warm Leads** with 1-click follow-ups; collects 1–5 star post-delivery reviews on WhatsApp; generates ready-to-post marketing copy from the highest-rated in-stock product. |
| **04 · People & Teams** | WhatsApp HR, Hiring & Training | Staff check in/out and request leave via WhatsApp or web portal with **1-click `.xlsx` Excel export**; candidate PDF CVs & voice intros are stored in **AWS S3** and scored by Gemini with an Owner approval gate; Roman Urdu SOP Q&A and daily team briefs. |

---

## Architecture & Tech Stack

```mermaid
flowchart LR
    WA["WhatsApp\n(Customers & Staff)"] -->|Green API| API["Backend API\nExpress + TypeScript"]
    WEB["Web Apps\nAdmin · Storefront · TCS · Attendance · Hiring"] -->|REST API| API

    API --> DB[("Neon PostgreSQL\nShared Source of Truth")]
    API --> S3["AWS S3\nVoice Notes · PDF CVs · Media"]
    API --> AI["Gemini 3.5 Flash Lite\nAudio · Text · CV Scoring"]
```

### Monorepo Applications & Live Deployments

| Component | Path | Purpose | Live Demo URL |
| :--- | :--- | :--- | :--- |
| **Backend API** | `backend/` | Express + TypeScript API, Green API webhook/polling, Gemini AI, AWS S3, ExcelJS | Deployed via Render (`render.yaml`) |
| **Owner Admin Dashboard** | `apps/admin/` | React + Vite + Tailwind + Recharts command center with Human-in-the-Loop approvals | — |
| **E-Commerce Storefront** | `apps/ecommerce/` *(and `external/asaan-karobar/e-commerce`)* | Customer-facing storefront synced with live PostgreSQL stock | [neon-ecommerce-phi.vercel.app](https://neon-ecommerce-phi.vercel.app/) |
| **Courier Tracking Portal** | `apps/tcs/` *(and `external/asaan-karobar/tcs`)* | Live packet tracking portal for booked orders | [tcs-service-beta.vercel.app](https://tcs-service-beta.vercel.app/) |
| **Attendance Portal** | `apps/attendance/` *(and `external/asaan-karobar/karobar-attendance`)* | Staff attendance, shifts, leave, and `.xlsx` export | [asaan-karobar-attendance.vercel.app](https://asaan-karobar-attendance.vercel.app/) |
| **Hiring & Careers Portal** | `apps/hiring/` *(and `external/asaan-karobar/karobar-hiring`)* | Job applications, CV uploads, and AI candidate scoring | [asaan-karobar-hiring.vercel.app](https://asaan-karobar-hiring.vercel.app/) |

### Core Stack
- **Backend:** Node.js, Express, TypeScript, PostgreSQL (`pg`), `exceljs`, `multer`
- **AI:** `@google/genai` (`gemini-3.5-flash-lite` primary, `gemini-3.5-flash` fallback)
- **Cloud (AWS):** `@aws-sdk/client-s3` & `@aws-sdk/s3-request-presigner`
- **Messaging:** Green API (WhatsApp integration for text, `.ogg` voice notes, and outbound updates)
- **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons, Recharts

---

## AWS Usage & Hackathon Rule Compliance

### AWS Integration (10% Judging Criteria)
- **Amazon S3 (`backend/src/services/storage.ts`):**
  - Stores incoming WhatsApp `.ogg` voice notes (`VM/`), candidate `.pdf` CVs (`CVs/`), and product assets (`Products/`).
  - Generates **24-hour presigned URLs** via `@aws-sdk/s3-request-presigner` for secure media playback and CV review on the Owner Dashboard, with automatic fallback to local `/uploads` storage when S3 is not configured.

### Responsible Design & Hackathon Rules
- **Human-in-the-Loop (Rule #3):** No customer message, courier booking, return restock, leave decision, or applicant acceptance/rejection is executed automatically without the owner clicking **Approve** on the dashboard.
- **Anonymised / Synthetic Data (Rule #4):** All pre-seeded products, customers, staff records, orders, and reviews in the database (`backend/src/db/seed.ts`) are **made-up / anonymised demo data** created solely for hackathon demonstration. No real personal information is exposed.

---

## Project Structure

```text
NEON/
├── apps/
│   ├── admin/                  # Owner Command Dashboard (React + Vite)
│   ├── attendance/             # Staff Attendance & Leave App
│   ├── ecommerce/              # Web Storefront
│   ├── hiring/                 # Careers & Applicant Screening App
│   └── tcs/                    # Courier Tracking Portal
├── backend/
│   └── src/
│       ├── db/                 # PostgreSQL pool, schema, seed & reseed scripts
│       ├── services/
│       │   ├── gemini.ts       # Multilingual text/voice AI, CV scoring & marketing copy
│       │   ├── greenApi.ts     # WhatsApp message ingestion & outbound replies
│       │   ├── storage.ts      # AWS S3 upload + presigned URLs (with local fallback)
│       │   └── localAssets.ts  # Local product asset resolver
│       └── index.ts            # Express API routes & Excel (.xlsx) exports
├── external/asaan-karobar/     # Submodule / external app workspaces
├── AWSome Theme.pdf            # Official AWSome Build Hackathon 1.0 brief
├── DESIGN.md                   # System & UI design documentation
├── PLAN.md                     # Hackathon master plan & 3-minute demo script
├── package.json                # Root workspace scripts
└── render.yaml                 # Render deployment configuration for backend API
```

---

## Getting Started (Local Setup)

### Prerequisites
- **Node.js** v20+ and **npm**
- **PostgreSQL** database (e.g., [Neon](https://neon.tech/))
- **Google Gemini API Key** (`GEMINI_API_KEY`)
- **AWS S3 Bucket** & IAM credentials (optional for local-only mode, required for AWS S3 storage)
- **Green API** instance credentials for live WhatsApp messaging

### 1. Environment Variables
Create a `.env` file in the repository root (`d:\Documents\NEON\.env`):

```env
# Server
PORT=4000

# PostgreSQL (Neon)
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require

# Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# AWS S3 (Rule: Use at least one AWS service)
STORAGE_MODE=s3
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
S3_BUCKET_NAME=your_s3_bucket_name

# WhatsApp (Green API)
GREEN_API_URL=https://7107.api.greenapi.com
GREEN_ID_INSTANCE=your_instance_id
GREEN_API_TOKEN=your_api_token
WHATSAPP_GROUP_NAME=Neon API Testing Group

# Optional Frontend Links
STOREFRONT_URL=https://neon-ecommerce-phi.vercel.app/
TCS_TRACKING_URL=https://tcs-service-beta.vercel.app/
HIRING_URL=https://asaan-karobar-hiring.vercel.app/
ATTENDANCE_URL=https://asaan-karobar-attendance.vercel.app/
```

### 2. Install & Run

```bash
# Install dependencies across backend and frontend apps
npm run install:all

# Start all services concurrently (API, Admin, Storefront, TCS, Attendance, Hiring)
npm run dev
```

### 3. Other Useful Commands

```bash
# Build backend and frontend apps
npm run build

# Start only the production backend API
npm run start:backend

# Reseed the PostgreSQL database with anonymised demo data
npm --prefix backend run reseed
```

---

## 3-Minute Live Demo Flow

1. **0:00 – 0:45 (Tracks 02 + 01 · Voice Order & Dispatch):**  
   Send a live Urdu/English WhatsApp voice note ordering a product → `.ogg` file uploads to **AWS S3** → **Gemini 3.5 Flash Lite** transcribes and drafts the reply → Owner clicks **Approve & Book Courier** → Web Storefront stock updates live and customer receives their Tracking ID on WhatsApp.
2. **0:45 – 1:30 (Track 03 · Growth & Reviews):**  
   Mark the order `Delivered` → customer sends a 5-star review on WhatsApp → click **Generate Growth Post** to turn the highest-rated in-stock product into a ready-to-share social post alongside **Warm Lead** 1-click follow-ups.
3. **1:30 – 2:15 (Track 04 · People & Teams):**  
   Send *"Sir pahunch gaya"* on WhatsApp → live Attendance table updates → **1-click Export to `.xlsx`** → review a Hiring applicant card (CV stored in **AWS S3**, scored by Gemini) behind the Owner Approval gate.
4. **2:15 – 3:00 (Architecture, AWS & Responsible AI):**  
   Recap **AWS S3** media/CV storage, shared **PostgreSQL** single source of truth, **Human-in-the-Loop** approvals (Rule #3), and **anonymised demo data** (Rule #4).

---

## Submission Details

- **Hackathon:** AWSome Build Hackathon 1.0 (GIKI · 11–12 Dec 2026)
- **Team Name:** *(Add team name)*
- **Team Members:** *(Add member names)*
- **Demo Video:** *(Add Google Drive / YouTube link)*

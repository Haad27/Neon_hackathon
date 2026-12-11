n# Karobar, Redefined — Hackathon Master Plan

## Core Architecture
- **Single Input Channel:** WhatsApp via **Green API** (1 instance, 2-chat free trial):
  - **Chat 1 (Customer):** Orders (text/voice), support, tracking, returns, lead inquiries, reviews.
  - **Chat 2 (Staff / Applicant):** Attendance, leave requests, SOP training Q&A, job applications (text/voice/PDF CV).
- **AI Brain:** **Gemini 3.5 Flash Lite** (`500 RPD`) — natively handles text, `.ogg` voice notes (Urdu, Roman Urdu, English), and `.pdf` CVs in a single API call.
- **Shared Database:** SQLite / PostgreSQL / Supabase (single source of truth for Products, Orders, Leads, Reviews, Attendance, Hiring) + **1-click Export to Excel (`.xlsx`)**.
- **AWS Services (10% of score):**
  - **AWS S3:** Store incoming WhatsApp voice notes, PDF CVs, and product images.
  - **AWS Lambda + API Gateway:** Host the **Demo Leopards / LERP Courier Sandbox API** (`bookPacket`, `trackPacket`, `returnPacket`).
- **Owner Dashboard (Web UI):** 4 tabs with **Human-in-the-Loop Approve** buttons (satisfies Rule #3).

---

## Module 01: Orders & Operations
- **Dual Ordering:** Customers order from the **Web Storefront** or **WhatsApp**. Both update the same `Products` table so stock stays in sync.
- **Courier Workflow (LERP / Leopards Demo on AWS Lambda):**
  1. Order arrives → saved as `Pending Approval` → stock reserved.
  2. Owner clicks **Approve & Book Courier** on the dashboard.
  3. Backend calls AWS Lambda Courier Sandbox → returns Tracking ID (e.g., `LCS-7849201`).
  4. Tracking details are saved to the order (visible on Website + sent to customer on WhatsApp).
- **Returns:** Customer messages return request → Return Ticket created → Owner approves → triggers reverse pickup & restocks item.

## Module 02: Customers (Text & Voice Support)
- Green API webhook receives text or `.ogg` voice note (`typeMessage: "audioMessage"`).
- Backend downloads `.ogg`, uploads to **AWS S3**, and sends to **Gemini 3.5 Flash Lite**.
- Gemini transcribes/understands Urdu, Roman Urdu, and English, classifies intent (`ORDER`, `SUPPORT`, `TRACKING`, `RETURN`, `LEAD`), and drafts a reply.
- Owner reviews on **Customer Inbox** tab and clicks **Approve & Send**.

## Module 03: Growth (Leads, Follow-ups, Reviews & 4-Day Posts)
- **Finding Leads:** Inquiries without an order (e.g., *"Price kya hai?"*) are saved to `Leads` (`Warm Lead`).
- **Following Up:** Growth tab shows Warm Leads with a **1-click Send Follow-Up** button.
- **Collecting Reviews:** When an order is marked `Delivered`, WhatsApp asks for a 1–5 star rating + feedback; Gemini extracts rating & review into `Reviews`.
- **4-Day Marketing Post:** Queries the highest-rated in-stock product, pulls its real photo + price + top review, and generates a ready-to-post Facebook/Instagram/WhatsApp Status caption.

## Module 04: People & Teams (WhatsApp HR)
- **Attendance & Shifts:** Staff messages *"Sir pahunch gaya"* or *"Aaj chutti chahiye"* → logs timestamp to `Attendance` table or sends Leave approval card to Owner Dashboard. **1-click Export to `.xlsx`**.
- **Hiring:** Applicant sends voice intro or PDF CV → saved to **AWS S3** → Gemini extracts Name, Skills, Experience, Fit Score → Owner must click **Approve** before any interview/rejection message is sent.
- **Onboarding & Training:** Staff asks SOP questions on WhatsApp → AI answers in Roman Urdu from the uploaded Shop SOP.
- **Team Sync:** **Send Daily Brief** button compiles today's shifts, pending orders, and low-stock alerts into one WhatsApp summary.

---

## 3-Minute Live Demo Script
1. **0:00–0:45 (Tracks 02 + 01):** Send live Urdu/English voice note from Phone 1 ordering a product → show transcript + drafted reply → click **Approve & Book Leopards** → stock drops on website + Phone 1 gets WhatsApp Tracking ID.
2. **0:45–1:30 (Track 03):** Mark order `Delivered` → Phone 1 sends 5-star review → click **Generate Growth Post** → show highest-rated in-stock product turned into a social post + Warm Lead follow-up.
3. **1:30–2:15 (Track 04):** Send *"Sir pahunch gaya"* from Phone 2 → show live Attendance update + **Export Excel** → show Hiring applicant card with Owner Approval gate.
4. **2:15–3:00 (Architecture & AWS):** Highlight AWS S3 + AWS Lambda, Rule #3 (human-in-the-loop), and Rule #4 (labeled demo data).

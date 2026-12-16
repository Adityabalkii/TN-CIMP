# TN-CIMP: Constituency Intelligence & Management Platform

A full-stack platform that collects citizen complaints from multiple channels, classifies them automatically with rules and AI, and gives officers and leadership live dashboards. Built as a proof of concept for Tamil Nadu, piloted on Theni district.

**Tech stack:** Next.js, TypeScript, Supabase (PostgreSQL), Google Gemini API, Twilio WhatsApp, Leaflet, Capacitor (mobile).

## Features

- **Three intake channels:** a citizen web form, a WhatsApp bot (Twilio webhook) and a field-officer form that captures GPS coordinates.
- **Two-layer classification:** a rule-based classifier assigns category, severity and SLA deadline instantly. Gemini then adds an AI summary and sentiment, falling back gracefully if the AI is unavailable.
- **SLA escalation:** an endpoint flags overdue open reports as escalated.
- **Role-based dashboards:** a district view with KPIs, category charts and filterable reports, plus a leadership view with a severity-coloured Tamil Nadu map, hotspots, a district leaderboard and 30-day trends.
- **Data seeding:** scripts generate realistic fake reports for demos.
- **Mobile app:** a Capacitor-based app in `tn-cimp-mobile/`.

## Getting started

### 1. Install

```bash
git clone https://github.com/Adityabalkii/TN-CIMP.git
cd TN-CIMP
npm install
```

### 2. Create a Supabase project

Create a free project at [supabase.com](https://supabase.com) and set up the database (see **Database setup** below).

### 3. Add your keys

Copy `.env.example` to `.env.local` and fill in your own values:

```
NEXT_PUBLIC_SUPABASE_URL=       # Project URL, ending in .supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=  # the publishable key from Supabase API Keys
GEMINI_API_KEY=                 # from aistudio.google.com/apikey
```

### 4. Run

```bash
npm run dev
```

Open http://localhost:3000.

## Database setup

The database tables are described in `supabase/schema.sql`. Run that file in the Supabase **SQL Editor** before starting the app. Then create a few users under Supabase **Authentication** and add matching rows in `profiles` with a role (`field_officer`, `district_admin` or `minister_cmo`) to sign in to the dashboards.

## Demo data

To fill the dashboards with realistic fake reports:

```bash
npx tsx scripts/seed-data.ts
```

All data in this project is synthetic. No real citizen data is included.

## Notes

This is a proof of concept. Constituencies are limited to the Theni pilot, and some access policies are simplified for demonstration.
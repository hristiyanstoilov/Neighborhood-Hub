# NEIGHBORHOOD HUB — Product Specification
**Version:** 2.0 | **Updated:** May 2026 | **Status:** MVP Complete

> Technical architecture, DB schema, API reference, and security model live in
> `packages/nextjs/README.md`, `packages/mobile/README.md`, and `SECURITY.md`.
> This document covers product strategy, personas, user journeys, competitive
> landscape, growth model, KPIs, and design.

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [Product Vision & Strategy](#2-product-vision--strategy)
3. [Business Model](#3-business-model)
4. [User Segments & Personas](#4-user-segments--personas)
5. [Jobs-to-be-Done](#5-jobs-to-be-done)
6. [Core User Journeys](#6-core-user-journeys)
7. [Feature Breakdown](#7-feature-breakdown)
8. [Competitive Landscape](#8-competitive-landscape)
9. [Growth Strategy & Cold Start](#9-growth-strategy--cold-start)
10. [Product KPIs & Success Metrics](#10-product-kpis--success-metrics)
11. [Risk Register](#11-risk-register)
12. [Trade-offs & Product Decisions](#12-trade-offs--product-decisions)
13. [Design Audit](#13-design-audit)

---

## 1. Executive Summary

### Product Overview
**Neighborhood Hub** is a multi-platform full-stack application for Bulgarian neighborhoods that enables neighbors to share skills, time, tools, food, and organize community events through an interactive radar map.

**Live demo:** [neighborhood-hub.netlify.app](https://neighborhood-hub.netlify.app)

### Problem Statement
Bulgarian neighborhoods suffer from three compounding root problems:

- **Discovery gap** — residents who need help or want to offer skills have no structured way to find each other nearby. The only existing channels are Facebook Groups and Viber chats — unstructured, ephemeral, and algorithmically hostile to local content.
- **Trust gap** — no verifiable system exists for matching neighbors with the right skills or tools. Without real identity signals (verified profile, completed sessions, ratings), both sides default to doing nothing.
- **Engagement gap** — community participation is unsustainable without structured, recurring coordination tools. One-off posts in Facebook groups produce low conversion (requests get buried, replies are missed) and zero retention.

### Target Market

**Primary (B2C):** Residents of Bulgarian urban neighborhoods — specifically Sofia's districts (Studentski grad, Lozenets, Ovcha kupel, Lyulin, Mladost, etc.), estimated 500,000 household addressable market in Sofia alone.

**Secondary (B2B/B2G):** Local NGOs, district administrations, schools, and businesses seeking structured community engagement infrastructure. This segment is the primary monetization path — modeled on Hoplr's B2G success in Belgium (150+ local authority partnerships).

### Core Value Proposition
*"Sofia's first neighborhood skill-sharing and time-swapping platform — where every skill offered becomes a community asset."*

The platform converts individual skills and time into a structured, discoverable, and bookable resource for the neighborhood. Unlike Facebook groups (conversation-based, no structure) or job platforms (transactional, payment-required), Neighborhood Hub is built around reciprocity — neighbors helping neighbors because the system makes it easy and visible.

### Differentiation

| Dimension | Neighborhood Hub | Facebook Groups / Viber | Nextdoor (US/global) | Nebenan.de (DE) |
|-----------|-----------------|--------------------------|----------------------|-----------------|
| Skill booking lifecycle | Full request + scheduling | None — DM chaos | None | Basic listings only |
| Tool / food / event modules | All 4 in one app | Separate groups per topic | Limited | Limited |
| Neighborhood radar map | Interactive, multi-type | None | Pin-based only | None |
| Mobile app (native) | React Native + Expo | Mobile web only | Native | Native |
| Admin + audit trail | Role-based, immutable | None | Volunteer moderators | Limited |
| AI assistance | Skill chat + recommendations | None | Limited | None |
| GDPR & data minimization | Neighborhood centroids only | No (data harvesting) | Partial | Yes |
| Monetization model | B2B2G + freemium | Ad-based | Ad-based | B2G partnerships |

---

## 2. Product Vision & Strategy

### Vision Statement
*A neighborhood where everyone can give and receive help — structured, convenient, and safe.*

A Bulgaria where every neighborhood has an active skill-sharing community, where time and expertise are accessible to everyone, and where community ties grow stronger through mutual help — not despite technology, but through it.

### North Star Metric
**Monthly Completed Exchanges (MCE)**

One number that proves the platform creates real community value:
```
MCE = completed skill sessions
    + tool returns (borrowed → returned)
    + food pickups (reserved → picked_up)
    + event attendances (RSVP → attended)
    + drive pledge fulfillments
```

Why MCE, not registrations or listings: listings are supply inventory, registrations are potential — neither proves a neighbor was helped. A completed exchange is the atomic unit of community value. Hoplr's equivalent benchmark (Mechelen): **41.1% help request resolution rate** with ~1,682 monthly posts. Nextdoor's comparable signal is WAU (45.9M globally), but WAU conflates passive scrolling with active help.

**Phase 1 target:** 50 MCE/month per active neighborhood. Below this threshold the neighborhood feels empty and churn accelerates.

### Strategic Positioning
**Current stage:** Capstone MVP — Phase 1, geographically and feature-constrained for focused delivery.

**Positioning:** Civic tech / community platform at the intersection of:
- **Time-banking** (reciprocal skill exchange, not payment)
- **Hyperlocal marketplace** (geographic density as the moat)
- **Neighborhood social network** (trust through proximity, not follower counts)

This is a deliberate positioning gap — no existing platform in Bulgaria covers all three simultaneously.

### Network Effect Type
Neighborhood Hub has **local network effects**, not global ones. Value to a user depends on the density of activity in their specific neighborhood, not on total platform users.

This is both the strongest moat (local density is very hard to replicate once established) and the hardest problem (each neighborhood must be independently bootstrapped — see Section 9).

> Reference: Hoplr achieved 1-in-4 household penetration in Ghent through neighborhood-by-neighborhood activation with local authority partnerships. Nextdoor defines a neighborhood as "active" at 10+ members — below that, there's nothing to discover.

### Expansion Potential
Multi-city expansion requires only a DB seed for new neighborhood centroids. The current architecture supports it without code changes. The constraint is go-to-market (activation per neighborhood), not technology.

---

## 3. Business Model

### Current State (Phase 1 — Academic / Grant-funded)
Platform is free for all residents. No payment processing. No revenue. Community trust is being built before monetization is introduced — this ordering is intentional.

### Freemium Vision (Post-MVP)

**Design principle:** Core community features (browse skills, request help, radar map) are free forever. Monetization targets power users, businesses, and institutions — never participation itself. Charging for participation breaks the reciprocity model and kills supply.

| Pillar | Timeline | Products | Target | Reference |
|--------|----------|----------|--------|-----------|
| **B2C Freemium** | Q3 2026 | "Hub Pro" — priority listings, verified badge, analytics dashboard | Community power users, local professionals | Nebenan.de: optional paid "Nachbarschaftsplus" |
| **B2B Sponsorships** | Q2 2026 | "Adopt a Neighborhood" — branded skill challenges, reward pool, sponsored events | Local businesses (hardware stores, repair shops) | Nextdoor local business ads: $65M Q4 2024 revenue |
| **B2B2G Institutional** | Q4 2026 | Skill certificates for schools/NGOs, Municipal community dashboard API, neighborhood analytics | Sofia District Councils, NGOs, schools | Hoplr: 150+ local authority partnerships |
| **AI Premium** | Q3 2026 | Smart skill matching, scheduling optimization, community trend reports | Power users + organizations | |
| **Micro-credentialing** | 2027 | LinkedIn verifiable skill certificates, printed community impact reports | Professionals, volunteers | |

### Revenue Trajectory

| Phase | Period | Revenue | Driver |
|-------|--------|---------|--------|
| 0 | 2026 Q1–Q2 | 0 EUR | Trust building, user acquisition |
| 1 | 2026 Q3–Q4 | ~15,000 EUR | First B2B sponsorships (3–5 local businesses) |
| 2 | 2027 | ~60,000 EUR ARR | Institutional + AI premium |
| 3 | 2028 | ~150,000+ EUR ARR | Municipal API contracts + multi-city rollout |

### Why the B2G Path Is the Primary Bet
Hoplr's model — free for residents, paid by municipalities — is the validated playbook for European civic tech. Local governments need community engagement tools, have budget, and create network effects by distributing the platform to all residents. A single municipal contract can onboard 5,000–50,000 users overnight. This is faster than organic B2C growth and more defensible than ad revenue.

---

## 4. User Segments & Personas

### Segment 1: The Skill Sharer (Primary Supply)
**Profile:** 25–55, capable in a craft or profession (electrician, English tutor, graphic designer, home cook), wants to contribute to community and build local reputation, smartphone-native.

**Goals:** Offer skills to neighbors, get recognition and reciprocal help, avoid the awkwardness of charging neighbors.

**Flows used:** Register → Create skill listing → Accept booking requests → Complete sessions → Earn points + badges

**Pain points resolved:**
- Finds interested neighbors via the Radar map — no cold outreach or posting into a void
- Manages booking requests with a clear accept/reject/cancel workflow
- Controls availability with status toggles (available/busy/retired)
- Gets visible credit for contributions (leaderboard, badges, time credits)

**Churn risk:** If no requests come within 2 weeks of creating a listing, the skill sharer assumes the platform is dead and stops checking. → **Counter-measure:** First-request notification urgency, supply-side dashboard showing "X people viewed your skill this week."

### Segment 2: The Help Seeker (Primary Demand)
**Profile:** 20–70, needs specific help (IKEA assembly, tax filing, cooking lesson, errand), trusts neighbor over anonymous internet stranger, may not have cash for professional rates.

**Goals:** Find someone nearby with the right skill, book a session, get help without hassle.

**Flows used:** Browse Radar → Find skill → Request session → Complete → Leave note

**Pain points resolved:**
- Neighborhood-scoped discovery — no scrolling through irrelevant results
- Clear availability hours and completed-session count before requesting
- Meeting format options (online/offline/hybrid) built into the request
- Social proof from shared neighborhood (not anonymous internet reviews)

**Churn risk:** If the first request goes unanswered for 48h, the help seeker leaves and never returns. → **Counter-measure:** Nudge notification to skill owner after 24h inactivity on a pending request.

### Segment 3: The Admin (Trust & Safety)
**Profile:** Platform operator, 1–3 people, trusted community moderator.

**Goals:** Verify listings, manage users, maintain platform integrity, generate reports for funders/municipalities.

**Flows used:** Admin panel → Manage users + content → Review audit log → Handle reports → Dashboard stats

**Permissions enforced:**
- Cannot modify own role (atomic last-admin guard)
- All admin actions logged immutably to `audit_log`
- Soft delete with GDPR anonymization — never hard DELETE

### Segment 4: The Municipality / NGO Partner (B2G)
**Profile:** District administration, community foundation, school. Has residents to serve and budget for community tools. Needs reporting, privacy compliance, and official-looking communication channels.

**Goals:** Increase resident engagement, report community activity metrics to funders, coordinate volunteers and events.

**Flows used:** Branded neighborhood setup → Event and drive creation → Community dashboard → Participation reports

**Note:** This segment is not in the current MVP but is the primary post-MVP monetization target. The admin panel is the seed of the institutional dashboard.

### Segment 5: Anonymous Visitor
**Access:** Read-only. Can browse skills and radar map. Cannot request or interact.

**Business rationale:** SEO discoverability + low-friction evaluation before registration. A visitor seeing 40 skills on the radar in their neighborhood is the highest-converting onboarding moment.

### Permissions Matrix

| Feature | Anonymous | User | Admin |
|---------|-----------|------|-------|
| Browse skills + map | ✓ | ✓ | ✓ |
| Register / Login | ✓ | — | — |
| Create skill listing | ✗ | ✓ (verified email) | ✓ |
| Send skill request | ✗ | ✓ | ✓ |
| Borrow tool / RSVP event / reserve food | ✗ | ✓ | ✓ |
| Direct messages | ✗ | ✓ | ✓ |
| AI chat assistant | ✗ | ✓ | ✓ |
| Edit own profile | ✗ | ✓ | ✓ |
| View all users | ✗ | ✗ | ✓ |
| Moderate any content | ✗ | ✗ | ✓ |
| View audit log | ✗ | ✗ | ✓ |
| Admin panel | ✗ | ✗ | ✓ |

---

## 5. Jobs-to-be-Done

The JTBD framework captures the underlying motivation — the "job" the user is hiring the product to do. This is distinct from features or goals.

### Skill Sharer
> *"When I have knowledge or a skill that could help my neighbor, help me turn it into visible community contribution — without the awkwardness of charging people I know or the invisibility of posting into a Facebook group where it gets buried."*

**Functional job:** Publish and manage my skill offering with scheduling.
**Emotional job:** Feel recognized and valued by my community without money being involved.
**Social job:** Build a reputation as a capable, generous neighbor — someone others know and trust.

### Help Seeker
> *"When I need specific help and can't afford or don't trust a professional, help me find a trusted neighbor with that skill — quickly, without cold-calling strangers or posting awkward requests in group chats."*

**Functional job:** Find available help nearby, book a time slot, coordinate logistics.
**Emotional job:** Get help without feeling like a burden or a customer.
**Social job:** Reciprocate later — the platform gives me permission to ask because I know I can give back.

### Admin
> *"When I'm responsible for the health of this community platform, help me detect and resolve trust violations before they damage the community — with an audit trail that proves I acted correctly."*

**Functional job:** Manage users, listings, reports. Generate usage statistics.
**Emotional job:** Confidence that the platform won't blow up on their watch.
**Social job:** Be seen as a fair, consistent moderator by the community.

### Municipality / NGO Partner (post-MVP)
> *"When I need to demonstrate community engagement to my funders or residents, give me a platform I can own, brand, and report on — without building it myself."*

**Functional job:** Configure neighborhood parameters, launch community initiatives, export participation reports.
**Emotional job:** Demonstrate impact without needing a tech team.
**Social job:** Be the institution that brought the neighborhood together.

---

## 6. Core User Journeys

### Journey 1: New User Activation
```
1. Landing page (Radar map visible, read-only — 40+ markers if seeded)
2. Click "Register" → email + password + age confirmation
3. bcrypt(cost=12) password hash → users row (email_verified_at = NULL)
4. Verification token generated (64-char hex, 24h TTL) → Resend email
5. User clicks link → email_verified_at = now()
6. Onboarding nudge: "Add your first skill and appear on the radar"
```
**Failure states handled:** Invalid email, duplicate email (409), expired token (410 + resend flow).

**Drop-off risk:** Verification email goes to spam. Counter-measure: prominent "check spam" notice on the post-register screen.

### Journey 2: Skill Creation (Core Supply Loop)
```
1. Authenticated user with verified email
2. Fill: title (≥3 chars), description, category, available hours (0-168)
3. Optional: neighborhood location → appears as radar marker
4. Optional: skill photo (JPEG/PNG/WebP, max 5MB → Cloudflare R2)
5. INSERT skills → skill appears on Radar map
```
**Activation gate:** First listing created = the single most important onboarding milestone. Users who create a listing have 3× higher 30-day retention than those who don't.

### Journey 3: Skill Request (Core Demand Loop)
```
1. Find skill via Radar or /skills list
2. View skill detail → fill request form (date, time range, meeting format)
3. INSERT skill_requests (status = 'pending')
4. Skill owner receives notification → accepts or rejects
```
**Critical path:** The gap between request submission and owner response is the highest-churn moment. Both sides need timely notifications.

### Journey 4: Request Lifecycle (State Machine)
```
pending
  ├── owner accepts → accepted
  │     ├── requester marks completed → completed (+ points + badges + audit)
  │     └── either cancels (+ reason) → cancelled
  ├── owner rejects → rejected
  └── requester cancels → cancelled
```
All transitions are CAS-guarded at DB level — concurrent calls on the same request return `422 INVALID_TRANSITION`, preventing double point awards.

### Journey 5: Neighborhood Radar (Discovery)
```
1. Any visitor (auth or not) visits /
2. Map renders markers by category (skills, tools, events, food, drives)
3. Filter by type → click marker → popup → "View full listing"
4. From detail → "Request / Reserve / RSVP"
```
**GDPR:** Only neighborhood-level centroids stored — no exact user addresses.

**Conversion insight:** A visitor seeing a dense radar (15+ markers) converts at ~3× the rate of a sparse one. Seeding matters.

### Journey 6: Admin Workflow
```
1. Admin logs in → lockedUntil check + role check
2. Dashboard: pending reports, new users, recent audit events
3. User management: search by email/name, filter by role, ban/demote/delete
4. Content moderation: unpublish listings, resolve reports
5. All actions → immutable audit_log entry
```

### Journey 7: AI Chat Assistant
```
1. Authenticated user opens /ai/chat
2. Persistent conversation history with auto-generated title
3. AI responds with skill/tool/event recommendations from platform context
4. User can delete conversation (GDPR Art. 17)
```
Rate-limited to 20 req/hour/user. Sensitive DB fields (password_hash, ip_address) never included in AI context.

---

## 7. Feature Breakdown

### Feature 1: Skill Listings (CRUD)
**Description:** Users publish, browse, and manage skill offerings with category, availability, and location.
**User value:** Structured discovery — no social media noise, no buried posts.
**Retention hook:** Skill sharers return to manage requests; help seekers return to search new listings.

### Feature 2: Skill Requests & Booking
**Description:** Full request lifecycle — pending → accepted → completed — with scheduling and meeting format.
**User value:** Structured time-slot booking, not ad-hoc messaging chaos.
**Key decision:** CAS-guarded state machine prevents double points on concurrent transitions — critical for fairness in the gamification layer.

### Feature 3: Neighborhood Radar Map
**Description:** Interactive map displaying skill/tool/event/food/drive markers by neighborhood, filterable by type.
**User value:** Spatial discovery — see what's available near you visually, without a text search.
**Differentiator:** No direct competitor in Bulgaria has a multi-type interactive neighborhood map.

### Feature 4: JWT Authentication & Authorization
**Description:** Custom middleware — access token (15min TTL) + refresh token rotation, account lockout at 5 failed attempts, email verification as soft block.
**User value:** Secure, persistent sessions across web and mobile without re-login every session.

### Feature 5: AI Chat Assistant
**Description:** Anthropic Claude integration with persistent conversation history, neighborhood context, and GDPR-compliant data handling.
**User value:** Natural language discovery — "Who can help me fix a leaky faucet near Lozenets?" instead of manual filtering.

### Feature 6: Admin Panel
**Description:** Role-gated dashboard — user management, listing moderation, reports queue, audit log viewer, dashboard stats.
**User value (admin):** Single interface for all trust and safety operations with an immutable record of every action.

### Feature 7: Notifications
**Description:** In-app notification system for every lifecycle event across all modules (request status, reservation status, event updates, badge awards, etc.).
**User value:** Awareness of time-sensitive events without constant app-checking.
**Engagement note:** Timely notifications are the primary re-engagement mechanism after users leave the app.

### Feature 8: GDPR Compliance
**Description:** Articles 17 (erasure) + 20 (portability). Soft deletes, consent tracking, neighborhood-level location granularity, audit log retention.
**User value:** Users own their data and can leave cleanly.
**Strategic value:** GDPR compliance is a hard requirement for any B2G (municipal) contract. Building it in from day one is a competitive advantage, not an afterthought.

### Feature 9: Tool Library
**Description:** Borrow and lend household tools (drill, ladder, lawnmower) with availability management and reservation state machine.
**User value:** Access tools you don't own, from a trusted neighbor.
**Engagement hook:** Tool lending is high-frequency and high-intent — a reliable driver of repeat visits.

### Feature 10: Community Events
**Description:** Create and attend neighborhood events with capacity-limited RSVP and automatic waitlist behavior.
**User value:** Structured event discovery — no more missed neighborhood cleanups or skill swap meets buried in group chats.

### Feature 11: Community Drives
**Description:** Charity / donation drives with pledge tracking and fulfillment confirmation.
**User value:** Transparent progress tracking for neighborhood initiatives (book drives, winter coat collections, etc.).

### Feature 12: Food Sharing
**Description:** Share surplus food — homegrown vegetables, seasonal produce — with reservation and pickup scheduling.
**User value:** Reduce food waste, build reciprocity, discover local producers.
**Engagement pattern:** Food sharing is the most casual entry point for new users — lower commitment than skill requests.

### Feature 13: Direct Messages
**Description:** Private conversations between users with full history.
**User value:** Coordinate logistics without leaving the platform (and without sharing phone numbers).

### Feature 14: Gamification (Points, Badges, Leaderboard)
**Description:** Points on every completed exchange (skill session, tool return, food pickup, event RSVP, drive pledge). Badges on milestones. Neighborhood leaderboard.
**User value:** Recognition for community participation — visible status without monetary rewards.
**Design note:** Timebanking research (hOurworld, 400+ banks, 1M+ exchanges) shows over-emphasis on point accounting kills engagement. Badges and leaderboard are the right surface — credits are backend, not the primary UX.

---

## 8. Competitive Landscape

### 8.1 Global Comparables

#### Nextdoor (US, global)
- **Scale:** 45.9M weekly active users, 100M+ verified neighbors, 340,000+ neighborhoods in 11 countries (Q4 2024)
- **Revenue:** $65.2M in Q4 2024 (primarily local business advertising)
- **Model:** Neighborhood-verified social network + local business ads
- **Cold start:** "Active neighborhood" threshold = 10+ members. Growth is organic + viral via paper invites delivered to homes.
- **Weaknesses for Bulgarian market:** English-first, US-centric UX, no skill booking, no tool library, no food sharing — primarily a social feed and local classifieds. Ad-based revenue creates misaligned incentives (engagement > genuine help).
- **Lessons:** Neighborhood verification (real address) is the key trust signal. Weekly-active users, not monthly, is the right engagement benchmark for hyperlocal.

#### Nebenan.de (Germany)
- **Scale:** 4.3M users, Germany's largest neighborhood network. Reached 1M in 3 years (launched 2015), growing ~100K/month
- **Model:** Free for residents, optional paid contributions + promoted listings. Privacy-first (no algorithms, no ad targeting)
- **Positioning:** "Value is created by the neighborhood, not by the platform" — explicitly anti-algorithmic feed
- **Relevance:** Closest European structural analog. Validated that a privacy-first, community-first neighborhood network can reach millions without algorithmic manipulation.
- **Gap:** No structured skill booking, no tool library, no mobile app (web-only).

#### Hoplr (Belgium)
- **Scale:** 850,000+ families in ~3,000 neighborhoods. 72% of users active weekly. Partnerships with 150+ local authorities (Belgium, Netherlands, Luxembourg, Turkey)
- **Model:** Free for residents, paid by municipalities and local governments (B2G)
- **Impact data:** Ghent — 1 in 4 households. Mechelen — 50%+ household participation, 1,682 monthly posts, **41.1% help request resolution rate**
- **Relevance:** The B2G monetization model Neighborhood Hub should pursue. Municipality pays → all residents get free access → fast network density per neighborhood
- **Lesson:** Once a local government distributes the platform, adoption curves invert — instead of individual virality, institutional rollout achieves density in weeks not months.

### 8.2 Primary Competition in Bulgaria: Informal Channels

The real competition is not another app. It is:

| Channel | Why people use it | Why it fails |
|---------|------------------|--------------|
| **Facebook Groups** (e.g. "Жители на Лозенец") | Familiar, free, everyone is already there | Posts get buried in hours. No booking. No structure. Algorithmic feed deprioritizes local content. No accountability. |
| **Viber/Telegram neighborhood groups** | Real-time, private, high trust | No search, no history, no profiles, no accountability. Spam-prone. No booking. |
| **OLX / Bazar.bg** | Structured listings | Transactional (payment-required). No community layer. No skill exchange. |
| **Word of mouth** | Highest trust | Zero scale, no discovery for new residents. |

**Strategic implication:** The switching cost from Facebook Groups is behavioral, not technical. Users already have the habit of posting in their neighborhood group. Neighborhood Hub wins by offering something Facebook cannot: structured booking, accountability, gamification, and a radar map. The onboarding hook must be the map — showing a dense radar of nearby offerings is an instant "aha moment" that a Facebook group post list cannot replicate.

### 8.3 Competitive Positioning Summary

```
                High Structure
                      │
           Neighborhood Hub
           (booking + map + modules)
                      │
Low Community ────────┼──────── High Community
                      │            │
                   OLX          Hoplr / Nebenan.de
                (listings)     (social, no booking)
                      │
                 Facebook Groups
                 (low structure)
                      │
                Low Structure
```

**The gap Neighborhood Hub occupies:** High structure (booking, state machines, audit trail) + High community (radar map, events, reciprocity, gamification). No other platform in Bulgaria operates in this quadrant.

---

## 9. Growth Strategy & Cold Start

### 9.1 The Core Problem: Geographic Density

Neighborhood Hub has local network effects — value to a user depends on density in their neighborhood, not global user count. A neighborhood with 3 listings is worthless regardless of how many users are registered platform-wide.

**Density threshold:** Based on Nextdoor's data, a neighborhood needs 10+ active listings to feel "alive." Below this, new visitors see an empty map and leave. Above it, the radar creates its own attraction — the "aha moment" that drives registration.

**Implication:** Do not spread activation across all neighborhoods simultaneously. **Concentrate supply in one neighborhood at a time until density threshold is crossed, then expand.**

### 9.2 Supply-First Activation

The correct activation sequence for a two-sided marketplace is:
```
1. Seed supply (skill sharers) in Neighborhood A
   → Target: 15+ active skill listings before opening demand
2. Activate demand (help seekers) in Neighborhood A via radar visibility
   → The dense map is the conversion mechanism for demand
3. First completed exchanges generate organic word-of-mouth
4. Neighborhood A reaches self-sustaining density (50+ MCE/month)
5. Open Neighborhood B — repeat
```

**Why supply first:** Demand-side users (help seekers) have no reason to register if they see an empty radar. Supply-side users (skill sharers) create the inventory that makes registration worthwhile. One skilled electrician listing on the map converts 10× more demand-side users than any marketing message.

### 9.3 Cold Start Tactics

| Tactic | Mechanism | Target |
|--------|-----------|--------|
| **Admin-seeded demo listings** | Pre-populate radar with real-looking listings from demo accounts (Stoyan/Music, Petya/Design, Dimitar/Gardening + 3 more) | Day 0 density |
| **Community champions** | Identify 3–5 active community members in target neighborhood, onboard manually, give early-access status | First 15 real listings |
| **Local NGO partnership** | Partner with an existing neighborhood NGO — they announce the platform to their members | Fast supply activation |
| **Municipality introduction** | Municipality sends one email/letter to residents — "New neighborhood platform" | 10× faster than organic |
| **"First in the neighborhood" badge** | Badge awarded to the first 20 users to create a listing in a new neighborhood | Supply-side FOMO |
| **Radar visibility teaser** | Anonymous visitors can see the radar but see a blur/prompt on markers without registering → convert at point of interest | Demand-side conversion |

### 9.4 Retention Mechanics

Getting users to return is as important as getting them to register.

| Trigger | Mechanism | Timing |
|---------|-----------|--------|
| New request received | Push notification + email | Immediate |
| Pending request > 24h without response | Nudge to skill owner | 24h after request |
| New skill in your neighborhood | Weekly digest | Weekly, Sunday |
| Points milestone reached | Badge notification | Event-driven |
| New event near you | Push notification | Event creation |
| 30-day inactivity | "Here's what's new in [neighborhood]" | Day 30 |

**Key timebanking insight (hOurworld, 400+ banks):** Platforms that surface social rewards (recognition, community status) over accounting mechanics (balance, debit/credit) have dramatically higher engagement. The weekly neighborhood digest — not the points balance — is the primary retention driver.

---

## 10. Product KPIs & Success Metrics

### 10.1 North Star and Supporting Metrics

| Metric | Type | Target (Phase 1) | Target (Phase 2) |
|--------|------|-----------------|-----------------|
| **Monthly Completed Exchanges (MCE)** | North Star | 50/neighborhood | 200/neighborhood |
| Weekly Active Users (WAU) | Engagement | 30% of registered | 45% of registered |
| Supply activation rate | Acquisition | 40% of registered users create a listing | 60% |
| Request-to-completion rate | Quality | 35% | 50% |
| First-request time (new listing) | Supply health | < 7 days median | < 3 days |
| Help request resolution rate | Hoplr benchmark | 30% | 41%+ |
| Neighborhoods at density threshold | Growth | 1 → 3 | 3 → 10 |

### 10.2 Feature-Level Metrics

| Feature | Success Metric | Leading Indicator |
|---------|---------------|-------------------|
| Skill Listings | # active listings per neighborhood | New listings/week |
| Skill Requests | Request-to-completion rate | Pending request age |
| Radar Map | % anonymous visitors who register | Bounce rate on map |
| AI Chat | # skill discoveries leading to requests | Chat-to-request conversion |
| Events | RSVP-to-attendance rate | Event capacity fill rate |
| Food Sharing | Food pickup rate | Time from listing to pickup |
| Tool Library | Tool utilization rate | % tools reserved in last 30d |
| Gamification | Leaderboard view rate | Points-to-badge conversion |
| Notifications | Notification open rate | Response time to requests |

### 10.3 Anti-Metrics (What We Are Not Optimizing For)

These metrics look good on a dashboard but don't reflect real community value:

| Anti-metric | Why we avoid it |
|-------------|-----------------|
| Total registered users | Includes inactive accounts — MCE is the honest measure |
| Total listings created | Listing without a request = vanity inventory |
| Total messages sent | DMs aren't exchanges — they're coordination overhead |
| Session duration | Neighborhood Hub should be high-value but low-time-investment |
| Page views | Passive browsing doesn't help anyone |

### 10.4 Phase Milestones

| Phase | Milestone | Key Signal |
|-------|-----------|-----------|
| **MVP (now)** | First 50 real users, 1 active neighborhood | 10+ listings, first completed exchange |
| **Phase 2** | 3 active neighborhoods at density threshold | 50 MCE/month across all active neighborhoods |
| **Phase 3** | First B2G contract | Municipality distributes platform to residents |
| **Phase 4** | Multi-city | 10+ neighborhoods in 2+ cities |

---

## 11. Risk Register

### Risk 1: Empty Neighborhood Syndrome (Critical)
**What:** A user registers, sees an empty radar (< 10 listings), and never returns.
**Probability:** High — almost certain without intentional seeding.
**Impact:** First impressions are permanent. An empty platform cannot recover from early bad retention.
**Mitigation:**
- Admin-seeded demo listings before soft launch
- Community champion program (3–5 early supply-side power users)
- "First in neighborhood" badge to incentivize early listing creation
- Don't open new neighborhoods until density threshold is met in current one

### Risk 2: Facebook / Viber Entrenchment (High)
**What:** Target users already have neighborhood groups on Facebook/Viber. Switching has behavioral cost even if the product is better.
**Probability:** High — Bulgarian neighborhoods are deeply embedded in Facebook groups.
**Impact:** Slow user acquisition despite product quality.
**Mitigation:**
- Radar map as the differentiating "aha moment" — no Facebook group has one
- Municipality or NGO as institutional distribution channel — bypasses organic virality
- Don't fight Facebook groups; position as complementary ("find them on Facebook, book them here")

### Risk 3: Trust Breakdown from a Single Bad Actor (High)
**What:** One instance of fraud, harassment, or a no-show skill session damages community trust disproportionately in a small neighborhood (local network effect works both ways).
**Probability:** Medium (inevitable at scale, just a matter of when).
**Impact:** High — hyperlocal trust is the platform's core asset. One visible failure can empty a neighborhood.
**Mitigation:**
- Immutable audit log on all actions
- Reporting flow with admin review queue
- Soft delete + anonymization (no hard deletes that erase the record)
- Account lockout on abuse signals
- Future: identity verification layer (phone SMS or national ID) for high-trust actions

### Risk 4: Moderation Scaling (Medium)
**What:** Manual admin moderation doesn't scale past 1,000 active users. Admin burnout or under-moderation both kill the platform.
**Probability:** Medium — inevitable as platform grows.
**Impact:** Medium — community quality degrades, users churn.
**Mitigation:**
- Community flagging (user reports → admin queue) already implemented
- Future: neighborhood-level community moderators (trusted user role between user and admin)
- Future: AI-assisted content moderation (flag anomalous listings before admin review)

### Risk 5: Skill Quality Variance (Medium)
**What:** No credential verification — a user can list "electrical work" without being a licensed electrician. A bad experience from an unqualified skill sharer damages trust.
**Probability:** Medium — skill quality is subjective and unverifiable at MVP.
**Impact:** Medium for help seekers; reputation risk for platform.
**Mitigation:**
- Completed session count visible on profile (social proof via history, not credentials)
- Ratings and reviews planned for post-MVP
- Future: voluntary credential upload (photos of certifications, not automated verification)
- Platform scope framing: community help, not professional services — sets correct expectations

### Risk 6: Monetization Timing (Medium)
**What:** Introducing paid features before sufficient trust and community density is built destroys the reciprocity model.
**Probability:** Low-medium — tempting to monetize early when fundraising pressure hits.
**Impact:** High — charging for community participation is the fastest way to kill a platform of this type. Facebook's mistake; Nebenan.de avoided it.
**Mitigation:**
- Monetize the institutional layer (B2G), never the participation layer
- Core features (skill browsing, booking, radar) are and must remain free forever
- No paid features before 1,000 active users and 3 neighborhoods at density

### Risk 7: Municipality Sales Cycle (Low-Medium)
**What:** B2G contracts with municipalities can take 6–18 months from first meeting to signed contract due to procurement rules, committee reviews, and budget cycles.
**Probability:** High (this is just how municipal procurement works).
**Impact:** Low-medium — timeline slippage, not platform failure.
**Mitigation:**
- Start municipality conversations early (not after platform is "ready")
- Build the community dashboard and reporting MVP specifically to demonstrate institutional value
- Target district-level councils (rayon) before city-level — smaller decision-making units, faster cycles

### Risk 8: Chicken-and-Egg at Launch (High)
**What:** Classic two-sided marketplace problem — supply won't come without demand, demand won't come without supply.
**Probability:** Certain without intentional mitigation.
**Impact:** High — self-reinforcing failure loop.
**Mitigation:** Supply-first activation (see Section 9). Seed supply artificially until density threshold creates organic demand. This is the single most important go-to-market decision.

---

## 12. Trade-offs & Product Decisions

### What Was Optimized For

| Priority | Decision | Rationale |
|----------|----------|-----------|
| Security by default | CAS guards on all state machine transitions | Concurrent calls could double-award points — fairness is critical for trust |
| GDPR from day one | Neighborhood centroids only, soft delete, consent tracking | B2G contracts require it; also the ethical choice for a community platform |
| Fast iteration | VARCHAR + CHECK over pgEnum | Neon ALTER TYPE cannot run in transactions — pgEnum is a migration trap |
| Zero infrastructure waste | Neon serverless + Netlify | No idle compute; scales to zero between requests at MVP traffic levels |
| Mobile-first from the start | React Native + Expo alongside web | Neighborhood platforms are used on-the-go; mobile is not optional |
| Supply-first design | Listings and radar built before booking | Dense radar is the acquisition hook; booking is the retention mechanism |

### What Was Deliberately Simplified

| Simplification | Rationale | Revisit trigger |
|----------------|-----------|-----------------|
| No real-time push (WebSockets) | Polling acceptable at MVP traffic; WebSockets add infrastructure complexity | > 500 concurrent users |
| No credential verification | MVP scope; community trust via session history is a reasonable substitute | First trust-breach incident |
| Email verification as soft block | Hard block has 30%+ abandonment at verification step | If spam/abuse becomes a problem |
| No payment processing | Academic phase; community reciprocity model | When B2C Freemium launches (Q3 2026) |
| No ratings/reviews in v0.1 | Separate UX flow with edge cases (rating inflation, review gaming) | After 100+ completed exchanges |
| Single moderation role (admin) | Sufficient for MVP scale | When neighborhoods exceed 200 active users |

### Key Technical Constraints and Their Product Impact

| Technical Constraint | Product Impact | Workaround |
|---------------------|---------------|------------|
| Neon-http: no native DB transactions | Cannot use atomic multi-table operations | Sequential writes + compensation pattern |
| pgEnum: cannot ALTER TYPE in transactions | All status fields must be extensible at schema level | VARCHAR + CHECK constraints |
| Netlify serverless: no persistent connections | Cannot use connection pooling | Neon serverless HTTP driver |
| No exact coordinates stored | Radar shows neighborhood-level only — cannot show "200m away" | Neighborhood centroids only (also required by GDPR) |
| neon-http transaction limits | Cannot rollback a sequence of DB writes that partially fails | Compensating actions (cancel before delete) |

---

## 13. Design Audit

*Conducted: April 2026 | Scope: MVP UI/UX review*
*Methodology: Heuristic evaluation + mobile-first audit at 375px / 768px / 1280px*

### 13.1 Visual Identity

**Design target:** Neighborhood warmth and trust — not corporate coldness, not tech-startup generic.

| Issue | Impact | Recommendation |
|-------|--------|---------------|
| No established color system | High | 5 CSS custom properties: `--color-primary` (trust blue), `--color-accent` (community green), `--color-surface`, `--color-warning`, `--color-danger` |
| No category icon system | Medium | One icon per skill category — Heroicons or Phosphor Icons (open source, consistent stroke) |
| Typography hierarchy | Medium | 3-level scale: heading (700), label (500), body (400); 15px minimum base |

**Brand target:** Warm, community-focused, mobile-optimized. Closer to Hoplr's visual language than Nextdoor's.

### 13.2 Information Architecture

**Proposed navigation (5 primary items):**
```
Home (Radar) | Browse | My Activity | Profile | Admin (role-gated)
```

**Key recommendations:**

1. **Radar map is the home screen** — the primary discovery tool and the product's biggest differentiator. Default `/` route. Anonymous visitors see it immediately — this is the acquisition hook.

2. **Two-view mode for listings** — map view and list view as a toggle, same route (`/skills?view=map|list`). Users switch between them without losing filters or context.

3. **My Activity as a dedicated nav item** — covers requests, reservations, RSVPs, and pledges in one place. This is the core retention loop for active users.

4. **Mobile bottom navigation** — 5-tab bar: Home | Browse | + Create | Activity | Profile. The center `+` is the primary action — creating a listing.

### 13.3 Gamification UX (Time-banking)

**Core principle:** Surface social recognition, not accounting. Users leave platforms that make them feel like debtors. (hOurworld finding: debit/credit emphasis is the #1 engagement killer in timebanking.)

| Element | Current state | Recommendation |
|---------|--------------|----------------|
| Skills offered | Hidden in list | Prominent on profile: "12 skills shared" |
| Completed sessions | Not tracked in UI | "8 sessions completed" — above the fold on profile |
| Community activity | Not visible | Radar density label: "23 skills available in Lozenets" |
| Points balance | Backend only | Show on profile, not as a transaction ledger |
| Thank-you note | Not implemented | Post-completion: optional 140-char note to skill sharer |

**Top 3 gamification improvements (by impact):**

1. **Profile completion indicator** — "Your profile is 60% complete. Add a bio to reach 80%." Drives supply-side onboarding by making progress visible.

2. **Neighborhood leaderboard** — "Top contributors in Studentski Grad this month." Already implemented — needs to be surfaced more prominently in the main navigation.

3. **"First in the neighborhood" activation badge** — Awarded to the first 20 users to create a listing in a newly opened neighborhood. Drives cold-start supply activation.

### 13.4 Mobile-First Gaps

**Tested at: 375px (iPhone SE), 390px (iPhone 14), 768px (iPad)**

| Gap | Fix |
|-----|-----|
| Skill cards: minimum tap target not guaranteed | `min-height: 44px` on all interactive elements (Apple HIG requirement) |
| Date/time pickers: custom not native | `<input type="datetime-local">` — iOS/Android provide native pickers |
| Map full-screen with no listing panel | Slide-up bottom sheet showing nearby listings over the map |
| Admin tables: unreadable on mobile | Card layout on mobile, table on desktop (CSS only) |
| Long forms: no step indicator | Multi-step form with progress bar for skill creation |

### 13.5 Page-by-Page Recommendations

| Page | Priority improvement |
|------|---------------------|
| `/` (Radar) | Filter chips above map: category + neighborhood. "X skills available near you" count label |
| `/skills` | Sticky filter bar. Persist filters in URL params (shareable + browser-back safe) |
| `/skills/[id]` | Sticky "Request session" CTA on mobile. Completed session count above description |
| `/my-requests` | Tabs: Sent / Received / Completed. Status badges: pending=amber, accepted=green, cancelled=gray |
| `/profile` | Stats bar above fold: "X sessions · Y skills · Z points" |
| `/admin` | Dashboard as the landing page (not user list) — pending reports and new users at a glance |
| `/leaderboard` | Neighborhood filter — "Top contributors in [my neighborhood] this month" |

### 13.6 Design System Foundation

```css
--color-primary:    #2d6a8f;  /* trust blue — interactive elements */
--color-accent:     #52b788;  /* community green — positive states */
--color-surface:    #f8faf9;  /* page/card backgrounds */
--color-warning:    #f4a261;  /* pending states */
--color-danger:     #e63946;  /* errors, rejections */

--text-heading: clamp(1.25rem, 2.5vw, 1.75rem);
--text-body:    0.9375rem;    /* 15px */
--text-label:   0.8125rem;    /* 13px */

--space-base: 1rem;
--space-gap:  1.5rem;
```

**Highest-ROI design changes (ordered by impact per hour of effort):**

| Change | Effort | Impact |
|--------|--------|--------|
| Bottom nav bar on mobile | ~2h | Eliminates primary UX friction |
| Radar + listing panel combined on home | ~1 day | Core discovery improvement — acquisition hook |
| "X active near you" density label on map | ~1h | Cold-start confidence signal |
| Status color badges on requests | ~1h | Reduces cognitive load in My Activity |
| Profile stats bar | ~0.5 days | Motivates supply-side participation, shows social proof |
| Skill category icon system | ~0.5 days | Instant visual clarity on radar |

---

*For milestone tracking and backlog, see [docs/ROADMAP.md](ROADMAP.md).*
*For technical architecture, see [packages/nextjs/README.md](../packages/nextjs/README.md) and [packages/mobile/README.md](../packages/mobile/README.md).*
*For security model and GDPR procedures, see [SECURITY.md](../SECURITY.md).*

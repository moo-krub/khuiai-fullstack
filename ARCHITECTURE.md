# Khui AI System Architecture Specification

## 🏗️ 1. Architecture Overview

**Khui AI** is engineered around a high-throughput, low-latency conversational architecture built with **Next.js 16.5 (App Router + Turbopack)**, **React 19.3**, **Server-Sent Events (SSE)**, **Prisma ORM 5.22**, and a **zero-dependency Native Rust Core Engine (`rust/khui-engine`)** running as a local HTTP/1.1 sidecar.

```mermaid
graph TD
    Client["Client Browser / Mobile Web (React 19.3)"]
    Ingress["Next.js 16.5 Middleware & Turbopack Router"]
    
    subgraph CoreApplication["Application Runtime (Node.js 20+)"]
        AuthService["Auth & Token Version Guard (JWT)"]
        RateLimitService["Token Bucket Rate Limiter"]
        SSEStreamer["SSE Real-time Chat Streaming Service"]
        PromptEngine["Sliding Window Prompt Assembler"]
        RPParser["Roleplay Markup AST Engine"]
        EconomyEngine["Virtual Coin Ledger & Missions"]
    end
    
    subgraph ExternalServices["External LLM Providers"]
        OpenAI["OpenAI (GPT-4o / GPT-4o-mini)"]
        OpenRouter["OpenRouter (Claude 3.5 / Llama 3)"]
        Ollama["Local LLM (Ollama / vLLM)"]
        MockStreamer["Deterministic Thai Mock Streamer"]
    end
    
    subgraph RustSidecar["Native Rust Sidecar (127.0.0.1:4001)"]
        RustHTTP["Multi-Threaded TCP/HTTP Server"]
        RustRP["UTF-8 Roleplay AST Parser"]
        RustAffinity["Thai/EN Emotion & Affinity Engine"]
        RustBench["10k-Iter Live Benchmark"]
    end

    subgraph DataTier["Persistence Layer"]
        Prisma["Prisma ORM Client"]
        Database[("SQLite / PostgreSQL Engine")]
    end
    
    Client -->|HTTP / SSE Connection| Ingress
    Ingress --> AuthService --> RateLimitService
    RateLimitService --> SSEStreamer
    
    SSEStreamer --> PromptEngine
    SSEStreamer -.->|"POST /analyze-affinity (250ms timeout + TS fallback)"| RustHTTP
    RustHTTP --> RustRP
    RustHTTP --> RustAffinity
    RustHTTP --> RustBench
    PromptEngine --> OpenAI
    PromptEngine --> OpenRouter
    PromptEngine --> Ollama
    PromptEngine --> MockStreamer
    
    OpenAI -.->|Delta Chunks| SSEStreamer
    OpenRouter -.->|Delta Chunks| SSEStreamer
    Ollama -.->|Delta Chunks| SSEStreamer
    MockStreamer -.->|Delta Chunks| SSEStreamer
    
    SSEStreamer --> RPParser
    RPParser -.->|Structured SSE stream| Client
    
    AuthService --> Prisma
    EconomyEngine --> Prisma
    Prisma --> Database
```

---

## ⚡ 2. Real-Time SSE Chat Streaming & Context Sliding Window

The real-time conversation interface uses **Server-Sent Events (SSE)** instead of WebSockets. SSE provides unidirectional, sub-second text streaming over standard HTTP/2 connections with zero WebSocket reconnection overhead and native HTTP middleware support.

### 2.1 Sequence Diagram: Chat Stream & State Persistence

```mermaid
sequenceDiagram
    autonumber
    actor User as User Browser
    participant API as Next.js API (/api/conversations/[id]/messages)
    participant Context as Prompt Assembler & Sliding Window
    participant LLM as AI Provider (OpenAI / OpenRouter / Mock)
    participant DB as Prisma Database

    User->>API: POST /messages { content: "สวัสดีครับ" }
    API->>DB: Save User Message
    API->>Context: Fetch System Prompt + Character Persona + Sliding History
    Context->>Context: Calculate Token Budget (Max 4,000 tokens)
    Context->>LLM: Stream Chat Completion Request
    
    loop Stream Delta Chunks
        LLM-->>API: SSE chunk: "data: {\"content\": \"...\"}\n\n"
        API-->>User: Relay SSE chunk in real-time
    end
    
    API->>DB: Persist Completed Assistant Message to DB
    API->>DB: Update Conversation Romance/Intimacy & Character chat_count
    API-->>User: SSE stream closed (data: [DONE])
```

---

## 🎭 3. Roleplay Markup Syntax & AST Parser

Conversations support rich, formatted roleplay expressions through a custom regular expression parser (`src/lib/rp-markup.ts`):

| Syntax Pattern | Semantic Meaning | Rendered UI Style |
| :--- | :--- | :--- |
| `*ยิ้มอย่างอ่อนโยนแล้วเดินเข้ามาใกล้*` | **Narration / Action** | Italic, muted slate color (`text-slate-400 italic`) |
| `"สวัสดีจ้ะ สบายดีไหม?"` | **Spoken Dialogue** | Bright, primary text color (`text-slate-100 font-medium`) |
| `[💭 หวังว่าจะไม่รู้ความลับนะ...]` | **Internal Monologue / Thought** | Collapsible spoiler bubble with thought emoji |

---

## 📈 4. Relationship Progression State Machine

Every conversation maintains an independent relationship state with the character:

```mermaid
stateDiagram-v2
    [*] --> Stranger: Initial Conversation Created
    
    Stranger --> Acquaintance: Romance & Intimacy > 200
    Acquaintance --> CloseFriend: Romance & Intimacy > 600
    CloseFriend --> Sweetheart: Romance > 1200, Intimacy > 1000
    Sweetheart --> Soulmate: Romance > 2500, Intimacy > 2200

    state Stranger {
        RomanceLow: Meter 0 - 20%
        StatusLabel1: "คนแปลกหน้า"
    }

    state CloseFriend {
        RomanceMid: Meter 40 - 60%
        StatusLabel2: "เพื่อนสนิท"
    }

    state Soulmate {
        RomanceMax: Meter 100%
        StatusLabel3: "คู่ชีวิต"
    }
```

---

## 🗃️ 5. Entity Relationship Diagram (Prisma)

```mermaid
erDiagram
    User ||--o{ Character : creates
    User ||--o{ Conversation : holds
    User ||--o{ Gift : sends
    User ||--o{ Comment : writes
    User ||--o{ Report : files
    
    Character ||--o{ Conversation : participates
    Character ||--o{ CharacterImage : contains
    Character ||--o{ CharacterEmoji : expresses
    Character ||--o{ CharacterQuest : offers
    Character ||--o{ Comment : receives
    
    Conversation ||--o{ Message : records
    Universe ||--o{ Character : groups
```

---

## 🛡️ 6. Security, Rate Limiting & Token Revocation

1. **Instant Session Invalidation (`token_version`):** When a user logs out or changes credentials, their `token_version` in the database increments, rendering all previously issued JWT tokens instantly invalid across all devices.
2. **Sliding-Window Token Bucket:** Protects AI streaming endpoints from denial-of-service and brute-force attacks by restricting users to configured request quotas per minute.
3. **Adult (18+) Gate:** Enforces adult content disclaimers and hides explicit personas from general discovery feeds unless explicitly opted-in by authenticated readers.

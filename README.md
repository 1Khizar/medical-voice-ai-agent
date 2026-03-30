# Clara: Multi-Channel AI Medical Assistant
**The Intelligent Bridge Between Patients and Healthcare Excellence**

![Clara UI Preview](clara_preview.png)

Clara is a production-grade, multi-channel AI ecosystem designed for **Quaid-e-Azam International Hospital**. It automates front-desk operations, appointment scheduling, and patient inquiries through a unified intelligent interface, operating across Web Voice, Web Chat, and WhatsApp.

---

## 🩺 System Capabilities & Architecture

### 🎙️ 1. Real-Time Voice Assistant
*   **Low-Latency Interaction**: Powered by **LiveKit Realtime** and **Google’s Realtime Model** for human-like voice conversations.
*   **AEC & VAD Optimization**: Custom audio warmup and Voice Activity Detection (VAD) logic ensure the agent listens naturally and avoids interruptions.
*   **Professional Persona**: Dedicated instructions for a warm, concise, and empathetic hospital representative.

### 📱 2. WhatsApp Voice-to-Voice Integration
*   **Asynchronous AI Processing**: A custom bridge that allows patients to send voice notes via WhatsApp and receive intelligent responses.
*   **LangGraph Orchestration**: Uses **LangGraph** to maintain complex state and context across messaging sessions, ensuring reliable booking flows.
*   **Groq Acceleration**: Backed by **Llama-3.3-70B** on Groq for sub-second response generation.

### 📊 3. Secure Enterprise Management
*   **Comprehensive Backend**: Built on **FastAPI**, featuring robust REST endpoints for scheduling, cancellation, and record retrieval.
*   **Admin Dashboard**: A secure React interface for hospital administrators to monitor appointment trends, manage patient records, and export data.
*   **Relational Integrity**: Uses **SQLAlchemy (SQLite)** for centralized, ACID-compliant data management across all channels (Voice, Web, WhatsApp).

---

## 🔐 Security & Compliance
*   **Authentication**: Secure password hashing via SHA-256 for patient and admin portals.
*   **Authorized Access**: Uses **LiveKit JWT Tokens** generated on-the-fly for high-security WebRTC media sessions.
*   **Transactional Safety**: Every booking requires a multi-step confirmation flow within the agent logic to prevent "hallucinated" or duplicate appointments.

---

## 🛠️ Project Structure
```text
├── backend.py                 # Main FastAPI Hospital Management Server
├── livekit_voice_agent.py     # Real-time WebRTC Voice Worker (Web Voice)
├── livekit_bridge.py          # WhatsApp-to-LiveKit Audio Bridge logic
├── agent.py                   # LangGraph Orchestrator for Messaging & CLI
├── database.py                # SQLAlchemy Data Models & Initialization
├── tools.py                   # Medical toolsets for Booking/Availability
├── whatsapp_integration.py    # Meta Cloud API implementation
└── frontend/                  # React-based Admin & Patient Dashboards
```

---

## ⚡ Execution Guide

### 1. Requirements
*   **Python 3.10+** (Managed with `uv`)
*   **Node.js 18+**
*   **LiveKit Cloud** & **Meta WhatsApp Cloud API** credentials

### 2. Implementation Execution
To run the full Clara ecosystem, execute the following in separate environments:

**Terminal 1 (Backend API):**
```bash
uv run backend.py
```

**Terminal 2 (Voice AI Worker):**
```bash
uv run livekit_voice_agent.py dev
```

**Terminal 3 (Frontend User Interface):**
```bash
cd frontend && npm install && npm run dev
```

---

### 🦾 Author
**Khizar Ishtiaq**  
*AI Engineer*  
[LinkedIn Profile](https://www.linkedin.com/in/khizar-ishtiaq-)

---
*© 2026 Quaid-e-Azam International Hospital | AI Medical Assistant Project*

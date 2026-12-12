# ImmuniTrack (INDIAsha) 🛡️👶🤖

> **AI-Powered Child Immunization Tracking, Dropout Risk Prevention & Health Chatbot System**  
> Developed for Accredited Social Health Activists (ASHA workers) and parents in India to predict immunization dropout risks, manage field tasks, answer health queries using a specialized RAG chatbot, and send multi-stage automated SMS & Voice alerts to parents.

---

## 📌 Project Overview

**ImmuniTrack (INDIAsha)** is an advanced web and AI ecosystem designed to address child immunization dropouts and health information gaps in India. By integrating real-time demographic, maternal, and location data, ImmuniTrack predicts the likelihood of a child missing upcoming vaccine doses and categorizes children into actionable risk tiers (**High**, **Medium**, **Low**).

Additionally, ImmuniTrack features a dedicated RAG Health Assistant (**Abha AI**) built on LangGraph, ChromaDB, and Groq LLMs. The chatbot provides verified answers to child & maternal health and immunization questions directly sourced from official dataset guidelines (`dataset_english.pdf`).

---

## ✨ Key Features

- 🎯 **ML-Powered Dropout Risk Scoring**: Instantly evaluates dropout probability based on past missed/late doses, hospital distance, maternal education, birth location, and ANC visits.
- 💬 **Abha AI (Child & Parent Health RAG Chatbot)**: Interactive AI chatbot powered by LangGraph, ChromaDB, and Groq (`openai/gpt-oss-120b`). Provides context-bound responses from official health datasets with strict safety guardrails.
- 📋 **Dynamic Priority Queue**: Automatically ranks children by urgency (Risk Tier + Dropout Probability) so ASHA workers can prioritize home visits effectively.
- 📞 **Automated Multi-Stage Reminders**: Scheduled Twilio background engine dispatches Voice Calls and SMS messages at 4 key milestones: **1 Month**, **1 Week**, **2 Days**, and **On Due Date**.
- 📊 **Interactive Dashboards & Analytics**: Real-time tracking of total children, vaccination completion rates, vaccine stock usage, stock expiry timelines, and weekly visit performance using Recharts.
- 📝 **Field Task Management & CSV Export**: Automatically generates tasks for High/Medium risk follow-ups with single-click completion updates and CSV streaming export.
- 💉 **Vaccination Timeline Tracking**: Complete dose-by-dose status visualization for every child record.

---

## 🛠️ Technology Stack

### Backend & API Core
- **Framework**: Python 3.10+ / [FastAPI](https://fastapi.tiangolo.com/)
- **Database**: [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) with `motor` (Async driver)
- **Background Scheduler**: [APScheduler](https://apscheduler.readthedocs.io/)
- **Telephony / Alerts**: [Twilio REST API](https://www.twilio.com/) (Voice Webhooks & SMS)
- **ML / Analytics**: In-house scoring engine + Scikit-Learn pipeline

### AI RAG Chatbot Engine
- **Orchestration**: [LangGraph](https://github.com/langchain-ai/langgraph) workflow engine
- **Embeddings**: `sentence-transformers/all-MiniLM-L6-v2`
- **Vector Database**: [ChromaDB](https://www.trychroma.com/)
- **LLM Provider**: [Groq API](https://groq.com/) (`openai/gpt-oss-120b`)
- **PDF Extraction**: PyMuPDF (`fitz`)

### Frontend
- **Framework**: [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Charting**: [Recharts](https://recharts.org/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **HTTP Client**: Axios & Fetch API

---

## 📂 Project Structure

```text
ImmuniTrack final/
├── ImmuniTrack finsl/
│   ├── backend/
│   │   ├── app/
│   │   │   ├── main.py              # FastAPI app endpoints, CORS, lifespan & CSV streaming
│   │   │   ├── database.py          # MongoDB Atlas client connection & index management
│   │   │   ├── config.py            # Environment configuration & default MongoDB URI
│   │   │   ├── alert_service.py     # Automated Twilio Voice/SMS multi-stage scan engine
│   │   │   └── ml/
│   │   │       └── predict.py       # ML dropout risk calculation logic
│   │   ├── child_immunization_model.pkl # Trained model artifact
│   │   └── requirements.txt         # Backend Python dependencies
│   │
│   └── frontend/
│       ├── public/                  # Static assets & SVG icons
│       ├── src/
│       │   ├── api/                 # Axios & Fetch API client functions
│       │   ├── components/          # Reusable UI components & Recharts widgets
│       │   ├── context/             # AuthContext & ToastContext providers
        │   ├── layouts/             # AppLayout (Sidebar, Header) & PublicLayout
│       │   ├── pages/
│       │   │   ├── app/             # Dashboard, AddChild, PriorityList, Children, Tasks, Analytics
│       │   │   └── public/          # Landing, About, ForAsha, Login
│       │   ├── App.jsx              # Application router setup
│       │   └── main.jsx             # Entry point
│       ├── package.json             # Frontend Node.js dependencies
│       └── vite.config.js           # Vite server & build configuration
│
└── Child-Health-Chatbot/
    └── Child-Health-Chatbot/
        ├── app/                     # Chatbot Graph, Retriever, Embeddings, Prompts & Safety
        │   ├── chatbot.py           # Interface-independent ChatBot engine
        │   ├── graph.py             # LangGraph state graph workflow
        │   ├── retriever.py         # ChromaDB vector store retriever
        │   ├── safety.py            # Emergency safety checks & dosage guardrails
        │   ├── embeddings.py        # Sentence-Transformer model loader
        │   └── llm.py               # Groq LLM client wrapper
        ├── data/                    # PDF Knowledge base (`dataset_english.pdf`)
        ├── vectorstore/             # ChromaDB persistent store
        ├── ingest.py                # PDF extraction & ChromaDB ingestion pipeline
        ├── main.py                  # CLI Terminal interface for the chatbot
        ├── evaluate.py              # Evaluation script for retrieval & generation accuracy
        └── requirements.txt         # Chatbot module dependencies
```

---

## 🤖 Child & Parent Health RAG Chatbot Module

The **Child-Health-Chatbot** provides instant, safety-guarded answers to health and vaccination queries based exclusively on verified dataset PDFs.

### Workflow Architecture (`LangGraph`):
$$\text{User Input} \longrightarrow \text{Safety Rules} \longrightarrow \text{ChromaDB Retrieval} \longrightarrow \text{Groq LLM Generation} \longrightarrow \text{Response with Source ID}$$

1. **Safety Layer (`safety.py`)**: Rule-based screening for medical emergencies (e.g., "difficulty breathing" $\rightarrow$ auto-triggers emergency helpline 112/108), medicine dose requests, and self-harm mentions before invoking the LLM.
2. **Context Retrieval (`retriever.py`)**: Similarity search via ChromaDB vector store. If similarity distance exceeds threshold (`MAX_DISTANCE = 0.75`), the bot returns a default disclaimer without calling the LLM.
3. **Generation (`llm.py` & `prompts.py`)**: Answers are generated strict-context-only using `openai/gpt-oss-120b` on Groq, complete with PDF source tags (e.g., `S1, S2`).

---

## 🧠 Machine Learning Dropout Risk Engine

The ML engine calculates the dropout risk score ($P_{\text{dropout}}$) based on weighted risk factors:

### Evaluated Risk Factors & Penalties:
| Factor | Condition | Penalty / Impact |
| :--- | :--- | :--- |
| **Missed Doses** | $>0$ previous missed doses | Up to $+0.45$ penalty |
| **Late Doses** | $>0$ previous late doses | Up to $+0.24$ penalty |
| **Hospital Distance** | $> 7.0$ km | $+0.15$ penalty |
| **ANC 4+ Visits** | Fewer than 4 visits | $+0.10$ penalty |
| **Birth Location** | Home delivery | $+0.10$ penalty |
| **Area Type** | Rural / Remote area | $+0.08$ penalty |
| **Mother Education** | $< 8$ years | $+0.08$ penalty |

### Risk Level Classification:
- 🔴 **High Risk**: Dropout Probability $\ge 0.50$ (50%)
- 🟡 **Medium Risk**: Dropout Probability between $0.25$ and $0.49$ (25% – 49%)
- 🟢 **Low Risk**: Dropout Probability $< 0.25$ (< 25%)

---

## 🔔 Alerting Services for Workers & Parents

The `alert_service.py` runs a background scan every **6 hours** (and manually on demand) across 4 milestone windows to send automated notifications and voice calls to both healthcare workers and parents:

1. **1 Month Before** (28–30 days prior)
2. **1 Week Before** (6–7 days prior)
3. **2 Days Before** (1–2 days prior)
4. **On Due Date** (Day 0)

When a match is found:
1. Places an automated **Twilio Voice Call** in regional language reminding parents of vaccine appointments.
2. Sends a **Twilio SMS** reminder and worker notification with appointment & field details.
3. Records the milestone key in MongoDB to prevent duplicate notifications.

---

## 🚀 Getting Started

### Prerequisites
- **Python 3.10 - 3.13**
- **Node.js 18+** & `npm`
- **MongoDB Atlas** database instance
- **Twilio Account** (SID, Auth Token, and Active Phone Number)
- **Groq API Key** (Free from [console.groq.com](https://console.groq.com/keys))

---

### 1. Backend Setup

```bash
cd "ImmuniTrack finsl/backend"
python -m venv venv

# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
```

Create `.env` in `backend/`:
```env
MONGODB_URL=your_mongodb_atlas_connection_string
MONGO_DB=Vaccine
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_FROM_NUMBER=your_twilio_phone_number
```

Start backend:
```bash
uvicorn app.main:app --reload --port 8000
```

---

### 2. Frontend Setup

```bash
cd "ImmuniTrack finsl/frontend"
npm install
```

Create `.env` in `frontend/`:
```env
VITE_API_URL=http://127.0.0.1:8000/api
```

Start frontend:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

### 3. Child-Health Chatbot Setup

```bash
cd "Child-Health-Chatbot/Child-Health-Chatbot"
python -m venv .venv

# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

Create `.env` in `Child-Health-Chatbot/Child-Health-Chatbot/`:
```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
VECTOR_DB_PATH=./vectorstore/chroma_db
MAX_DISTANCE=0.75
```

Ingest PDF & build vector database:
```bash
python ingest.py
```

Run CLI Chatbot:
```bash
python main.py
```

---

## 📡 API Reference Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | API status check |
| `POST` | `/api/children` | Register a new child & calculate ML risk score |
| `GET` | `/api/children` | Fetch children list (with risk and search filters) |
| `GET` | `/api/children/{child_id}` | Fetch child profile, timeline, & risk analysis |
| `POST` | `/api/children/{child_id}/vaccination-complete` | Record completed vaccination |
| `GET` | `/api/priority` | Fetch prioritized list ranked by risk tier & probability |
| `GET` | `/api/tasks` | Fetch field tasks (with status filter) |
| `PATCH` | `/api/tasks/{task_id}` | Update task completion status |
| `GET` | `/api/tasks/export` | Stream all tasks as a downloadable CSV |
| `GET` | `/api/analytics/summary` | Aggregate metrics for dashboard & analytics |
| `POST` | `/api/alerts/trigger-now` | Manually trigger Twilio multi-stage alert scan |
| `POST` | `/predict` | Standalone ML dropout prediction endpoint |

---

## 📄 License

This project was built for **INDIAsha - MIT Hackathon**. All rights reserved.

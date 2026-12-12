# Child & Parent Health and Vaccination Chatbot (India)

A terminal chatbot that answers child health, parent health and vaccination questions **only from the
dataset PDF** (`data/dataset_english.pdf`) using RAG:

PDF (PyMuPDF) -> sections/chunks -> Sentence Transformers embeddings -> ChromaDB -> LangGraph workflow -> Groq `openai/gpt-oss-120b`

> This is general health information, not a substitute for a doctor. The PDF says its content should be
> reviewed by a doctor or health expert before training, and items marked **GK** are general knowledge that
> is not verified against an official source. The chatbot repeats that caution when it uses GK items.

## Setup (Windows CMD)

Requires Python 3.10 - 3.13 and a free Groq API key from https://console.groq.com/keys

```cmd
:: 1. Create a virtual environment
cd Child-Health-Chatbot
python -m venv .venv

:: 2. Activate it
.venv\Scripts\activate

:: 3. Install dependencies
pip install -r requirements.txt

:: 4. Configure the Groq API key (creates .env from the template, then opens it)
copy .env.example .env
notepad .env
::    -> replace your_groq_api_key with your real key and save

:: 5. Process the PDF and create the vector database (first run downloads the ~90 MB embedding model)
python ingest.py

:: 6. Run the chatbot
python main.py
```

VS Code: open the folder, select the `.venv` interpreter, and run the same commands in the terminal.

## Using the chatbot

| Command   | What it does                                 |
|-----------|----------------------------------------------|
| `/help`   | Show commands                                |
| `/source` | Show the sources used for the previous answer |
| `/clear`  | Clear the conversation history               |
| `/exit`   | Exit                                         |

Follow-up questions work ("What vaccines at 6 weeks?" then "and at 10 weeks?"). Each answer ends with a
`Source:` line (source ids such as S1, S2 from the PDF, plus PDF page numbers).

## How it works

LangGraph workflow (`app/graph.py`): **input -> safety -> retrieval -> generate -> response**

* **Safety** (`app/safety.py`, rule-based, runs before the LLM): emergencies (e.g. "not able to breathe") get
  "call 112 or 108"; requests for medicine doses are refused; self-harm mentions get 112 / Tele-MANAS 14416;
  diagnosis requests make the model avoid diagnosing. The wording is the PDF's own.
* **Retrieval** (`app/retriever.py`): top chunks from ChromaDB (cosine distance). If nothing is similar enough
  (`MAX_DISTANCE`, default 0.75) the bot replies *"I couldn't find reliable information about this in my
  available knowledge base. Please consult a qualified doctor or health worker."* without calling the LLM.
* **Generate** (`app/prompts.py`, `app/llm.py`): the model gets the PDF's system prompt, strict "context only"
  rules and the retrieved chunks. If it cannot answer from them it must reply with the sentence above.

### What goes into the vector database

| PDF section | Use |
|---|---|
| Knowledge base | indexed, one chunk per question + answer (source ids and page kept) |
| Vaccine schedule | indexed, one chunk per age group |
| Q&A pairs, `split = train` | indexed |
| Training conversations | not indexed twice (they repeat the Q&A train pairs); 3 are used as style examples in the prompt, and the PDF's system prompt is used |
| Q&A pairs `split = eval` + evaluation conversations | **never indexed** - used only for testing |

## Tests and evaluation

```cmd
pytest                                   :: PDF extraction, ingestion, retrieval, safety, graph routing
python evaluate.py --retrieval-only      :: evaluation conversations vs retriever + safety (no API key needed)
python evaluate.py                       :: full test including Groq answer generation (needs the API key)
```

* Tests that need the real embedding model are skipped automatically if it cannot be downloaded.
* The test in `tests/test_llm_integration.py` calls Groq and is skipped without an API key.
* `evaluate.py` writes `evaluation_report.json`.

## Configuration (`.env`)

| Variable | Default |
|---|---|
| `GROQ_API_KEY` | (required) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `EMBEDDING_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` |
| `VECTOR_DB_PATH` | `./vectorstore/chroma_db` |
| `MAX_DISTANCE` (optional) | `0.75` - lower = stricter "not found" behaviour |

## Project layout

```
main.py            terminal interface           ingest.py     build the vector database
evaluate.py        evaluation script            tests/        pytest tests
app/config.py      settings from .env           app/pdf_loader.py   PDF -> structured records
app/embeddings.py  local embeddings             app/ingestion.py    chunking + ChromaDB
app/retriever.py   similarity search            app/llm.py          Groq access
app/prompts.py     prompts                      app/safety.py       safety rules
app/state.py       graph state                  app/nodes.py        graph nodes
app/graph.py       LangGraph workflow           app/chatbot.py      interface-independent ChatBot class
```

`app/chatbot.py` has no terminal code, so a future web frontend can import `ChatBot` and call `ask()`.

## Troubleshooting

* `The vector database is empty` -> run `python ingest.py`.
* `GROQ_API_KEY is not set` -> edit `.env`.
* Wrong model id / Groq errors -> change `GROQ_MODEL` in `.env`; the bot shows a polite message instead of crashing.
* Answers say "couldn't find" too often -> raise `MAX_DISTANCE` slightly (e.g. 0.85); too many loose answers -> lower it.

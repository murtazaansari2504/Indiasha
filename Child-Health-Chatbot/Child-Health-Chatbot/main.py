"""Terminal chatbot:  python main.py"""
import sys

from app.chatbot import ChatBot
from app.llm import LLMError
from app.retriever import KnowledgeBaseNotReady

LINE = "=" * 64
HELP = """Commands:
  /help    Show this help
  /source  Show the sources used for the previous answer
  /clear   Clear the conversation history
  /exit    Exit the chatbot"""


def show_sources(sources):
    if not sources:
        print("Bot: No sources for the previous answer.")
        return
    print("Sources used for the previous answer:")
    for s in sources:
        pages = f" - PDF page(s) {', '.join(map(str, s['pages']))}" if s["pages"] else ""
        print(f"  {s['id']}: {s['title'] or 'see PDF source list'}{pages}")


def main():
    # Avoid Windows console encoding errors
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    print(LINE)
    print("CHILD & PARENT HEALTH ASSISTANT")
    print("India | AI-powered Health Information Chatbot")
    print(LINE)
    print("Loading knowledge base...")
    try:
        ChatBot.check_ready()
        bot = ChatBot()
    except (KnowledgeBaseNotReady, FileNotFoundError, LLMError) as exc:
        print(f"\nSetup problem: {exc}")
        return 1
    except Exception as exc:  # e.g. embedding model could not be downloaded
        print(f"\nCould not start the chatbot: {exc}")
        print("If this is the first run, check your internet connection: the embedding model is downloaded once.")
        return 1

    print("\nBot: Hello! I can help you with child health, parent health and vaccination-related questions.")
    print("     This is general information, not a replacement for a doctor. In an emergency call 112 or 108.")
    print("     Type /help for commands.\n")

    while True:
        try:
            text = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nBot: Goodbye! Stay healthy.")
            return 0
        if not text:
            continue
        cmd = text.lower()
        if cmd == "/exit":
            print("Bot: Goodbye! Stay healthy.")
            return 0
        if cmd == "/help":
            print(HELP)
        elif cmd == "/source":
            show_sources(bot.last_sources)
        elif cmd == "/clear":
            bot.clear()
            print("Bot: Conversation history cleared.")
        elif cmd.startswith("/"):
            print("Bot: Unknown command. Type /help.")
        else:
            try:
                reply = bot.ask(text)
            except Exception as exc:  # never crash the chat loop
                print(f"\nBot: Sorry, something went wrong ({exc}). For an emergency call 112 or 108.\n")
                continue
            print(f"\nBot: {reply['answer']}")
            if reply["source_line"]:
                print(f"\nSource: {reply['source_line']}")
            print()


if __name__ == "__main__":
    sys.exit(main())

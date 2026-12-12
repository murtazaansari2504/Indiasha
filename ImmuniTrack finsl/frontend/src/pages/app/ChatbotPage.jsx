import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Sparkles, RefreshCw, AlertTriangle, ShieldCheck, BookOpen, Info } from "lucide-react";
import { chatbotApi } from "../../api";

const QUICK_QUESTIONS = [
  "What is the National Immunization Schedule?",
  "Tell me about BCG vaccine dosage and route",
  "What vaccines are given at 6, 10, and 14 weeks?",
  "How to manage swelling or fever after Pentavalent vaccine?",
  "What are the protocol steps for ASHA home visits for high risk children?",
  "Minimum ANC visit requirements during pregnancy",
];

export default function ChatbotPage() {
  const [messages, setMessages] = useState([
    {
      id: "init",
      sender: "bot",
      text: "Welcome to **Abha AI**, your Child & Maternal Health Assistant.\n\nI am connected to verified health guidelines and RAG datasets. Ask me any questions about vaccines, schedules, AEFI post-vaccination care, or maternal health.",
      source: "Abha AI Knowledge Base",
      safety: true,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (textToSend) => {
    const msg = textToSend || input;
    if (!msg.trim() || loading) return;

    const userMsgObj = {
      id: Date.now().toString(),
      sender: "user",
      text: msg.trim(),
    };

    setMessages((prev) => [...prev, userMsgObj]);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const response = await chatbotApi.ask(msg.trim());
      const botMsgObj = {
        id: (Date.now() + 1).toString(),
        sender: "bot",
        text: response.answer || "No response received.",
        source: response.source || "Official Health Guidelines",
        safety: response.safety !== false,
      };
      setMessages((prev) => [...prev, botMsgObj]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: "bot",
          text: "Failed to fetch response. Please ensure backend is running.",
          source: "System Notice",
          safety: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([
      {
        id: "init",
        sender: "bot",
        text: "Conversation reset. What health query can I assist you with?",
        source: "Abha AI Assistant",
        safety: true,
      },
    ]);
  };

  const renderFormattedText = (text) => {
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      const renderedParts = parts.map((part, pIdx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={pIdx} className="font-semibold text-ink-900">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return part;
      });

      return (
        <p key={idx} className={idx > 0 ? "mt-1.5" : ""}>
          {renderedParts}
        </p>
      );
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900 flex items-center gap-2">
            Abha AI - Health Assistant
            <Sparkles size={20} className="text-brand-600" />
          </h1>
          <p className="text-ink-500 text-sm mt-1">
            Verified knowledge assistant trained on MoHFW guidelines, Universal Immunization Programme data, and RAG vector store.
          </p>
        </div>

        <button
          onClick={handleClear}
          className="inline-flex items-center gap-2 bg-white hover:bg-surface border border-surface-border text-ink-700 font-semibold px-4 py-2 rounded-lg text-sm transition-colors self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw size={15} /> Clear Chat
        </button>
      </div>

      {/* Main Chat Box */}
      <div className="flex-1 bg-white rounded-2xl border border-surface-border shadow-soft flex flex-col overflow-hidden">
        {/* Messages */}
        <div className="flex-1 p-6 overflow-y-auto bg-surface/30 flex flex-col gap-4 text-sm">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 max-w-[85%] ${
                m.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 font-semibold ${
                  m.sender === "user"
                    ? "bg-brand-600 text-white shadow-sm"
                    : m.safety === false
                    ? "bg-risk-high text-white"
                    : "bg-brand-100 text-brand-800 border border-brand-200"
                }`}
              >
                {m.sender === "user" ? <User size={18} /> : <Bot size={18} />}
              </div>

              <div
                className={`p-4 rounded-2xl leading-relaxed text-sm ${
                  m.sender === "user"
                    ? "bg-brand-600 text-white rounded-tr-none shadow-sm"
                    : m.safety === false
                    ? "bg-red-50 text-red-900 border border-red-200 rounded-tl-none"
                    : "bg-white text-ink-800 border border-surface-border rounded-tl-none shadow-soft"
                }`}
              >
                {m.safety === false && (
                  <div className="flex items-center gap-1.5 font-bold text-red-700 mb-2 pb-1.5 border-b border-red-200">
                    <AlertTriangle size={16} /> Emergency Notice
                  </div>
                )}

                {renderFormattedText(m.text)}

                {m.source && (
                  <div
                    className={`mt-3 pt-2 border-t text-xs font-medium flex items-center gap-1.5 ${
                      m.sender === "user" ? "border-white/20 text-brand-100" : "border-surface-border text-ink-500"
                    }`}
                  >
                    <BookOpen size={12} /> Source: {m.source}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 mr-auto max-w-[85%] items-center">
              <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-800 flex items-center justify-center flex-shrink-0">
                <Bot size={18} />
              </div>
              <div className="bg-white border border-surface-border px-4 py-3 rounded-2xl rounded-tl-none text-sm text-ink-500 flex items-center gap-2 shadow-soft">
                <div className="w-2 h-2 rounded-full bg-brand-600 animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-brand-600 animate-bounce [animation-delay:0.2s]" />
                <div className="w-2 h-2 rounded-full bg-brand-600 animate-bounce [animation-delay:0.4s]" />
                <span className="ml-1 text-xs">Consulting RAG health vector database...</span>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Quick Question Chips */}
        <div className="p-3 bg-white border-t border-surface-border flex gap-2 overflow-x-auto no-scrollbar">
          {QUICK_QUESTIONS.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(q)}
              disabled={loading}
              className="flex-shrink-0 text-xs font-medium bg-surface hover:bg-brand-50 text-ink-700 hover:text-brand-700 border border-surface-border rounded-full px-3 py-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 bg-white border-t border-surface-border flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your health or immunization query here..."
            className="flex-1 border border-surface-border rounded-xl px-4 py-3 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none bg-white"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold px-5 py-3 rounded-xl transition-colors cursor-pointer flex items-center gap-2 text-sm"
          >
            <span>Send</span>
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
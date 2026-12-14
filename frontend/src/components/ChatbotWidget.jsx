import { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Bot, User, Sparkles, RefreshCw, AlertTriangle } from "lucide-react";
import { chatbotApi } from "../api";

const SUGGESTIONS = [
  "National Vaccination Schedule",
  "BCG Vaccine information",
  "Pentavalent & OPV doses",
  "How to handle fever after vaccine?",
  "High risk child follow-up steps",
  "Antenatal Care (ANC) requirements",
];

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "init",
      sender: "bot",
      text: "Hello! I am **Abha AI**, your health assistant. Ask me any question about child immunizations, vaccine schedules, side effect care, or maternal health guidelines.",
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
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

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
        source: response.source || "Health Guidelines",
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
          text: "I am having trouble connecting to the chatbot service. Please make sure the backend server is running.",
          source: "System Alert",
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
        text: "Conversation cleared. How can I help you with child health or immunization guidelines today?",
        source: "Abha AI Assistant",
        safety: true,
      },
    ]);
  };

  const renderFormattedText = (text) => {
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      let formattedLine = line;
      // Convert bold markdown **text**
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
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end pointer-events-auto">
      {/* Expanded Chat Window */}
      {isOpen && (
        <div className="w-[360px] sm:w-[420px] h-[540px] bg-white rounded-2xl border border-surface-border shadow-2xl flex flex-col overflow-hidden mb-4 animate-in fade-in slide-in-from-bottom-5 duration-200">
          {/* Header */}
          <div className="bg-gradient-to-r from-brand-700 to-brand-600 px-4 py-3.5 text-white flex items-center justify-between shadow-soft">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center backdrop-blur-sm">
                <Bot size={18} className="text-white" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-sm leading-tight flex items-center gap-1.5">
                  Abha AI
                  <Sparkles size={13} className="text-amber-300" />
                </h3>
                <p className="text-[11px] text-brand-100 font-medium">Child & Maternal Health RAG Assistant</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={handleClear}
                title="Clear Chat"
                className="p-1.5 hover:bg-white/15 rounded-lg transition-colors text-brand-100 hover:text-white"
              >
                <RefreshCw size={15} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/15 rounded-lg transition-colors text-brand-100 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 p-4 overflow-y-auto bg-surface/40 flex flex-col gap-3 text-sm">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 max-w-[88%] ${
                  m.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-semibold ${
                    m.sender === "user"
                      ? "bg-brand-600 text-white"
                      : m.safety === false
                      ? "bg-risk-high text-white"
                      : "bg-brand-100 text-brand-800 border border-brand-200"
                  }`}
                >
                  {m.sender === "user" ? <User size={14} /> : <Bot size={14} />}
                </div>

                <div
                  className={`p-3 rounded-2xl text-xs leading-relaxed ${
                    m.sender === "user"
                      ? "bg-brand-600 text-white rounded-tr-none shadow-sm"
                      : m.safety === false
                      ? "bg-red-50 text-red-900 border border-red-200 rounded-tl-none"
                      : "bg-white text-ink-800 border border-surface-border rounded-tl-none shadow-soft"
                  }`}
                >
                  {m.safety === false && (
                    <div className="flex items-center gap-1.5 font-bold text-red-700 mb-1.5 pb-1 border-b border-red-200">
                      <AlertTriangle size={14} /> Emergency Alert
                    </div>
                  )}

                  {renderFormattedText(m.text)}

                  {m.source && (
                    <div
                      className={`mt-2 pt-1.5 border-t text-[10px] font-medium ${
                        m.sender === "user"
                          ? "border-white/20 text-brand-100"
                          : "border-surface-border text-ink-400"
                      }`}
                    >
                      Source: {m.source}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-2.5 mr-auto max-w-[85%] items-center">
                <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-800 flex items-center justify-center flex-shrink-0">
                  <Bot size={14} />
                </div>
                <div className="bg-white border border-surface-border px-3.5 py-2.5 rounded-2xl rounded-tl-none text-xs text-ink-500 flex items-center gap-1.5 shadow-soft">
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-bounce" />
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-bounce [animation-delay:0.2s]" />
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-bounce [animation-delay:0.4s]" />
                  <span className="ml-1 text-[11px]">Searching health knowledge base...</span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Prompt Suggestion Chips */}
          <div className="px-3 py-2 bg-white border-t border-surface-border flex gap-1.5 overflow-x-auto no-scrollbar">
            {SUGGESTIONS.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(s)}
                disabled={loading}
                className="flex-shrink-0 text-[11px] font-medium bg-surface hover:bg-brand-50 text-ink-700 hover:text-brand-700 border border-surface-border rounded-full px-2.5 py-1 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-surface-border flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about vaccines, schedules, AEFI..."
              className="flex-1 border border-surface-border rounded-xl px-3.5 py-2 text-xs focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white p-2.5 rounded-xl transition-colors cursor-pointer flex-shrink-0"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-700 hover:to-brand-800 text-white rounded-full p-3.5 shadow-2xl flex items-center gap-2.5 transition-all duration-200 transform hover:scale-105 cursor-pointer group"
        aria-label="Open Health Chatbot"
      >
        {isOpen ? (
          <X size={22} />
        ) : (
          <>
            <div className="relative">
              <MessageSquare size={22} />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full border-2 border-brand-700 animate-pulse" />
            </div>
            <span className="font-display font-semibold text-xs pr-1 hidden sm:inline-block">
              Abha AI Assistant
            </span>
          </>
        )}
      </button>
    </div>
  );
}
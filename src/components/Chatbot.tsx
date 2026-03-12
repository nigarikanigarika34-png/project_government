import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Send, User, Bot, Loader2, X, Maximize2, Minimize2 } from 'lucide-react';
import { ChatState, ChatMessage, validateInput } from '../ai/aiAssistant';
import { getRecommendations } from '../ai/recommendationEngine';
import translations from '../data/translations.json';
import { useAuth } from '../contexts/AuthContext';

const Chatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentState, setCurrentState] = useState<ChatState>(ChatState.START);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [userProfile, setUserProfile] = useState<any>({});
  const [lang, setLang] = useState('en');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { token, isAuthenticated } = useAuth();

  useEffect(() => {
    const savedLang = localStorage.getItem('appLang') || 'en';
    setLang(savedLang);
    
    const handleLangChange = () => {
      setLang(localStorage.getItem('appLang') || 'en');
    };
    window.addEventListener('languageChange', handleLangChange);
    return () => window.removeEventListener('languageChange', handleLangChange);
  }, []);

  const t = (translations as any)[lang].chatbot;

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      if (isAuthenticated && token) {
        loadChatHistory();
      } else {
        startChat();
      }
    }
  }, [isOpen, isAuthenticated, token]);

  const loadChatHistory = async () => {
    setIsTyping(true);
    try {
      const res = await fetch('http://localhost:5000/api/chats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const history = await res.json();
        if (history && history.length > 0) {
          const formattedHistory = history.map((m: any) => ({
            role: m.sender === 'bot' ? 'ai' : 
                  m.sender === 'user' ? 'user' : 'ai',
            text: m.message
          }));
          setMessages(formattedHistory);
          setCurrentState(ChatState.START);
        } else {
          startChat();
        }
      } else {
        startChat();
      }
    } catch (e) {
      console.error(e);
      startChat();
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const startChat = async () => {
    setIsTyping(true);
    await new Promise(r => setTimeout(r, 1000));
    setMessages([{ role: 'ai', text: t.greeting }]);
    setIsTyping(false);
    
    await new Promise(r => setTimeout(r, 500));
    checkLoginStatus();
  };

  const checkLoginStatus = () => {
    if (isAuthenticated) {
      addAiMessage(t.profile_prompt, [t.use_profile, t.enter_manually]);
      setCurrentState(ChatState.ASK_USE_PROFILE);
    } else {
      addAiMessage(t.login_prompt, ["Login", "Continue as Guest"]);
      setCurrentState(ChatState.CHECK_LOGIN);
    }
  };

  const saveChatMessage = async (text: string, sender: 'user' | 'bot') => {
    if (isAuthenticated && token) {
      try {
        await fetch('http://localhost:5000/api/chats', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ message: text, sender })
        });
      } catch (err) {
        console.error("Failed to save chat message", err);
      }
    }
  };

  const addAiMessage = (text: string, options?: string[]) => {
    setIsTyping(true);
    setTimeout(() => {
      setMessages(prev => [...prev, { role: 'ai', text, options }]);
      saveChatMessage(text, 'bot');
      setIsTyping(false);
    }, 1500);
  };

  const handleOptionClick = (option: string) => {
    handleSend(option);
  };

  const handleSend = async (textOverride?: string) => {
    const messageText = textOverride || input;
    if (!messageText.trim()) return;

    setMessages(prev => [...prev, { role: 'user', text: messageText }]);
    saveChatMessage(messageText, 'user');
    setInput('');

    const error = validateInput(currentState, messageText);
    if (error) {
      addAiMessage(t[error] || error);
      return;
    }

    processState(currentState, messageText);
  };

  const processState = (state: ChatState, input: string) => {
    switch (state) {
      case ChatState.CHECK_LOGIN:
        if (input.toLowerCase().includes('login')) {
          window.location.href = '/login';
        } else {
          addAiMessage("Great! Let's start. What is your full name?");
          setCurrentState(ChatState.ASK_NAME);
        }
        break;

      case ChatState.ASK_USE_PROFILE:
        if (input === t.use_profile) {
          const session = JSON.parse(localStorage.getItem('user') || '{}');
          const profile = {
            name: session.name,
            age: 25, // Mock data from profile
            occupation: "Student",
            income: 50000,
            education: "Graduate",
            category: "General"
          };
          setUserProfile(profile);
          addAiMessage(`I've loaded your profile, ${profile.name}. Running eligibility analysis...`);
          setCurrentState(ChatState.PROCESS_ELIGIBILITY);
          runEligibility(profile);
        } else {
          addAiMessage("No problem. What is your full name?");
          setCurrentState(ChatState.ASK_NAME);
        }
        break;

      case ChatState.ASK_NAME:
        setUserProfile({ ...userProfile, name: input });
        addAiMessage(`Nice to meet you, ${input}! How old are you?`);
        setCurrentState(ChatState.ASK_AGE);
        break;

      case ChatState.ASK_AGE:
        setUserProfile({ ...userProfile, age: parseInt(input) });
        addAiMessage("What is your occupation? (e.g., Farmer, Student, Entrepreneur)");
        setCurrentState(ChatState.ASK_OCCUPATION);
        break;

      case ChatState.ASK_OCCUPATION:
        setUserProfile({ ...userProfile, occupation: input });
        addAiMessage("What is your annual family income?");
        setCurrentState(ChatState.ASK_INCOME);
        break;

      case ChatState.ASK_INCOME:
        setUserProfile({ ...userProfile, income: parseInt(input) });
        addAiMessage("What is your highest education level?");
        setCurrentState(ChatState.ASK_EDUCATION);
        break;

      case ChatState.ASK_EDUCATION:
        const finalProfile = { ...userProfile, education: input, category: "General" };
        setUserProfile(finalProfile);
        addAiMessage(t.processing);
        setCurrentState(ChatState.PROCESS_ELIGIBILITY);
        runEligibility(finalProfile);
        break;
    }
  };

  const runEligibility = async (profile: any) => {
    setIsTyping(true);
    await new Promise(r => setTimeout(r, 2000));
    const recommendations = getRecommendations(profile);
    
    localStorage.setItem('lastEligibilityResult', JSON.stringify({ profile, recommendations }));
    
    addAiMessage(`Analysis complete! I found ${recommendations.length} schemes you might be eligible for. Would you like to see them in your dashboard?`, ["Go to Dashboard", "Ask more questions"]);
    setCurrentState(ChatState.SHOW_RESULTS);
    
    // Trigger event for dashboard to update if open
    window.dispatchEvent(new Event('eligibilityUpdated'));
  };

  return (
    <div className="fixed bottom-6 right-6 z-[60]">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            className={`bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 ${
              isMinimized ? 'h-16 w-72' : 'h-[500px] w-[350px] sm:w-[400px]'
            }`}
          >
            {/* Header */}
            <div className="bg-foreground/5 p-4 flex items-center justify-between border-b border-border">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-cyan-500 rounded-full flex items-center justify-center">
                  <Bot className="text-white w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-foreground text-sm font-semibold">GovAssist AI</h3>
                  <div className="flex items-center space-x-1">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                    <span className="text-foreground/40 text-[10px]">Online</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button 
                  onClick={() => setIsMinimized(!isMinimized)}
                  className="p-1.5 rounded-lg hover:bg-foreground/10 text-foreground/40 hover:text-foreground transition-all"
                >
                  {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-foreground/10 text-foreground/40 hover:text-foreground transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-foreground/10 scrollbar-track-transparent">
                  {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                        msg.role === 'user' 
                          ? 'bg-cyan-500 text-white rounded-tr-none shadow-md' 
                          : 'bg-foreground/5 text-foreground rounded-tl-none border border-border shadow-sm'
                      }`}>
                        {msg.text}
                        {msg.options && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {msg.options.map((opt, i) => (
                              <button
                                key={i}
                                onClick={() => handleOptionClick(opt)}
                                className="px-3 py-1 bg-foreground/5 hover:bg-foreground/10 rounded-full text-xs transition-colors border border-border text-foreground/70"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isTyping && (
                    <div className="flex justify-start">
                      <div className="bg-foreground/5 text-foreground/40 rounded-2xl rounded-tl-none px-4 py-2 text-xs border border-border flex items-center space-x-2 shadow-sm">
                        <Loader2 className="w-3 h-3 animate-spin text-cyan-500" />
                        <span>{t.typing}</span>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 border-t border-border bg-foreground/[0.02]">
                  <div className="relative">
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                      placeholder="Type your message..."
                      className="w-full bg-foreground/5 border border-border rounded-full py-2.5 pl-4 pr-12 text-sm text-foreground focus:outline-none focus:border-cyan-500/50 transition-all placeholder-foreground/20"
                    />
                    <button
                      onClick={() => handleSend()}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 bg-cyan-500 rounded-full flex items-center justify-center text-white hover:bg-cyan-400 transition-all shadow-lg"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${
          isOpen ? 'bg-card text-foreground rotate-90 border border-border' : 'bg-cyan-500 text-white'
        }`}
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
        {!isOpen && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-background animate-bounce"></span>
        )}
      </button>
    </div>
  );
};

export default Chatbot;

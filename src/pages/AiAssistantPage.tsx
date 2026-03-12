import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Bot, 
  User, 
  Loader2, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  CheckCircle2, 
  ArrowRight, 
  ExternalLink,
  Sparkles,
  ArrowLeft,
  FileText,
  ShieldCheck,
  X
} from 'lucide-react';
import { ChatState, ChatMessage, validateInput } from '../ai/aiAssistant';
import { getRecommendations } from '../ai/recommendationEngine';
import translations from '../data/translations.json';
import { useAuth } from '../contexts/AuthContext';

const AiAssistantPage: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentState, setCurrentState] = useState<ChatState>(ChatState.START);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [userProfile, setUserProfile] = useState<any>({});
  const [lang, setLang] = useState('en');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [applyingScheme, setApplyingScheme] = useState<any>(null);
  const [showApplicationForm, setShowApplicationForm] = useState(false);
  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);
  const { token, isAuthenticated } = useAuth();
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedLang = localStorage.getItem('appLang') || 'en';
    setLang(savedLang);
    
    const handleLangChange = () => {
      setLang(localStorage.getItem('appLang') || 'en');
    };
    window.addEventListener('languageChange', handleLangChange);
    
    startChat();
    
    return () => window.removeEventListener('languageChange', handleLangChange);
  }, []);

  useEffect(() => {
    if (messagesEndRef.current) {
      // Use block: 'nearest' to avoid scrolling the whole page
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isTyping]);

  const t = (translations as any)[lang];

  const startChat = async () => {
    setIsTyping(true);
    await new Promise(r => setTimeout(r, 1000));
    const greeting = t.chatbot.greeting;
    setMessages([{ role: 'ai', text: greeting }]);
    speak(greeting);
    setIsTyping(false);
    
    await new Promise(r => setTimeout(r, 500));
    checkLoginStatus();
  };

  const loadChatHistory = async () => {
    if (!isAuthenticated || !token) return;
    try {
      const res = await fetch('http://localhost:5000/api/chats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const history = await res.json();
        if (history.length > 0) {
          const formattedHistory = history.map((chat: any) => ({
            role: chat.sender === 'bot' ? 'ai' : 'user',
            text: chat.message
          }));
          setMessages(formattedHistory);
        }
      }
    } catch (err) {
      console.error('Failed to load chat history:', err);
    }
  };

  const saveChatMessage = async (role: 'user' | 'ai', message: string) => {
    if (!isAuthenticated || !token) return;
    try {
      await fetch('http://localhost:5000/api/chats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ sender: role === 'ai' ? 'bot' : role, message })
      });
    } catch (err) {
      console.error('Failed to save chat message:', err);
    }
  };

  const checkLoginStatus = () => {
    if (isAuthenticated) {
      loadChatHistory();
      addAiMessage(t.chatbot.profile_prompt, [t.chatbot.use_profile, t.chatbot.enter_manually]);
      setCurrentState(ChatState.ASK_USE_PROFILE);
    } else {
      addAiMessage(t.chatbot.login_prompt, ["Login", "Continue as Guest"]);
      setCurrentState(ChatState.CHECK_LOGIN);
    }
  };

  const addAiMessage = (text: string, options?: string[]) => {
    setIsTyping(true);
    setTimeout(() => {
      setMessages(prev => [...prev, { role: 'ai', text, options }]);
      saveChatMessage('ai', text);
      speak(text);
      setIsTyping(false);
    }, 1500);
  };

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = lang === 'hi' ? 'hi-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';

    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      recognition.start();
      setIsListening(true);
      
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        handleSend(transcript);
        setIsListening(false);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
    }
  };

  const handleSend = async (textOverride?: string) => {
    const messageText = textOverride || input;
    if (!messageText.trim()) return;

    setMessages(prev => [...prev, { role: 'user', text: messageText }]);
    saveChatMessage('user', messageText);
    setInput('');

    if (showApplicationForm) {
      addAiMessage(`I'm helping you with the application for ${applyingScheme.name}. You can fill out the form on the right, or ask me specific questions about the documents required.`);
      return;
    }

    const error = validateInput(currentState, messageText);
    if (error) {
      addAiMessage(t.chatbot[error] || error);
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
          addAiMessage(t.chatbot.ask_name);
          setCurrentState(ChatState.ASK_NAME);
        }
        break;

      case ChatState.ASK_USE_PROFILE:
        if (input === t.chatbot.use_profile) {
          const session = JSON.parse(localStorage.getItem('user') || '{}');
          setUserProfile(session);
          addAiMessage(`I've loaded your profile, ${session.fullName || session.name}. Running eligibility analysis...`);
          setCurrentState(ChatState.PROCESS_ELIGIBILITY);
          runEligibility(session);
        } else {
          addAiMessage(t.chatbot.ask_name);
          setCurrentState(ChatState.ASK_NAME);
        }
        break;

      case ChatState.ASK_NAME:
        setUserProfile({ ...userProfile, fullName: input, name: input });
        addAiMessage(`Nice to meet you, ${input}! ${t.chatbot.ask_gender}`, ["Male", "Female", "Other"]);
        setCurrentState(ChatState.ASK_GENDER);
        break;

      case ChatState.ASK_GENDER:
        setUserProfile({ ...userProfile, gender: input });
        addAiMessage(t.chatbot.ask_dob);
        setCurrentState(ChatState.ASK_AGE);
        break;

      case ChatState.ASK_AGE:
        // In a real app, we'd parse DOB and calculate age. For now, assume input is age if simple number, or DOB.
        setUserProfile({ ...userProfile, age: parseInt(input) || 25 });
        addAiMessage(t.chatbot.ask_occupation);
        setCurrentState(ChatState.ASK_OCCUPATION);
        break;

      case ChatState.ASK_OCCUPATION:
        setUserProfile({ ...userProfile, occupation: input });
        addAiMessage(t.chatbot.ask_income_prompt);
        setCurrentState(ChatState.ASK_INCOME);
        break;

      case ChatState.ASK_INCOME:
        setUserProfile({ ...userProfile, income: parseInt(input) });
        addAiMessage(t.chatbot.ask_education);
        setCurrentState(ChatState.ASK_EDUCATION);
        break;

      case ChatState.ASK_EDUCATION:
        const finalProfile = { ...userProfile, education: input, category: "General" };
        setUserProfile(finalProfile);
        addAiMessage(t.chatbot.processing);
        setCurrentState(ChatState.PROCESS_ELIGIBILITY);
        runEligibility(finalProfile);
        break;

      case ChatState.SHOW_RESULTS:
        if (input.toLowerCase() === "how to apply?") {
          if (recommendations.length > 0) {
            handleApplyNow(recommendations[0]);
          } else {
            addAiMessage("You don't have any eligible schemes to apply for right now.");
          }
        } else if (input.toLowerCase() === "reset chat") {
          setCurrentState(ChatState.START);
          setMessages([]);
          startChat();
        } else {
          addAiMessage("Please select an option or explore the schemes on the right.");
        }
        break;
    }
  };

  const runEligibility = async (profile: any) => {
    setIsTyping(true);
    await new Promise(r => setTimeout(r, 2000));
    const recs = getRecommendations(profile);
    setRecommendations(recs);
    
    localStorage.setItem('lastEligibilityResult', JSON.stringify({ profile, recommendations: recs }));
    window.dispatchEvent(new CustomEvent('eligibilityUpdated'));
    
    const msg = (t.chatbot.analysis_complete || '').replace('{count}', recs.length.toString());
    addAiMessage(msg, ["How to apply?", "Reset Chat"]);
    setCurrentState(ChatState.SHOW_RESULTS);
  };

  const handleApplyNow = (scheme: any) => {
    setApplyingScheme(scheme);
    setCheckedDocs([]); // Reset checklists
    setShowApplicationForm(true);
    const msg = (t.chatbot.apply_help || '').replace('{name}', scheme.name);
    addAiMessage(msg);
  };

  const handleBackToSchemes = () => {
    setShowApplicationForm(false);
    setApplyingScheme(null);
    setCheckedDocs([]); // Reset checklists
    addAiMessage("No problem. I've brought back the list of eligible schemes for you.");
  };

  const toggleDoc = (docTitle: string) => {
    setCheckedDocs(prev => 
      prev.includes(docTitle) ? prev.filter(d => d !== docTitle) : [...prev, docTitle]
    );
  };

  return (
    <div className="pt-16 h-screen bg-slate-950 dark:bg-slate-950 light:bg-slate-50 flex flex-col md:flex-row overflow-hidden transition-colors">
      {/* Left Side: Chat Interface */}
      <div className="w-full md:w-1/2 flex flex-col border-r border-white/5 dark:border-white/5 light:border-slate-200 bg-slate-900/30 dark:bg-slate-900/30 light:bg-white h-full">
        <div className="p-6 border-b border-white/5 dark:border-white/5 light:border-slate-200 flex items-center justify-between bg-slate-900/50 dark:bg-slate-900/50 light:bg-white backdrop-blur-md z-10">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-cyan-500 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.3)]">
              <Bot className="text-white w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white dark:text-white light:text-slate-900 tracking-tight">{t.assistant.title}</h1>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                <span className="text-slate-400 dark:text-slate-400 light:text-slate-500 text-xs font-medium">AI Agent Active</span>
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => window.speechSynthesis.cancel()}
              className="p-2 rounded-xl bg-white/5 dark:bg-white/5 light:bg-slate-100 text-slate-400 hover:text-white dark:hover:text-white light:hover:text-slate-900 transition-all"
            >
              {isSpeaking ? <Volume2 className="w-5 h-5 text-cyan-400" /> : <VolumeX className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {messages.map((msg, idx) => (
            <motion.div 
              key={idx} 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} items-start gap-3`}>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  msg.role === 'user' ? 'bg-slate-800 dark:bg-slate-800 light:bg-slate-200 text-slate-400' : 'bg-cyan-500 text-white'
                }`}>
                  {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                </div>
                <div className={`rounded-2xl px-5 py-3 text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-cyan-500 text-white rounded-tr-none shadow-lg' 
                    : 'bg-slate-800 dark:bg-slate-800 light:bg-white text-slate-200 dark:text-slate-200 light:text-slate-800 rounded-tl-none border border-white/5 dark:border-white/5 light:border-slate-200'
                }`}>
                  {msg.text}
                  {msg.options && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {msg.options.map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(opt)}
                          className="px-4 py-1.5 bg-white/10 dark:bg-white/10 light:bg-slate-100 hover:bg-white/20 dark:hover:bg-white/20 light:hover:bg-slate-200 rounded-full text-xs font-medium transition-all border border-white/10 dark:border-white/10 light:border-slate-200 text-slate-200 dark:text-slate-200 light:text-slate-800"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
          {isTyping && (
            <div className="flex justify-start items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-cyan-500 text-white flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div className="bg-slate-800 dark:bg-slate-800 light:bg-white text-slate-400 dark:text-slate-400 light:text-slate-500 rounded-2xl rounded-tl-none px-5 py-3 text-xs border border-white/5 dark:border-white/5 light:border-slate-200 flex items-center space-x-3">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                <span>{t.chatbot.typing}</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-6 bg-slate-900/50 dark:bg-slate-900/50 light:bg-white border-t border-white/5 dark:border-white/5 light:border-slate-200 transition-colors">
          {showApplicationForm && (
            <div className="mb-4 p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span className="text-xs text-cyan-400 font-bold">Assisting with: {applyingScheme.name}</span>
              </div>
              <button onClick={handleBackToSchemes} className="text-slate-500 hover:text-white dark:hover:text-white light:hover:text-slate-900 flex items-center space-x-1 text-xs font-medium">
                <ArrowLeft className="w-3 h-3" />
                <span>Back to Schemes</span>
              </button>
            </div>
          )}
          <div className="relative group">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder={t.chatbot.input_placeholder}
              className="w-full bg-slate-800 dark:bg-slate-800 light:bg-slate-100 border border-white/10 dark:border-white/10 light:border-slate-200 rounded-2xl py-4 pl-6 pr-24 text-white dark:text-white light:text-slate-900 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 transition-all shadow-inner"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-2">
              <button
                onClick={toggleVoiceInput}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                  isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-700 dark:bg-slate-700 light:bg-slate-200 text-slate-400 dark:text-slate-400 light:text-slate-600 hover:text-white dark:hover:text-white light:hover:text-slate-900'
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <button
                onClick={() => handleSend()}
                className="w-10 h-10 bg-cyan-500 rounded-xl flex items-center justify-center text-white hover:bg-cyan-400 transition-all shadow-lg"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Side: Content Area (Schemes or Application Form) */}
      <div className="w-full md:w-1/2 bg-slate-950 dark:bg-slate-950 light:bg-slate-50 overflow-y-auto custom-scrollbar h-full transition-colors">
        <AnimatePresence mode="wait">
          {!showApplicationForm ? (
            <motion.div
              key="schemes"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-8"
            >
              <div className="mb-10">
                <h2 className="text-2xl font-bold text-white dark:text-white light:text-slate-900 mb-2 flex items-center space-x-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  <span>{t.assistant.eligibility_results}</span>
                </h2>
                <p className="text-slate-400 dark:text-slate-400 light:text-slate-500 text-sm">{recommendations.length > 0 ? `We found ${recommendations.length} matches for your profile.` : t.assistant.no_results}</p>
              </div>

              <div className="space-y-6">
                {recommendations.length > 0 ? (
                  recommendations.map((scheme, i) => (
                    <motion.div
                      key={scheme.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="bg-slate-900 dark:bg-slate-900 light:bg-white border border-white/5 dark:border-white/5 light:border-slate-200 rounded-3xl p-6 hover:border-cyan-500/30 transition-all group relative overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 -mr-16 -mt-16 rounded-full blur-2xl group-hover:bg-cyan-500/10 transition-all"></div>
                      
                      <div className="flex items-center justify-between mb-4">
                        <span className="px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 text-[10px] font-bold uppercase tracking-widest border border-cyan-500/20">
                          {scheme.category}
                        </span>
                        <div className="flex items-center space-x-1 text-emerald-400 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{scheme.score}% Match</span>
                        </div>
                      </div>

                      <h3 className="text-xl font-bold text-white dark:text-white light:text-slate-900 mb-3 group-hover:text-cyan-400 transition-colors">{scheme.name}</h3>
                      <p className="text-slate-400 dark:text-slate-400 light:text-slate-500 text-sm mb-6 leading-relaxed">{scheme.description}</p>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <button 
                          onClick={() => handleApplyNow(scheme)}
                          className="flex-1 px-6 py-3 bg-cyan-500 text-white rounded-xl font-bold text-sm hover:bg-cyan-400 transition-all shadow-lg flex items-center justify-center space-x-2"
                        >
                          <span>Apply Now</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <a 
                          href={scheme.application_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-6 py-3 bg-white/5 dark:bg-white/5 light:bg-slate-100 text-white dark:text-white light:text-slate-900 rounded-xl font-bold text-sm border border-white/10 dark:border-white/10 light:border-slate-200 hover:bg-white/10 transition-all flex items-center justify-center space-x-2"
                        >
                          <span>Official Link</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="py-20 text-center flex flex-col items-center">
                    <div className="w-20 h-20 bg-slate-900 dark:bg-slate-900 light:bg-white rounded-3xl flex items-center justify-center mb-6 border border-white/5 dark:border-white/5 light:border-slate-200">
                      <Sparkles className="w-10 h-10 text-slate-700" />
                    </div>
                    <p className="text-slate-500 dark:text-slate-500 light:text-slate-400 max-w-xs mx-auto">{t.assistant.no_results}</p>
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="application"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-8"
            >
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white dark:text-white light:text-slate-900 mb-1">Application Portal</h2>
                  <p className="text-slate-400 dark:text-slate-400 light:text-slate-500 text-sm">Applying for: <span className="text-cyan-400 font-bold">{applyingScheme.name}</span></p>
                </div>
                <button onClick={handleBackToSchemes} className="p-2 rounded-full bg-white/5 dark:bg-white/5 light:bg-slate-100 text-slate-400 hover:text-white dark:hover:text-white light:hover:text-slate-900">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-8">
                {/* Progress Bar */}
                <div className="bg-slate-900 dark:bg-slate-900 light:bg-white border border-white/5 dark:border-white/5 light:border-slate-200 rounded-2xl p-4 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] text-slate-500 dark:text-slate-500 light:text-slate-400 uppercase tracking-widest font-bold">Application Progress</span>
                    <span className="text-xs text-cyan-400 font-bold">Step 1 of 4</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 dark:bg-slate-800 light:bg-slate-100 rounded-full overflow-hidden">
                    <div className="w-1/4 h-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)]"></div>
                  </div>
                </div>

                {/* Application Form Simulation */}
                <div className="bg-slate-900 dark:bg-slate-900 light:bg-white border border-white/5 dark:border-white/5 light:border-slate-200 rounded-3xl p-8 space-y-6 transition-colors">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-cyan-400" />
                    </div>
                    <h3 className="text-lg font-bold text-white dark:text-white light:text-slate-900">Document Checklist</h3>
                  </div>
                  
                  <div className="space-y-3">
                    {applyingScheme.documents_required.map((doc: string, i: number) => {
                      const isChecked = checkedDocs.includes(doc);
                      return (
                        <div 
                          key={i} 
                          onClick={() => toggleDoc(doc)}
                          className={`flex items-center space-x-3 p-3 rounded-xl border cursor-pointer transition-all ${
                            isChecked 
                              ? 'bg-cyan-500/10 border-cyan-500/30' 
                              : 'bg-white/5 dark:bg-white/5 light:bg-slate-50 border-white/5 dark:border-white/5 light:border-slate-200 hover:border-white/10'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                            isChecked 
                              ? 'bg-emerald-500 border-emerald-500' 
                              : 'border-white/20 dark:border-white/20 light:border-slate-300'
                          }`}>
                            <CheckCircle2 className={`w-3 h-3 text-white transition-opacity ${isChecked ? 'opacity-100' : 'opacity-0'}`} />
                          </div>
                          <span className={`text-sm transition-colors ${
                            isChecked
                              ? 'text-white dark:text-white light:text-slate-900 font-medium'
                              : 'text-slate-300 dark:text-slate-300 light:text-slate-700'
                          }`}>{doc}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-6 border-t border-white/5 dark:border-white/5 light:border-slate-200">
                    <h4 className="text-sm font-bold text-white dark:text-white light:text-slate-900 mb-4">Verify Identity</h4>
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center space-x-4">
                      <ShieldCheck className="w-8 h-8 text-emerald-400" />
                      <div>
                        <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Aadhaar Verified</div>
                        <div className="text-[10px] text-emerald-400/70">Your identity has been auto-verified via your profile.</div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-6">
                    <button 
                      onClick={() => {
                        alert("Application simulated successfully! Your eligibility documents are valid.");
                        handleBackToSchemes();
                      }}
                      className="w-full py-4 bg-cyan-500 text-white rounded-2xl font-bold hover:bg-cyan-400 transition-all shadow-lg flex items-center justify-center space-x-2"
                    >
                      <span>Proceed to Next Step</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* AI Help Card */}
                <div className="bg-slate-900/50 dark:bg-slate-900/50 light:bg-white border border-cyan-500/20 rounded-3xl p-6 flex items-start space-x-4 transition-colors">
                  <div className="w-10 h-10 rounded-full bg-cyan-500 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white dark:text-white light:text-slate-900 mb-1">AI Assistant Tip</h4>
                    <p className="text-xs text-slate-400 dark:text-slate-400 light:text-slate-500 leading-relaxed">
                      Make sure your mobile number is linked to your Aadhaar for OTP verification in the next step. If you need help, just ask me!
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AiAssistantPage;

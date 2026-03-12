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
  const [isMuted, setIsMuted] = useState(false);
  const [applicationStep, setApplicationStep] = useState(1);
  const [formData, setFormData] = useState<any>({
    fullName: '',
    email: '',
    phone: '',
    aadhaar: '',
    income: '',
    occupation: ''
  });
  const [profileDocs, setProfileDocs] = useState<{name: string, uploaded: boolean, file: File | null}[]>([
    { name: 'Aadhaar Card', uploaded: false, file: null },
    { name: 'Income Certificate', uploaded: false, file: null }
  ]);
  const [isProcessingDocs, setIsProcessingDocs] = useState(false);
  const { token, isAuthenticated } = useAuth();
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    const savedLang = localStorage.getItem('appLang') || 'en';
    setLang(savedLang);
    
    const handleLangChange = () => {
      setLang(localStorage.getItem('appLang') || 'en');
    };
    window.addEventListener('languageChange', handleLangChange);
    
    if (!hasStarted.current) {
      hasStarted.current = true;
      startChat();
    }
    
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
    if (isAuthenticated) {
      const hasHistory = await loadChatHistory();
      if (hasHistory) {
        setCurrentState(ChatState.SHOW_RESULTS);
        return;
      }
    }

    setIsTyping(true);
    await new Promise(r => setTimeout(r, 1000));
    const greeting = t.chatbot.greeting;
    
    // Add greeting and WAIT for speech to finish before doing ANYTHING else
    setMessages([{ role: 'ai', text: greeting }]);
    await speak(greeting);
    setIsTyping(false);
    
    await new Promise(r => setTimeout(r, 1000));
    await checkLoginStatus();
  };

  const loadChatHistory = async (): Promise<boolean> => {
    if (!isAuthenticated || !token) return false;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/chats`, {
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
          return true;
        }
      }
    } catch (err) {
      console.error('Failed to load chat history:', err);
    }
    return false;
  };

  const saveChatMessage = async (role: 'user' | 'ai', message: string) => {
    if (!isAuthenticated || !token) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/api/chats`, {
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

  const saveUserProfile = async (profile: any) => {
    if (!isAuthenticated || !token) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/auth/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          aadhar_number: profile.aadhar_number,
          age: profile.age,
          gender: profile.gender,
          state: profile.state,
          occupation: profile.occupation,
          income: profile.income,
          education: profile.education
        })
      });
      if (res.ok) {
        const data = await res.json();
        // Update local storage user object
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        localStorage.setItem('user', JSON.stringify({ ...currentUser, ...data.user }));
        window.dispatchEvent(new Event('storage')); // Notify other components
      }
    } catch (err) {
      console.error('Failed to save user profile:', err);
    }
  };

  const checkLoginStatus = async () => {
    if (isAuthenticated) {
      const hasHistory = await loadChatHistory();
      if (!hasHistory) {
        await addAiMessage(t.chatbot.profile_prompt, [t.chatbot.use_profile, t.chatbot.enter_manually]);
        setCurrentState(ChatState.ASK_USE_PROFILE);
      } else {
        // If history exists, we might still want to ask if they want to run eligibility or resume
        // For now, just set the state to something neutral or allow them to continue
        setCurrentState(ChatState.SHOW_RESULTS); 
      }
    } else {
      await addAiMessage(t.chatbot.login_prompt, ["Login", "Continue as Guest"]);
      setCurrentState(ChatState.CHECK_LOGIN);
    }
  };

  const addAiMessage = async (text: string, options?: string[]) => {
    setIsTyping(true);
    await new Promise(r => setTimeout(r, 1500));
    setMessages(prev => [...prev, { role: 'ai', text, options }]);
    saveChatMessage('ai', text);
    await speak(text);
    setIsTyping(false);
  };

  const speak = (text: string) => {
    return new Promise<void>((resolve) => {
      if (!('speechSynthesis' in window) || isMuted) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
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
          addAiMessage(t.chatbot.ask_upload_docs);
          setCurrentState(ChatState.UPLOAD_DOCUMENTS);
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
          addAiMessage(t.chatbot.ask_upload_docs);
          setCurrentState(ChatState.UPLOAD_DOCUMENTS);
        }
        break;

      case ChatState.UPLOAD_DOCUMENTS:
        // This state is primarily handled via the UI on the right
        addAiMessage("Please upload the required documents on the right so I can process your eligibility.");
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
        setUserProfile({ ...userProfile, education: input });
        addAiMessage(t.chatbot.ask_state);
        setCurrentState(ChatState.ASK_STATE);
        break;

      case ChatState.ASK_STATE:
        setUserProfile({ ...userProfile, state: input });
        addAiMessage(t.chatbot.ask_aadhar);
        setCurrentState(ChatState.ASK_AADHAR);
        break;

      case ChatState.ASK_AADHAR:
        const finalProfile = { ...userProfile, aadhar_number: input, category: "General" };
        setUserProfile(finalProfile);
        
        // Save profile to backend if authenticated
        if (isAuthenticated && token) {
          saveUserProfile(finalProfile);
        }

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
    setApplicationStep(1); // Reset steps
    addAiMessage("No problem. I've brought back the list of eligible schemes for you.");
  };

  const handleProfileDocUpload = (index: number, file: File) => {
    const newDocs = [...profileDocs];
    newDocs[index] = { ...newDocs[index], uploaded: true, file };
    setProfileDocs(newDocs);
  };

  const processProfileDocuments = async () => {
    if (profileDocs.some(d => !d.uploaded)) {
      alert("Please upload all required documents.");
      return;
    }

    setIsProcessingDocs(true);
    addAiMessage(t.chatbot.processing_docs);
    
    // Simulate extraction
    await new Promise(r => setTimeout(r, 3000));
    
    const extractedProfile = {
      fullName: "Karthick Kumar",
      name: "Karthick Kumar",
      age: 28,
      gender: "Male",
      occupation: "Self-Employed",
      income: 450000,
      state: "Tamil Nadu",
      education: "Graduate",
      aadhar_number: "123456789012"
    };
    
    setUserProfile(extractedProfile);
    setIsProcessingDocs(false);
    addAiMessage(t.chatbot.docs_processed);
    
    await new Promise(r => setTimeout(r, 1500));
    setCurrentState(ChatState.PROCESS_ELIGIBILITY);
    runEligibility(extractedProfile);
  };

  const toggleDoc = (docTitle: string) => {
    setCheckedDocs(prev => 
      prev.includes(docTitle) ? prev.filter(d => d !== docTitle) : [...prev, docTitle]
    );
  };

  return (
    <div className="pt-16 h-screen bg-background flex flex-col md:flex-row overflow-hidden transition-colors duration-300">
      {/* Left Side: Chat Interface */}
      <div className="w-full md:w-1/2 flex flex-col border-r border-border bg-foreground/[0.02] h-full">
        <div className="p-6 border-b border-border flex items-center justify-between bg-card/50 backdrop-blur-md z-10 transition-colors duration-300">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-cyan-500 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.3)]">
              <Bot className="text-white w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground tracking-tight">{t.assistant.title}</h1>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                <span className="text-foreground/40 text-xs font-medium">AI Agent Active</span>
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => {
                setIsMuted(!isMuted);
                window.speechSynthesis.cancel();
              }}
              className={`p-2 rounded-xl transition-all ${
                isMuted ? 'bg-red-500/10 text-red-500' : 'bg-foreground/5 text-foreground/40 hover:text-foreground hover:bg-foreground/10'
              }`}
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className={`w-5 h-5 ${isSpeaking ? 'text-cyan-500' : ''}`} />}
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
                  msg.role === 'user' ? 'bg-foreground/10 text-foreground/40' : 'bg-cyan-500 text-white'
                }`}>
                  {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                </div>
                <div className={`rounded-2xl px-5 py-3 text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-cyan-500 text-white rounded-tr-none shadow-lg' 
                    : 'bg-card text-foreground rounded-tl-none border border-border shadow-sm'
                }`}>
                  {msg.text}
                  {msg.options && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {msg.options.map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(opt)}
                          className="px-4 py-1.5 bg-foreground/5 hover:bg-foreground/10 rounded-full text-xs font-medium transition-all border border-border text-foreground/70"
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
              <div className="bg-card text-foreground/40 rounded-2xl rounded-tl-none px-5 py-3 text-xs border border-border flex items-center space-x-3 shadow-sm">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-500" />
                <span>{t.chatbot.typing}</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-6 bg-card/50 border-t border-border transition-colors duration-300">
          {showApplicationForm && (
            <div className="mb-4 p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Sparkles className="w-4 h-4 text-cyan-500" />
                <span className="text-xs text-cyan-500 font-bold">Assisting with: {applyingScheme.name}</span>
              </div>
              <button onClick={handleBackToSchemes} className="text-foreground/40 hover:text-foreground flex items-center space-x-1 text-xs font-medium transition-colors">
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
              className="w-full bg-foreground/5 border border-border rounded-2xl py-4 pl-6 pr-24 text-foreground placeholder-foreground/20 focus:outline-none focus:border-cyan-500/50 transition-all shadow-inner"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-2">
              <button
                onClick={toggleVoiceInput}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                  isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-foreground/5 text-foreground/40 hover:text-foreground hover:bg-foreground/10'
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

      {/* Right Side: Content Area (Schemes, Application Form, or Doc Upload) */}
      <div className="w-full md:w-1/2 bg-background overflow-y-auto custom-scrollbar h-full transition-colors duration-300">
        <AnimatePresence mode="wait">
          {currentState === ChatState.UPLOAD_DOCUMENTS ? (
            <motion.div
              key="upload-profile"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-8"
            >
              <div className="mb-10">
                <h2 className="text-2xl font-bold text-foreground mb-2 flex items-center space-x-3">
                  <FileText className="w-6 h-6 text-cyan-500" />
                  <span>Profile Document Checklist</span>
                </h2>
                <p className="text-foreground/40 text-sm">Please upload the following documents to help me analyze your eligibility.</p>
              </div>

              <div className="space-y-6">
                {profileDocs.map((doc, i) => (
                  <div key={i} className="bg-card border border-border rounded-3xl p-6 transition-all group relative overflow-hidden">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${doc.uploaded ? 'bg-emerald-500/10 text-emerald-500' : 'bg-cyan-500/10 text-cyan-500'}`}>
                          {doc.uploaded ? <CheckCircle2 className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-foreground">{doc.name}</h3>
                          <p className="text-xs text-foreground/40">{doc.uploaded ? (doc.file?.name || 'Uploaded') : 'Not uploaded yet'}</p>
                        </div>
                      </div>
                      {!doc.uploaded && (
                        <button 
                          onClick={() => {
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.accept = 'application/pdf';
                            input.onchange = (e: any) => {
                              if (e.target.files?.[0]) {
                                handleProfileDocUpload(i, e.target.files[0]);
                              }
                            };
                            input.click();
                          }}
                          className="px-4 py-2 bg-cyan-500 text-white rounded-xl font-bold text-xs hover:bg-cyan-400 transition-all shadow-md"
                        >
                          Upload PDF
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  onClick={processProfileDocuments}
                  disabled={profileDocs.some(d => !d.uploaded) || isProcessingDocs}
                  className={`w-full py-4 rounded-2xl font-bold transition-all shadow-lg flex items-center justify-center space-x-2 ${
                    profileDocs.some(d => !d.uploaded) || isProcessingDocs
                      ? 'bg-foreground/5 text-foreground/20 cursor-not-allowed border border-border'
                      : 'bg-cyan-500 text-white hover:bg-cyan-400'
                  }`}
                >
                  {isProcessingDocs ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Processing Documents...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      <span>Extract & Analyze Eligibility</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          ) : !showApplicationForm ? (
            <motion.div
              key="schemes"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-8"
            >
              <div className="mb-10">
                <h2 className="text-2xl font-bold text-foreground mb-2 flex items-center space-x-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  <span>{t.assistant.eligibility_results}</span>
                </h2>
                <p className="text-foreground/40 text-sm">{recommendations.length > 0 ? `We found ${recommendations.length} matches for your profile.` : t.assistant.no_results}</p>
              </div>

              <div className="space-y-6">
                {recommendations.length > 0 ? (
                  recommendations.map((scheme, i) => (
                    <motion.div
                      key={scheme.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="bg-card border border-border rounded-3xl p-6 hover:border-cyan-500/30 transition-all group relative overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 -mr-16 -mt-16 rounded-full blur-2xl group-hover:bg-cyan-500/10 transition-all"></div>
                      
                      <div className="flex items-center justify-between mb-4">
                        <span className="px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-500 text-[10px] font-bold uppercase tracking-widest border border-cyan-500/20">
                          {scheme.category}
                        </span>
                        <div className="flex items-center space-x-1 text-emerald-500 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{scheme.score}% Match</span>
                        </div>
                      </div>

                      <h3 className="text-xl font-bold text-foreground mb-3 group-hover:text-cyan-500 transition-colors">{scheme.name}</h3>
                      <p className="text-foreground/50 text-sm mb-6 leading-relaxed">{scheme.description}</p>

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
                          className="px-6 py-3 bg-foreground/5 text-foreground rounded-xl font-bold text-sm border border-border hover:bg-foreground/10 transition-all flex items-center justify-center space-x-2"
                        >
                          <span>Official Link</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="py-20 text-center flex flex-col items-center">
                    <div className="w-20 h-20 bg-card rounded-3xl flex items-center justify-center mb-6 border border-border shadow-sm">
                      <Sparkles className="w-10 h-10 text-foreground/20" />
                    </div>
                    <p className="text-foreground/40 max-w-xs mx-auto">{t.assistant.no_results}</p>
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
                  <h2 className="text-2xl font-bold text-foreground mb-1">Application Portal</h2>
                  <p className="text-foreground/40 text-sm">Applying for: <span className="text-cyan-500 font-bold">{applyingScheme.name}</span></p>
                </div>
                <button onClick={handleBackToSchemes} className="p-2 rounded-full bg-foreground/5 text-foreground/40 hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-8">
                {/* Progress Bar */}
                <div className="bg-card border border-border rounded-2xl p-4 transition-colors duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] text-foreground/40 uppercase tracking-widest font-bold">Application Progress</span>
                    <span className="text-xs text-cyan-500 font-bold">Step {applicationStep} of 4</span>
                  </div>
                  <div className="w-full h-1.5 bg-foreground/5 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)] transition-all duration-500" 
                      style={{ width: `${(applicationStep / 4) * 100}%` }}
                    ></div>
                  </div>
                </div>

                {/* Application Form Simulation */}
                {/* Application Steps */}
                <div className="bg-card border border-border rounded-3xl p-8 space-y-6 transition-colors duration-300">
                  {applicationStep === 1 && (
                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-cyan-500" />
                        </div>
                        <h3 className="text-lg font-bold text-foreground">Step 1: Document Checklist</h3>
                      </div>
                      <div className="space-y-3">
                        {applyingScheme.documents_required.map((doc: string, i: number) => {
                          const isChecked = checkedDocs.includes(doc);
                          return (
                            <div 
                              key={i} 
                              onClick={() => toggleDoc(doc)}
                              className={`flex items-center space-x-3 p-3 rounded-xl border cursor-pointer transition-all ${
                                isChecked ? 'bg-cyan-500/10 border-cyan-500/30' : 'bg-foreground/[0.02] border-border hover:bg-foreground/5'
                              }`}
                            >
                              <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                                isChecked ? 'bg-emerald-500 border-emerald-500' : 'border-foreground/20'
                              }`}>
                                <CheckCircle2 className={`w-3 h-3 text-white transition-opacity ${isChecked ? 'opacity-100' : 'opacity-0'}`} />
                              </div>
                              <span className={`text-sm ${isChecked ? 'text-foreground font-medium' : 'text-foreground/60'}`}>{doc}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {applicationStep === 2 && (
                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center">
                          <User className="w-5 h-5 text-cyan-500" />
                        </div>
                        <h3 className="text-lg font-bold text-foreground">Step 2: Personal Details</h3>
                      </div>
                      <div className="grid grid-cols-1 gap-4">
                        <input
                          type="text"
                          placeholder="Full Name"
                          value={formData.fullName}
                          onChange={(e) => setFormData({...formData, fullName: e.target.value})}
                          className="w-full bg-foreground/5 border border-border rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-500"
                        />
                        <input
                          type="email"
                          placeholder="Email Address"
                          value={formData.email}
                          onChange={(e) => setFormData({...formData, email: e.target.value})}
                          className="w-full bg-foreground/5 border border-border rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-500"
                        />
                        <input
                          type="text"
                          placeholder="Phone Number"
                          value={formData.phone}
                          onChange={(e) => setFormData({...formData, phone: e.target.value})}
                          className="w-full bg-foreground/5 border border-border rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-500"
                        />
                        <input
                          type="password"
                          placeholder="Last 4 digits of Aadhaar"
                          maxLength={4}
                          value={formData.aadhaar}
                          onChange={(e) => setFormData({...formData, aadhaar: e.target.value})}
                          className="w-full bg-foreground/5 border border-border rounded-xl p-3 text-sm focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                    </div>
                  )}

                  {applicationStep === 3 && (
                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center">
                          <ShieldCheck className="w-5 h-5 text-cyan-500" />
                        </div>
                        <h3 className="text-lg font-bold text-foreground">Step 3: Eligibility Sync</h3>
                      </div>
                      <div className="p-4 bg-cyan-500/5 border border-cyan-500/10 rounded-2xl space-y-4">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-foreground/60">Annual Income</span>
                          <span className="text-foreground font-bold">₹{userProfile.income || 0}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-foreground/60">Occupation</span>
                          <span className="text-foreground font-bold">{userProfile.occupation || 'N/A'}</span>
                        </div>
                      </div>
                      <p className="text-[10px] text-foreground/40 italic">I've synced these details from our earlier conversation to save you time.</p>
                    </div>
                  )}

                  {applicationStep === 4 && (
                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        </div>
                        <h3 className="text-lg font-bold text-foreground">Step 4: Review & Submit</h3>
                      </div>
                      <div className="space-y-3 bg-foreground/[0.02] p-4 rounded-2xl border border-border">
                        <div className="text-xs">
                          <span className="text-foreground/40">Scheme:</span> 
                          <span className="ml-2 font-bold text-cyan-500">{applyingScheme.name}</span>
                        </div>
                        <div className="text-xs">
                          <span className="text-foreground/40">Applicant:</span> 
                          <span className="ml-2 font-medium">{formData.fullName}</span>
                        </div>
                        <div className="text-xs">
                          <span className="text-foreground/40">Contact:</span> 
                          <span className="ml-2 font-medium">{formData.phone}</span>
                        </div>
                        <div className="text-xs">
                          <span className="text-foreground/40">Status:</span> 
                          <span className="ml-2 font-bold text-emerald-500">Ready to Submit</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-6 border-t border-border flex gap-3">
                    {applicationStep > 1 && (
                      <button 
                        onClick={() => setApplicationStep(applicationStep - 1)}
                        className="flex-1 py-4 bg-foreground/5 text-foreground rounded-2xl font-bold hover:bg-foreground/10 transition-all border border-border"
                      >
                        Back
                      </button>
                    )}
                    <button 
                      onClick={() => {
                        if (applicationStep < 4) {
                          setApplicationStep(applicationStep + 1);
                        } else {
                          alert("Congratulations! Your application has been submitted successfully.");
                          handleBackToSchemes();
                        }
                      }}
                      className="flex-[2] py-4 bg-cyan-500 text-white rounded-2xl font-bold hover:bg-cyan-400 transition-all shadow-lg flex items-center justify-center space-x-2"
                    >
                      <span>{applicationStep === 4 ? "Submit Application" : "Proceed to Next Step"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* AI Help Card */}
                <div className="bg-card border border-cyan-500/20 rounded-3xl p-6 flex items-start space-x-4 transition-colors duration-300">
                  <div className="w-10 h-10 rounded-full bg-cyan-500 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground mb-1">AI Assistant Tip</h4>
                    <p className="text-xs text-foreground/40 leading-relaxed">
                      {applicationStep === 1 && "Start by checking the required documents. If you have them ready, check the boxes to proceed."}
                      {applicationStep === 2 && "We need some basic info to pre-fill your application. We'll only use your Aadhaar for identity verification."}
                      {applicationStep === 3 && "I've matched these details from our chat. Re-verifying them ensures your application is accurate."}
                      {applicationStep === 4 && "Almost there! Review your details. Once submitted, your application will be sent to the local welfare department."}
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

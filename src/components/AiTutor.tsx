'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Paperclip, Sparkles, Bot, User, Heart, BookOpen } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useTimerStore } from '@/store/useTimerStore';

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
}

type AiMode = 'academic' | 'counselor';

export default function AiTutor() {
  const user = useTimerStore((state) => state.user);
  const [academicMessages, setAcademicMessages] = useState<Message[]>([]);
  const [counselorMessages, setCounselorMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [mode, setMode] = useState<AiMode>('academic');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messages = mode === 'academic' ? academicMessages : counselorMessages;
  const setMessages = mode === 'academic' ? setAcademicMessages : setCounselorMessages;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const newUserMsg: Message = { id: Date.now().toString(), role: 'user', content: input };
    const newMessages = [...messages, newUserMsg];
    setMessages(newMessages);
    setInput('');
    setIsTyping(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, mode }),
      });
      
      const data = await response.json();
      
      if (data.message) {
        const aiResponse: Message = { 
          id: (Date.now() + 1).toString(), 
          ...data.message
        };
        setMessages(prev => [...prev, aiResponse]);
        
        // Log to Supabase Analytics
        if (user) {
          try {
            await supabase.from('ai_chat_logs').insert({
              user_id: user.id,
              mode: mode,
              user_message: input,
              ai_response: aiResponse.content
            });
          } catch (logErr) {
            console.error("Failed to log chat to analytics:", logErr);
          }
        }
      }
    } catch (error) {
      console.error("Failed to fetch chat response:", error);
      const fallbackMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: '⚠️ I am having trouble connecting to the network right now. Please check your internet connection and try sending your message again! 🤍'
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const academicSuggestions = [
    "Explain Newton's Third Law with examples",
    "What is the difference between SN1 and SN2 reactions?",
    "Explain the Krebs cycle simply"
  ];

  const counselorSuggestions = [
    "I'm feeling really burnt out and stressed.",
    "How do I deal with exam anxiety?",
    "I feel like I'm falling behind my peers."
  ];

  const currentSuggestions = mode === 'academic' ? academicSuggestions : counselorSuggestions;
  const isCounselor = mode === 'counselor';
  const themeColor = isCounselor ? 'from-emerald-500 to-teal-500' : 'from-purple-500 to-blue-500';
  const msgColor = isCounselor ? 'bg-emerald-600/30 border-emerald-500/30' : 'bg-purple-600/30 border-purple-500/30';

  return (
    <div className="h-[calc(100dvh-72px)] md:h-[100dvh] pt-4 pb-3 md:py-8 px-4 max-w-4xl mx-auto w-full flex flex-col">
      <div className="mb-4 md:mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 pr-11 md:pr-0">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${themeColor} flex items-center justify-center shadow-glow-sm transition-colors`}>
            {isCounselor ? <Heart size={20} className="text-white" /> : <Bot size={20} className="text-white" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white transition-colors">
              {isCounselor ? 'StudyFlow Counselor' : 'StudyFlow Tutor'}
            </h1>
            <p className="text-sm text-white/50 transition-colors">
              {isCounselor ? 'A safe space to talk about stress, anxiety, or life.' : 'Always here to help you understand your subjects.'}
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="flex items-center bg-white/5 p-1 rounded-xl border border-white/10 w-max">
          <button 
            onClick={() => setMode('academic')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              !isCounselor ? 'bg-white/10 text-white shadow-sm' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <BookOpen size={16} /> Academic
          </button>
          <button 
            onClick={() => setMode('counselor')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              isCounselor ? 'bg-white/10 text-emerald-400 shadow-sm' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Heart size={16} /> Counselor
          </button>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto mb-6 pr-2 space-y-6 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
            <Sparkles size={48} className={`mb-4 transition-colors ${isCounselor ? 'text-emerald-400' : 'text-purple-400'}`} />
            <h2 className="text-2xl font-bold text-white mb-2">
              {isCounselor ? 'How are you feeling today?' : 'How can I help you study today?'}
            </h2>
            <p className="text-white/60 mb-8 max-w-md">
              {isCounselor 
                ? 'School can be overwhelming. Talk to me about burnout, stress, or anything on your mind. This is a judgment-free zone.'
                : 'Ask any question about your subjects, request practice problems, or ask for a concept explanation.'}
            </p>
            
            <div className="flex flex-col gap-3 w-full max-w-md">
              {currentSuggestions.map((suggestion, i) => (
                <button 
                  key={i}
                  onClick={() => setInput(suggestion)}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 text-sm text-left hover:bg-white/10 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <motion.div 
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-white/10' : `bg-gradient-to-br ${themeColor}`}`}>
                {msg.role === 'user' ? <User size={16} /> : (isCounselor ? <Heart size={16} /> : <Bot size={16} />)}
              </div>
              <div className={`max-w-[80%] rounded-2xl p-4 ${
                msg.role === 'user' 
                  ? `${msgColor} text-white rounded-tr-sm` 
                  : 'glass-card rounded-tl-sm text-white/90 leading-relaxed'
              }`}>
                {msg.content}
              </div>
            </motion.div>
          ))
        )}
        
        {isTyping && (
          <div className="flex gap-4">
             <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${themeColor}`}>
                {isCounselor ? <Heart size={16} /> : <Bot size={16} />}
              </div>
              <div className="glass-card rounded-2xl rounded-tl-sm p-4 flex gap-1 items-center">
                <div className="w-2 h-2 rounded-full bg-white/50 animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 rounded-full bg-white/50 animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 rounded-full bg-white/50 animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="relative">
        <div className={`absolute inset-0 bg-gradient-to-r ${themeColor} opacity-20 blur-xl -z-10 rounded-full transition-colors`}></div>
        <div className="glass-card p-2 rounded-full flex items-center gap-2 bg-dark-900/80">
          <button className="p-3 text-white/50 hover:text-white transition-colors">
            <Paperclip size={20} />
          </button>
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isCounselor ? "Share what's on your mind..." : "Ask anything..."}
            className="flex-1 bg-transparent border-none outline-none text-white placeholder-white/30 text-base sm:text-sm"
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim()}
            className="p-3 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

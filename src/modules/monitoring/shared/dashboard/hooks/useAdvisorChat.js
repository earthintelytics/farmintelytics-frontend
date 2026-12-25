// The Advisor tab's conversation. One AI agent endpoint answers questions and what-if scenarios: the
// chat shows the readable question; the agent also gets the portal context and, for scenarios, the
// advisor answer layout. The service (module) goes with every question, so the agent answers about this
// service's crop and results only (a rice question from the Rice portal is never answered about maize).
import { useEffect, useRef, useState } from 'react';
import * as api from '../../../../../services/organizationMonitorApi';
import { addNote } from '../../../../../services/appNotes';
import { ANSWER_FORMAT } from '../../../../assistant/scenarioTemplates';

const GREETING = { sender: 'assistant', text: "Ask about your fields: crop condition, water, weather or alerts. Answers use your own monitoring data." };
// Past conversations, kept in this browser per organisation and service (owner, 25 Dec 2026: the Assistant has a side
// panel of its history, as a chat assistant should). Thirty at most, the newest first.
const historyKey = (module) => `fi_chats:${localStorage.getItem('fi_tenant') || ''}:${module || 'org'}`;
const readHistory = (module) => { try { return JSON.parse(localStorage.getItem(historyKey(module)) || '[]') || []; } catch { return []; } };
const writeHistory = (module, list) => { try { localStorage.setItem(historyKey(module), JSON.stringify(list.slice(0, 30))); } catch { /* storage full or private */ } };
const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function useAdvisorChat({ contextLine, module = null, isOpen = true }) {
  const openRef = useRef(isOpen);
  openRef.current = isOpen;
  const [scenarioFormOpen, setScenarioFormOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([GREETING]);
  const [conversations, setConversations] = useState(() => readHistory(module));
  const [conversationId, setConversationId] = useState(newId);
  useEffect(() => { setConversations(readHistory(module)); setConversationId(newId()); setChatMessages([GREETING]); }, [module]);
  // Every exchange is saved into the open conversation, titled by its first question.
  useEffect(() => {
    const said = chatMessages.slice(1);
    if (!said.some((m) => m.sender === 'user')) return;
    const title = (said.find((m) => m.sender === 'user')?.text || 'Conversation').slice(0, 70);
    setConversations((list) => {
      const next = [{ id: conversationId, title, updated: Date.now(), messages: chatMessages.slice(-60) }, ...list.filter((c) => c.id !== conversationId)];
      writeHistory(module, next);
      return next;
    });
  }, [chatMessages, conversationId, module]);
  const newConversation = () => { setConversationId(newId()); setChatMessages([GREETING]); };
  const openConversation = (id) => { const c = conversations.find((x) => x.id === id); if (c) { setConversationId(id); setChatMessages(c.messages?.length ? c.messages : [GREETING]); } };
  const deleteConversation = (id) => {
    setConversations((list) => { const next = list.filter((c) => c.id !== id); writeHistory(module, next); return next; });
    if (id === conversationId) newConversation();
  };
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [suggestions, setSuggestions] = useState({ suggestions: [], groups: [] });   // questions the advisor can answer for this farm
  const chatEndRef = useRef(null);

  useEffect(() => {
    let live = true;
    api.getAdvisorSuggestions(module).then((s) => { if (live) setSuggestions(s); }).catch(() => {});
    return () => { live = false; };
  }, [module]);

  const handleChatSubmit = async (textToSend, scenarioMeta = null) => {
    const query = textToSend || chatInput;
    if (!query.trim() || chatLoading) return;
    setChatMessages(prev => [...prev, { sender: 'user', text: query, scenario: scenarioMeta?.scenario || null }]);
    if (!textToSend) setChatInput('');
    setChatLoading(true);
    const agentQuery = scenarioMeta
      ? `[Scenario ${scenarioMeta.scenario}] ${query}

Context: ${contextLine}.
${ANSWER_FORMAT}`
      : `${query}

Context: ${contextLine}.`;
    // The conversation so far (the first message is the greeting), so the advisor can follow on.
    const history = chatMessages.slice(1).filter(m => !m.error).slice(-8)
      .map(m => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));
    try {
      const result = await api.queryAiAgent(agentQuery, { history, ...(module ? { module } : {}) });
      const reply = result?.response || "No response from AI agent.";
      setChatMessages(prev => [...prev, { sender: 'assistant', text: reply, followUps: result?.follow_ups || [] }]);
      // Left the Assistant (or the tab) while it thought: a notice under the bell and a pop-up (owner, 25 Dec 2026).
      if (!openRef.current || document.hidden) addNote({ title: 'Your advisor answered', text: query, module: module || '', tab: 'ai-assistant' });
    } catch {
      setChatMessages(prev => [...prev, { sender: 'assistant', error: true, text: "Sorry, the AI assistant is unavailable right now. Please try again." }]);
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  return { suggestions, scenarioFormOpen, setScenarioFormOpen, chatMessages, setChatMessages, chatInput, setChatInput, chatLoading, chatEndRef, handleChatSubmit,
    conversations, conversationId, newConversation, openConversation, deleteConversation };
}

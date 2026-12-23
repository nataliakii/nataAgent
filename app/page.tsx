'use client';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabaseBrowser } from '../lib/supabase';

type ModelChoice = 'google' | 'openai';
type StoredChat = {
  id: string;
  owner_id: string;
  title: string;
  model_choice: ModelChoice;
  messages: UIMessage[];
  updated_at: string;
};
const db = supabaseBrowser();

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [chats, setChats] = useState<StoredChat[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [model, setModel] = useState<ModelChoice>('google');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!db) return;
    void db.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setAuthLoading(false);
    });
    const { data: subscription } = db.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  const loadChats = useCallback(async () => {
    if (!db || !user) return;
    const { data, error } = await db
      .from('conversations')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(50);
    if (error) {
      setNotice(error.message);
      return;
    }
    const items = (data ?? []) as StoredChat[];
    setChats(items);
    setSelectedId((previous) => previous && items.some((c) => c.id === previous) ? previous : items[0]?.id ?? null);
  }, [user]);

  useEffect(() => {
    if (!user) { setChats([]); setSelectedId(null); return; }
    void loadChats();
  }, [loadChats, user]);

  async function sendLogin() {
    if (!db) return;
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    setNotice(error ? error.message : 'Check your email for the sign-in link.');
  }

  async function newChat() {
    if (!db || !user) return;
    setBusy(true);
    const { data, error } = await db.from('conversations')
      .insert({ owner_id: user.id, title: 'New conversation', model_choice: model, messages: [] })
      .select('*')
      .single();
    setBusy(false);
    if (error) { setNotice(error.message); return; }
    const chat = data as StoredChat;
    setChats(prev => [chat, ...prev]);
    setSelectedId(chat.id);
  }

  const selected = chats.find((chat) => chat.id === selectedId);
  if (authLoading) return <main><p>Loading account...</p></main>;

  if (isSupabaseConfigured && !user) {
    return <main>
      <h1>nataAgent</h1>
      <p className="subtle">Sign in to keep your conversations private.</p>
      <form onSubmit={event => { event.preventDefault(); void sendLogin(); }}>
        <input aria-label="Email" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
        <button type="submit">Send sign-in link</button>
      </form>
      {notice && <p role="status">{notice}</p>}
    </main>;
  }

  return <main>
    <div className="topbar"><h1>nataAgent</h1>
      {user && <button className="secondary" onClick={() => void db?.auth.signOut()}>Sign out</button>}
    </div>
    {!isSupabaseConfigured && <p className="error">Local development only. Configure Supabase to enable account security and saved chats.</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="layout">
      <aside>
        {db && <button onClick={() => void newChat()} disabled={busy}>+ New conversation</button>}
        {chats.map(chat => <button key={chat.id} className={selectedId === chat.id ? '' : 'secondary'} onClick={() => { setSelectedId(chat.id); setModel(chat.model_choice); }}>{chat.title}</button>)}
      </aside>
      <section>
        <div className="topbar">
          <span className="subtle">{selected ? selected.title : 'Start a conversation'}</span>
          <select aria-label="Model provider" value={model} onChange={e => setModel(e.target.value as ModelChoice)}>
            <option value="google">Google Gemini</option>
            <option value="openai">OpenAI</option>
          </select>
        </div>
        {selected ? <ChatPanel key={selected.id} chat={selected} model={model} onSaved={() => void loadChats()} onError={setNotice} /> :
          isSupabaseConfigured ?
            <p className="subtle">Create a conversation to start chatting.</p> :
            <ChatPanel key="local" chat={null} model={model} onSaved={() => {}} onError={setNotice} />}
      </section>
    </div>
  </main>;
}

function ChatPanel({ chat, model, onSaved, onError }: {
  chat: StoredChat | null;
  model: ModelChoice;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const [input, setInput] = useState('');
  const transport = useMemo(() => new DefaultChatTransport({
    api: '/api/chat',
    // The transport supports async fetch, not async headers.
    fetch: async (input, init) => {
      const headers = new Headers(init?.headers);
      if (db) {
        const { data: { session } } = await db.auth.getSession();
        if (session) headers.set('Authorization', `Bearer ${session.access_token}`);
      }
      return fetch(input, { ...init, headers });
    },
    body: () => ({ modelChoice: model }),
  }), [model]);

  const { messages, sendMessage, status, error, stop } = useChat({
    id: chat?.id,
    messages: chat?.messages ?? [],
    transport,
    onFinish: ({ messages: finishedMessages, isError, isAbort }) => {
      if (!db || !chat || isError || isAbort) return;
      const title = finishedMessages.find(m => m.role === 'user')?.parts
        .filter(p => p.type === 'text').map(p => p.text).join(' ').slice(0, 60) || 'New conversation';
      void db.from('conversations')
        .update({
          messages: finishedMessages,
          title,
          model_choice: model,
          updated_at: new Date().toISOString(),
        })
        .eq('id', chat.id)
        .then(({ error: saveError }) => {
          if (saveError) onError(saveError.message);
          else onSaved();
        });
    },
  });
  return <>
    <div className="messages" role="log" aria-live="polite">
      {messages.length === 0 && <p className="subtle">Ask me something to begin.</p>}
      {messages.map(m => <section key={m.id} className={`message ${m.role}`}>
        <strong>{m.role === 'user' ? 'You' : 'nataAgent'}</strong>
        {m.parts.map((part, i) => part.type === 'text' ? <div key={i}>{part.text}</div> : null)}
      </section>)}
    </div>
    {error && <p className="error" role="alert">{error.message}</p>}
    <form onSubmit={event => {
      event.preventDefault();
      const text = input.trim();
      if (!text || status !== 'ready') return;
      void sendMessage({ text });
      setInput('');
    }}>
      <textarea aria-label="Message" value={input} onChange={e => setInput(e.target.value)} maxLength={12000} rows={4} placeholder="Ask a question..." />
      <div className="controls">
        <button disabled={!input.trim() || status !== 'ready'} type="submit">Send</button>
        <button className="secondary" disabled={status === 'ready'} type="button" onClick={() => stop()}>Stop</button>
      </div>
    </form>
  </>;
}

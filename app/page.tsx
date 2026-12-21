'use client';
import { useChat } from '@ai-sdk/react';
import { useState } from 'react';

export default function Home() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status, error, stop } = useChat();

  return (
    <main>
      <h1>nataAgent</h1>
      <p className="subtle">Phase 1 · Streaming AI chat with a read-only tool</p>
      <div className="messages" role="log" aria-live="polite">
        {messages.length === 0 && <p className="subtle">Ask me something to begin.</p>}
        {messages.map((message) => (
          <section className={`message ${message.role}`} key={message.id}>
            <strong>{message.role === 'user' ? 'You' : 'nataAgent'}</strong>
            {message.parts.map((part, index) =>
              part.type === 'text' ? <div key={index}>{part.text}</div> : null
            )}
          </section>
        ))}
      </div>
      {error && <p role="alert" className="error">{error.message}</p>}
      <form onSubmit={(event) => {
        event.preventDefault();
        const text = input.trim();
        if (!text || status !== 'ready') return;
        void sendMessage({ text });
        setInput('');
      }}>
        <textarea
          aria-label="Message"
          rows={4}
          maxLength={12000}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask a question..."
        />
        <div className="controls">
          <button type="submit" disabled={!input.trim() || status !== 'ready'}>Send</button>
          <button type="button" className="secondary" disabled={status === 'ready'} onClick={() => stop()}>Stop</button>
        </div>
      </form>
    </main>
  );
}

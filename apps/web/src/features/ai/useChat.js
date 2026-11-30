// One conversation with Pirento AI: load a saved chat, send a message and stream the reply, rate an answer.
// Used by the AI dashboard and by the Ask Pirento AI panel in every product dashboard.
import {useState} from 'react';
import {api, authFetch} from '../../lib/api/client';

export function useChat({product = '', onSent} = {}) {
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ratings, setRatings] = useState({});

  const open = async (id) => {
    setError('');
    setChatId(id);
    setRatings({});
    try {
      setMessages(id ? (await api(`/ai/chats/${id}`)).messages : []);
    } catch (err) {
      setError(err.message);
    }
  };

  /**
   * Sends `content`, with an optional file ({name, type, data} base64); returns false (and keeps nothing) when it
   * failed, so the caller can put the text back.
   */
  const send = async (content, file) => {
    if (!content || busy) return true;
    setError('');
    setBusy(true);
    const shown = file ? `[Attached: ${file.name}]\n${content}` : content;
    setMessages((m) => [...m, {role: 'user', content: shown}, {role: 'assistant', content: ''}]);
    try {
      const res = await authFetch(`/api/ai/chats/${chatId ?? 'new'}/messages`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({content, product, ...(file && {file})}),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error?.message ?? 'Something went wrong');
      const id = chatId ?? res.headers.get('x-chat-id');
      if (!chatId) setChatId(id);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        setMessages((m) => [...m.slice(0, -1), {role: 'assistant', content: m.at(-1).content + value}]);
      }
      // The saved answer carries any action cards Pirento AI offered; read it back once the text is in.
      const saved = await api(`/ai/chats/${id}`).catch(() => null);
      if (saved?.messages?.length) setMessages(saved.messages);
      onSent?.();
      return true;
    } catch (err) {
      setError(err.message);
      setMessages((m) => m.slice(0, -2));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const rate = async (index, rating) => {
    if (!chatId) return;
    try {
      await api(`/ai/chats/${chatId}/feedback`, {method: 'POST', body: {index, rating}});
      setRatings((r) => ({...r, [index]: rating}));
    } catch (err) {
      setError(err.message);
    }
  };

  return {chatId, messages, busy, error, ratings, open, send, rate};
}

"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { useAuth } from "@/components/AuthProvider";
import { SpaceBot } from "@/components/CelestialScene";
import { formatDate, useRemote, type Answer, type Citation, type Conversation, type Message, type ResearchDocument } from "@/lib/workspace";
import { Heading, Loading, Notice } from "./Shared";

function FormattedText({ text }: { text: string }) {
  return <div className="formatted-text"><ReactMarkdown components={{
    a: ({ children, href }) => href?.startsWith("https://") ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>,
    img: ({ alt }) => <span>{alt ? `[Image: ${alt}]` : "[Image omitted]"}</span>
  }}>{text}</ReactMarkdown></div>;
}
function Sources({ citations }: { citations: Citation[] }) {
  if (!citations.length) return null;
  return <div className="sources"><strong>Sources</strong>{citations.map(c => <details key={c.id}>
    <summary>[{c.id}] {c.title}{c.page ? ` · page ${c.page}` : ""}</summary><p>{c.excerpt}</p>
    {c.url?.startsWith("https://") && <a href={c.url} target="_blank" rel="noreferrer">Open reference ↗</a>}
  </details>)}</div>;
}
export function Assistant({ discoveryId, theorySlug }: { discoveryId: string | null; theorySlug: string | null }) {
  const { request } = useAuth();
  const conversations = useRemote<Conversation[]>("/api/assistant/conversations");
  const [conversation, setConversation] = useState<string | null>(null);
  const history = useRemote<Message[]>(conversation ? `/api/assistant/conversations/${conversation}` : null);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [context, setContext] = useState(discoveryId);
  const [theory, setTheory] = useState(theorySlug);
  const visibleConversations = conversations.data?.filter(c => c.title.toLowerCase().includes(historyQuery.trim().toLowerCase()));
  async function copyAnswer(text: string) {
    try { await navigator.clipboard.writeText(text); setCopyStatus("Answer copied."); }
    catch { setCopyStatus("Copy unavailable. You can select and copy the answer text."); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); const q = question.trim(); if (q.length < 3) return;
    setBusy(true); setError("");
    try {
      const answer = await request<Answer>("/api/assistant/ask", { method: "POST", body: JSON.stringify({
        question: q, conversation_id: conversation, discovery_id: context, theory_slug: theory
      }) });
      setQuestion(""); setConversation(answer.conversation_id); history.reload(); conversations.reload();
    } catch { setError("The assistant could not answer right now. Your question is still here; please retry."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this conversation?")) return;
    try {
      await request(`/api/assistant/conversations/${id}`, { method: "DELETE" });
      if (conversation === id) setConversation(null);
      conversations.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); }
  }
  return <><Heading eyebrow="Research companion" title="Space Assistant">Ask astronomy questions using the curated library and your uploaded research.</Heading>
    <div className="assistant-grid"><aside className="panel stack"><button className="secondary-button" onClick={() => { setConversation(null); setContext(null); setTheory(null); setError(""); setQuestion(""); setCopyStatus(""); }}>+ New conversation</button>
      <h3>History</h3>
      {!!conversations.data?.length && <input aria-label="Search conversation history" placeholder="Find a conversation" value={historyQuery} onChange={e => setHistoryQuery(e.target.value)}/>}
      {conversations.loading ? <Loading/> : conversations.error ? <Notice error={conversations.error} retry={conversations.reload}/> :
        visibleConversations?.length ? visibleConversations.map(c => <div className="history-item" key={c.id}>
          <button className={conversation === c.id ? "selected" : ""} onClick={() => { setConversation(c.id); setContext(null); setTheory(null); setError(""); setCopyStatus(""); }}>{c.title}</button>
          <button aria-label={`Delete ${c.title}`} onClick={() => void remove(c.id)}>×</button></div>) :
          <p className="muted">{historyQuery ? "No matching conversations." : "No conversations yet."}</p>}
    </aside><div className="panel stack chat-panel">
      <div className="assistant-intro"><SpaceBot/><div><strong>Your cosmic companion</strong><p className="muted">Ask about the universe or pick a question to get started.</p></div></div>
      {!conversation && <div className="suggested-questions">{["How do exoplanet transits work?", "What is a black hole?", "How did the universe begin?"].map(q =>
        <button type="button" className="secondary-button" key={q} onClick={() => setQuestion(q)}>{q}</button>)}</div>}
      {context && <div className="notice">Using your selected discovery as context. <button className="text-button" onClick={() => setContext(null)}>Remove</button></div>}
      {theory && <div className="notice">Using theory context: {theory}. <button className="text-button" onClick={() => setTheory(null)}>Remove</button></div>}
      {history.loading && conversation ? <Loading/> : history.error ? <Notice error={history.error} retry={history.reload}/> :
        history.data?.length ? <div className="chat-messages">{history.data.map((m, i) => <article key={i} className={`chat-message ${m.role}`}>
          <small>{m.role === "user" ? "You" : `CosmicLens · ${m.mode === "groq" ? "AI response" : "Retrieved excerpts"}`}</small>
          <FormattedText text={m.text}/>{m.role === "assistant" && <><Sources citations={m.citations}/>
            <button type="button" className="text-button" onClick={() => void copyAnswer(m.text)}>Copy answer</button></>}</article>)}</div> :
        <div className="empty-state">Ask about a topic, compare objects, or explore a document in your research library.</div>}
      {history.data?.length ? (() => {
        const last = [...history.data].reverse().find(m => m.role === "assistant");
        const topic = last?.citations[0]?.title;
        return topic ? <div className="suggested-questions" aria-label="Follow-up questions">
          {[`What evidence supports ${topic}?`, `What are the limitations of ${topic}?`].map(q =>
            <button type="button" className="secondary-button" key={q} onClick={() => setQuestion(q)}>{q}</button>)}
        </div> : null;
      })() : null}
      <form className="stack" onSubmit={submit}><label htmlFor="question">Your question</label>
        {copyStatus && <p role="status" className="muted">{copyStatus}</p>}
        <textarea id="question" value={question} onChange={e => setQuestion(e.target.value)} minLength={3} maxLength={2000} required placeholder="How do astronomers detect exoplanets?"/>
        <small className="muted">When Groq is configured, relevant excerpts and conversation context are sent to it to generate an answer.</small>
        {error && <Notice error={error}/>}<button className="primary-button" disabled={busy || question.trim().length < 3}>{busy ? "Researching…" : "Ask assistant"}</button>
      </form>
    </div></div></>;
}

export function ResearchDocuments() {
  const { request } = useAuth();
  const docs = useRemote<ResearchDocument[]>("/api/research/documents");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!file || !title.trim()) return;
    if (!/\.(pdf|txt)$/i.test(file.name) || file.size > 5 * 1024 * 1024) { setError("Choose a PDF or text file up to 5 MB."); return; }
    setBusy(true); setError(""); const body = new FormData(); body.set("file", file); body.set("title", title.trim()); body.set("topic", topic.trim());
    try { await request("/api/research/documents", { method: "POST", body }); setFile(null); setTitle(""); setTopic(""); docs.reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this document and its indexed excerpts?")) return;
    try { await request(`/api/research/documents/${id}`, { method: "DELETE" }); docs.reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); }
  }
  return <><div className="section-title"><h2>Your research documents</h2></div>
    <form className="panel stack" onSubmit={submit}><h2>Add a document</h2>
      <label>Document title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} required placeholder="Research notes"/></label>
      <label>Topic (optional)<input value={topic} onChange={e => setTopic(e.target.value)} maxLength={80} placeholder="Exoplanets"/></label>
      <label>PDF or text file · up to 5 MB<input type="file" accept=".pdf,.txt" required onChange={e => setFile(e.target.files?.[0] ?? null)}/></label>
      <small className="muted">Text-based PDFs are supported. Scanned pages require OCR before upload.</small>
      <button className="primary-button" disabled={busy || !file}>{busy ? "Indexing…" : "Upload & index"}</button>
      {error && <Notice error={error}/>}</form>
    <div className="section-title"><h2>Your documents</h2><Link href="/dashboard/assistant">Ask the assistant →</Link></div>
    {docs.loading ? <Loading/> : docs.error ? <Notice error={docs.error} retry={docs.reload}/> :
      docs.data?.length ? <div className="stack">{docs.data.map(d => <article className="panel document-row" key={d.id}>
        <div><h3>{d.title}</h3><small>{d.chunk_count} indexed excerpts · {formatDate(d.created_at)}</small></div>
        <button className="secondary-button" onClick={() => void remove(d.id)}>Delete</button></article>)}</div> :
      <div className="empty-state">No documents uploaded yet.</div>}</>;
}

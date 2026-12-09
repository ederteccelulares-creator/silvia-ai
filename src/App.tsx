import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AudioLines, CalendarDays, Check, ChevronRight, Command, Heart, Menu, Mic, MicOff, Plus, Send, Settings2, Sparkles, Sun, Volume2, X, LogOut } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import './styles.css'

type Message = { role: 'assistant' | 'user'; text: string; id?: string }
type SpeechRecognitionLike = {
  lang: string; interimResults: boolean; onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null
  onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void
}
declare global { interface Window { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike } }

const initial: Message[] = [{ role: 'assistant', text: 'Olá! Eu sou a Silvia. 💗 Estou aqui para ajudar a organizar seu dia, lembrar do que é importante e conversar com você. O que vamos fazer hoje?' }]

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [messages, setMessages] = useState(initial)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [chatLoading, setChatLoading] = useState(false)
  const [chatSaving, setChatSaving] = useState(false)
  const [chatError, setChatError] = useState('')
  const [draft, setDraft] = useState('')
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setAuthMessage('Não foi possível verificar sua sessão. Tente novamente.')
      setSession(data.session)
      setAuthReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthReady(true)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !session?.user.id) return
    let cancelled = false
    async function loadLatestConversation() {
      setChatLoading(true); setChatError('')
      const { data: conversation, error: conversationError } = await supabase!
        .from('conversations').select('id').eq('user_id', session!.user.id)
        .order('updated_at', { ascending: false }).limit(1).maybeSingle()
      if (cancelled) return
      if (conversationError) { setChatError('Não foi possível carregar suas conversas salvas.'); setChatLoading(false); return }
      if (!conversation) { setConversationId(null); setMessages(initial); setChatLoading(false); return }
      const { data: saved, error: messagesError } = await supabase!
        .from('messages').select('id, role, content').eq('conversation_id', conversation.id)
        .eq('user_id', session!.user.id).order('created_at', { ascending: true })
      if (cancelled) return
      if (messagesError) setChatError('Não foi possível carregar as mensagens desta conversa.')
      else {
        setConversationId(conversation.id)
        setMessages(saved?.length ? saved.map(item => ({ id: item.id, role: item.role as 'assistant' | 'user', text: item.content })) : initial)
      }
      setChatLoading(false)
    }
    void loadLatestConversation()
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  async function submitAuth(event: FormEvent) {
    event.preventDefault()
    if (!supabase || authBusy) return
    setAuthBusy(true); setAuthMessage('')
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: displayName.trim() } } })
        if (error) throw error
        if (data.session) {
          await supabase.from('profiles').upsert({ id: data.user!.id, display_name: displayName.trim() || null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })
          setAuthMessage('Conta criada! Seu acesso está ativo.')
        } else {
          setAuthMessage('Cadastro iniciado. Se a confirmação por e-mail estiver ativa, confira sua caixa de entrada para liberar o acesso.')
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        if (data.user) {
          await supabase.from('profiles').upsert({ id: data.user.id, display_name: (data.user.user_metadata?.display_name as string) || null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })
          setAuthMessage('')
        }
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Não foi possível concluir o acesso.')
    } finally { setAuthBusy(false) }
  }

  async function signOut() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) setAuthMessage('Não foi possível sair da conta. Tente novamente.')
    else { setMessages(initial); setConversationId(null); setDraft(''); setChatError('') }
  }

  function speak(text: string) {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'pt-BR'; utterance.rate = 1
    utterance.onstart = () => setSpeaking(true); utterance.onend = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  async function send(text = draft) {
    const value = text.trim()
    if (!value || chatSaving || chatLoading) return
    const reply = 'Recebi sua mensagem. Minha conexão com a inteligência artificial ainda está sendo preparada; por enquanto, não vou inventar respostas nem executar ações que ainda não estão conectadas.'
    const userMessage: Message = { role: 'user', text: value }
    const assistantMessage: Message = { role: 'assistant', text: reply }
    setMessages(prev => [...prev, userMessage, assistantMessage])
    setDraft(''); setChatError('')
    if (!supabase || !session?.user.id) return
    setChatSaving(true)
    try {
      let activeConversationId = conversationId
      if (!activeConversationId) {
        const { data: created, error: createError } = await supabase.from('conversations')
          .insert({ user_id: session.user.id, title: value.slice(0, 70) || 'Nova conversa' })
          .select('id').single()
        if (createError) throw createError
        activeConversationId = created.id
        setConversationId(activeConversationId)
      }
      const { error: insertError } = await supabase.from('messages').insert([
        { conversation_id: activeConversationId, user_id: session.user.id, role: 'user', content: value },
        { conversation_id: activeConversationId, user_id: session.user.id, role: 'assistant', content: reply },
      ])
      if (insertError) throw insertError
      await supabase.from('conversations').update({ updated_at: new Date().toISOString() })
        .eq('id', activeConversationId).eq('user_id', session.user.id)
    } catch (error) {
      setChatError('A mensagem apareceu nesta tela, mas não foi salva no banco. Verifique a conexão e tente novamente. ' + (error instanceof Error ? error.message : ''))
    } finally { setChatSaving(false) }
  }

  function toggleMic() {
    if (listening) { recognition.current?.stop(); setListening(false); return }
    const Engine = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Engine) { alert('Seu navegador não oferece reconhecimento de voz. Você pode digitar sua mensagem.'); return }
    const instance = new Engine()
    instance.lang = 'pt-BR'; instance.interimResults = false
    instance.onresult = event => { setDraft(event.results[0][0].transcript); setListening(false) }
    instance.onend = () => setListening(false); instance.onerror = () => setListening(false)
    recognition.current = instance; setListening(true); instance.start()
  }

  if (!authReady) return <div className="auth-screen"><div className="auth-card"><div className="brand-mark"><AudioLines size={22}/></div><h1>Preparando a Silvia...</h1><p>Verificando seu acesso com segurança.</p></div></div>

  if (!session) return <div className="auth-screen">
    <form className="auth-card" onSubmit={submitAuth}>
      <div className="auth-brand"><div className="brand-mark"><AudioLines size={22}/></div><div><strong>SILVIA<span> AI</span></strong><small>SUA ASSISTENTE PESSOAL</small></div></div>
      <div className="auth-eyebrow">SEU ESPAÇO PESSOAL E PRIVADO</div>
      <h1>{authMode === 'login' ? 'Bem-vindo de volta.' : 'Vamos começar.'}</h1>
      <p>{authMode === 'login' ? 'Entre para continuar com a Silvia.' : 'Crie sua conta para ter seu próprio espaço.'}</p>
      {authMode === 'signup' && <label>Como gostaria de ser chamado?<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Seu nome" autoComplete="name"/></label>}
      <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" required/></label>
      <label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={6} required/></label>
      <button className="auth-submit" type="submit" disabled={authBusy || !isSupabaseConfigured}>{authBusy ? 'Aguarde...' : authMode === 'login' ? 'Entrar na Silvia' : 'Criar minha conta'}</button>
      {!isSupabaseConfigured && <div className="auth-message">O ambiente ainda precisa receber a URL e a chave pública do projeto SILVIA AI para ativar o login.</div>}
      {authMessage && <div className="auth-message">{authMessage}</div>}
      <button className="auth-switch" type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthMessage('') }}>{authMode === 'login' ? 'Ainda não tem conta? Criar cadastro' : 'Já tem uma conta? Fazer login'}</button>
      <div className="auth-privacy">🔒 Seus dados ficam vinculados à sua própria conta.</div>
    </form>
  </div>

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><AudioLines size={21}/></div><div><strong>SILVIA<span> AI</span></strong><small>SUA ASSISTENTE PESSOAL</small></div><button className="mobile-close" onClick={() => setMenuOpen(false)}><X size={18}/></button></div>
      <button className="new-chat" onClick={() => { setMessages(initial); setConversationId(null); setChatError(''); setMenuOpen(false) }}><Plus size={17}/> Nova conversa</button>
      <div className="nav-label">ESPAÇO PESSOAL</div>
      <button className="nav-item active"><Sparkles size={18}/> Conversar</button>
      <button className="nav-item"><CalendarDays size={18}/> Agenda <span className="soon">EM BREVE</span></button>
      <button className="nav-item"><Check size={18}/> Lembretes <span className="soon">EM BREVE</span></button>
      <button className="nav-item"><Heart size={18}/> Minha memória <span className="soon">EM BREVE</span></button>
      <div className="sidebar-bottom"><div className="privacy"><div className="privacy-dot"/><div><b>Seu espaço, suas regras</b><small>Privacidade em primeiro lugar</small></div></div><button className="nav-item"><Settings2 size={18}/> Configurações</button><button className="nav-item" onClick={signOut}><LogOut size={17}/> Sair da conta</button><div className="version">SILVIA AI · VERSÃO 0.2.0</div></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}/>}
    <main className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu size={20}/></button><div className="status"><span className="status-dot"/> Acesso privado ativo</div><div className="top-actions"><span className="secure"><span/> {session.user.email}</span><button className="avatar">{(session.user.email?.[0] || 'S').toUpperCase()}</button></div></header>
      <section className="workspace">
        <div className="welcome"><div className="orb"><div className="orb-core"><AudioLines size={34}/></div><i/><i/><i/></div><div className="eyebrow"><Sparkles size={13}/> SUA COMPANHEIRA INTELIGENTE</div><h1>Olá<span>.</span></h1><p>Estou aqui. O que você precisa hoje?</p></div>
        <div className="chat-area">
          {chatLoading && <div className="chat-notice">Carregando suas conversas salvas...</div>}
          {chatError && <div className="chat-error">{chatError}</div>}
          {chatSaving && <div className="chat-notice">Salvando sua conversa...</div>}
          <div className="messages">{messages.map((m, i) => <div className={`message-row ${m.role}`} key={i}>{m.role === 'assistant' && <div className="mini-avatar"><AudioLines size={15}/></div>}<div className="bubble">{m.text}{m.role === 'assistant' && <button className="speak-button" title="Ouvir resposta" onClick={() => speak(m.text)}><Volume2 size={14}/></button>}</div></div>)}<div ref={bottom}/></div>
          <div className="composer"><textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder="Escreva para a Silvia..." rows={1}/><div className="composer-actions"><span className="hint"><Command size={12}/> Enter para enviar</span><div className="action-buttons"><button className={`mic-button ${listening ? 'recording' : ''}`} onClick={toggleMic} title={listening ? 'Parar gravação' : 'Falar'}>{listening ? <MicOff size={17}/> : <Mic size={17}/>}</button><button className="send-button" onClick={() => send()} disabled={!draft.trim()}><Send size={16}/></button></div></div></div>
          <div className="disclaimer">A Silvia está em fase inicial. Voz e conversa funcionam neste dispositivo; integrações serão ativadas após configuração.</div>
        </div>
        <div className="suggestions"><span>EXPERIMENTE</span>{['Me ajude a organizar meu dia','Crie um lembrete','Quero conversar um pouco'].map(s => <button key={s} onClick={() => send(s)}>{s}<ChevronRight size={13}/></button>)}</div>
      </section>
      <footer><span>Feita para estar ao seu lado.</span><span><Sun size={13}/> Um passo de cada vez</span></footer>
    </main>
  </div>
}

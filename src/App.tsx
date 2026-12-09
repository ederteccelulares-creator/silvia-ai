import { useEffect, useRef, useState } from 'react'
import { AudioLines, CalendarDays, Check, ChevronRight, Command, Heart, Menu, Mic, MicOff, Plus, Send, Settings2, Sparkles, Sun, Volume2, X } from 'lucide-react'
import './styles.css'

type Message = { role: 'assistant' | 'user'; text: string }
type SpeechRecognitionLike = {
  lang: string; interimResults: boolean; onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null
  onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void
}
declare global { interface Window { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike } }

const initial: Message[] = [{ role: 'assistant', text: 'Olá! Eu sou a Silvia. 💗 Estou aqui para ajudar a organizar seu dia, lembrar do que é importante e conversar com você. O que vamos fazer hoje?' }]

export default function App() {
  const [messages, setMessages] = useState(initial)
  const [draft, setDraft] = useState('')
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  function speak(text: string) {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'pt-BR'
    utterance.rate = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  function send(text = draft) {
    const value = text.trim()
    if (!value) return
    setMessages(prev => [...prev, { role: 'user', text: value }, { role: 'assistant', text: 'Recebi sua mensagem! Nesta primeira etapa, estou com a interface e a conversa local prontas. Em seguida vamos conectar minha inteligência, memória e agenda com segurança.' }])
    setDraft('')
  }

  function toggleMic() {
    if (listening) { recognition.current?.stop(); setListening(false); return }
    const Engine = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Engine) { alert('Seu navegador não oferece reconhecimento de voz. Você pode digitar sua mensagem.'); return }
    const instance = new Engine()
    instance.lang = 'pt-BR'; instance.interimResults = false
    instance.onresult = event => { const transcript = event.results[0][0].transcript; setDraft(transcript); setListening(false) }
    instance.onend = () => setListening(false)
    instance.onerror = () => setListening(false)
    recognition.current = instance; setListening(true); instance.start()
  }

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><AudioLines size={21}/></div><div><strong>SILVIA<span> AI</span></strong><small>SUA ASSISTENTE PESSOAL</small></div><button className="mobile-close" onClick={() => setMenuOpen(false)}><X size={18}/></button></div>
      <button className="new-chat" onClick={() => { setMessages(initial); setMenuOpen(false) }}><Plus size={17}/> Nova conversa</button>
      <div className="nav-label">ESPAÇO PESSOAL</div>
      <button className="nav-item active"><Sparkles size={18}/> Conversar</button>
      <button className="nav-item"><CalendarDays size={18}/> Agenda <span className="soon">EM BREVE</span></button>
      <button className="nav-item"><Check size={18}/> Lembretes <span className="soon">EM BREVE</span></button>
      <button className="nav-item"><Heart size={18}/> Minha memória <span className="soon">EM BREVE</span></button>
      <div className="sidebar-bottom"><div className="privacy"><div className="privacy-dot"/><div><b>Seu espaço, suas regras</b><small>Privacidade em primeiro lugar</small></div></div><button className="nav-item"><Settings2 size={18}/> Configurações</button><div className="version">SILVIA AI · VERSÃO 0.1.0</div></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}/>}
    <main className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu size={20}/></button><div className="status"><span className="status-dot"/> Assistente pronta</div><div className="top-actions"><span className="secure"><span/> Ambiente privado</span><button className="avatar">S</button></div></header>
      <section className="workspace">
        <div className="welcome"><div className="orb"><div className="orb-core"><AudioLines size={34}/></div><i/><i/><i/></div><div className="eyebrow"><Sparkles size={13}/> SUA COMPANHEIRA INTELIGENTE</div><h1>Boa noite<span>.</span></h1><p>Estou aqui. O que você precisa hoje?</p></div>
        <div className="chat-area">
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
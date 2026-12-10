import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'

type Message = { id: number; role: 'silvia' | 'user'; text: string }
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: any) => void) | null
  onerror: ((event: any) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

const desktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const styles = `
:root{font-family:Inter,Segoe UI,Arial,sans-serif;color:#eef3ff;background:#0b1020;font-synthesis:none}
*{box-sizing:border-box}body{margin:0;min-width:320px;min-height:100vh;background:radial-gradient(ellipse at 50% -20%,#24335d 0%,#10182d 42%,#090e1b 100%)}
button,input{font:inherit}.shell{min-height:100vh;display:flex;flex-direction:column;max-width:1120px;margin:auto;padding:28px 24px}
header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #ffffff18;padding:4px 0 22px}
.brand{display:flex;align-items:center;gap:13px}.orb{width:46px;height:46px;border-radius:16px;background:linear-gradient(145deg,#83e7ff,#6478f5 58%,#a17cff);box-shadow:0 0 35px #6c8cff55;display:grid;place-items:center;color:#071126;font-weight:900;font-size:21px}
.brand h1{font-size:19px;margin:0;letter-spacing:.3px}.brand p{font-size:12px;color:#91a2c7;margin:4px 0 0}
.status{display:flex;align-items:center;gap:8px;color:#9eafd2;font-size:12px}.dot{width:7px;height:7px;border-radius:50%;background:#55d6a4;box-shadow:0 0 12px #55d6a4}
main{display:grid;grid-template-columns:280px 1fr;gap:24px;flex:1;padding:28px 0}
aside,.chat{border:1px solid #ffffff16;background:#111a30c9;border-radius:22px;box-shadow:0 18px 60px #0003}
aside{padding:24px;display:flex;flex-direction:column;align-items:center;text-align:center}
.avatar{width:112px;height:112px;border-radius:50%;display:grid;place-items:center;margin:14px 0 18px;background:radial-gradient(circle at 35% 25%,#b8f4ff,#7488ff 48%,#493d9a 78%);box-shadow:0 0 0 8px #8298ff12,0 0 50px #6e8cff35;color:#0a1430;font-size:42px;font-weight:800}
aside h2{font-size:21px;margin:0 0 7px}aside .sub{font-size:13px;line-height:1.6;color:#98a9cc;margin:0}
.pill{margin-top:20px;padding:8px 12px;border:1px solid #ffffff18;border-radius:99px;font-size:11px;color:#aebee0;background:#ffffff08}
.hint{margin-top:auto;padding-top:28px;text-align:left;width:100%;font-size:12px;color:#91a2c7;line-height:1.8}.hint strong{color:#d9e5ff}
.chat{display:flex;flex-direction:column;min-height:560px;overflow:hidden}.chathead{padding:20px 22px;border-bottom:1px solid #ffffff14;display:flex;justify-content:space-between;align-items:center}.chathead strong{font-size:14px}.chathead span{font-size:11px;color:#8fa1c6}
.messages{flex:1;padding:24px;display:flex;flex-direction:column;gap:16px;overflow:auto}.bubble{max-width:82%;padding:14px 16px;border-radius:16px;font-size:14px;line-height:1.6;white-space:pre-wrap}.bubble.silvia{align-self:flex-start;background:#1b2946;border:1px solid #ffffff12;color:#e3ebff;border-bottom-left-radius:5px}.bubble.user{align-self:flex-end;background:linear-gradient(135deg,#526fe4,#715de0);color:white;border-bottom-right-radius:5px}
.composer{padding:18px;border-top:1px solid #ffffff14;display:flex;gap:10px}.composer input{flex:1;min-width:0;border:1px solid #ffffff1d;background:#0b1326;color:#f4f7ff;border-radius:13px;padding:14px 16px;outline:none}.composer input:focus{border-color:#7189ff}.action{border:1px solid #ffffff20;background:#202d4b;color:#dce6ff;border-radius:13px;padding:0 16px;cursor:pointer}.send{background:linear-gradient(135deg,#627cf1,#8465e9);border:0;color:white;font-weight:700;padding:0 22px}.action:disabled{opacity:.5;cursor:default}
footer{text-align:center;color:#687b9f;font-size:11px;padding:12px}
@media(max-width:760px){.shell{padding:18px 14px}main{grid-template-columns:1fr}.chat{min-height:500px}aside{padding:18px}.avatar{width:78px;height:78px;font-size:30px}.hint{display:none}.status{display:none}.bubble{max-width:94%}}
`

function App() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: 'silvia', text: 'Olá! Eu sou a Silvia. Esta é minha nova base para Windows.\n\nNesta primeira etapa consigo abrir alguns programas locais com comandos específicos. Ainda não vou fingir que tenho uma IA conectada: estamos construindo e testando cada função por partes.' },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const nextId = useRef(2)
  const recognition = useRef<Recognition | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  function add(role: Message['role'], text: string) {
    setMessages(current => [...current, { id: nextId.current++, role, text }])
  }

  async function send(text = input) {
    const request = text.trim()
    if (!request || busy) return
    setInput('')
    add('user', request)
    setBusy(true)
    try {
      const normalized = request.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      const commands: Array<{ keys: string[]; app: string }> = [
        { keys: ['bloco de notas', 'notepad'], app: 'notepad' },
        { keys: ['calculadora', 'calculator'], app: 'calculator' },
        { keys: ['explorador de arquivos', 'explorer', 'minhas pastas'], app: 'explorer' },
        { keys: ['gerenciador de tarefas', 'task manager'], app: 'task_manager' },
        { keys: ['paint'], app: 'paint' },
        { keys: ['configuracoes do windows', 'configuracoes', 'settings'], app: 'settings' },
        { keys: ['downloads', 'pasta de downloads'], app: 'downloads' },
        { keys: ['navegador', 'google', 'internet'], app: 'browser' },
        { keys: ['painel de controle'], app: 'control_panel' },
      ]
      const match = commands.find(command => command.keys.some(key => normalized.includes(key)) && /(abr|abra|abrir|inicie|iniciar|execut|execute|abre)/.test(normalized))
      if (match && desktop) {
        const result = await invoke<string>('open_allowed_app', { app: match.app })
        add('silvia', result)
      } else if (match) {
        add('silvia', 'Esse comando local funciona quando você abrir a versão instalada da Silvia no Windows. No navegador ele fica desativado por segurança.')
      } else {
        add('silvia', 'Ainda não tenho uma IA conectada nesta versão. Posso executar comandos locais permitidos, como abrir programas, pastas e configurações. Experimente: “Abrir calculadora”, “Abrir navegador”, “Abrir downloads” ou “Abrir gerenciador de tarefas”. A inteligência artificial será conectada na próxima etapa, depois de validarmos o aplicativo.')
      }
    } catch (error) {
      add('silvia', `Não consegui executar essa ação: ${String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  function startVoice() {
    const w = window as Window & { webkitSpeechRecognition?: new () => Recognition; SpeechRecognition?: new () => Recognition }
    const Speech = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!Speech) { add('silvia', 'O reconhecimento de voz não está disponível neste Windows/navegador. Você pode digitar o comando.'); return }
    const instance = new Speech()
    instance.lang = 'pt-BR'; instance.continuous = false; instance.interimResults = false
    instance.onresult = event => { const heard = event.results?.[0]?.[0]?.transcript || ''; if (heard) void send(heard) }
    instance.onerror = () => { setListening(false); add('silvia', 'Não consegui captar sua voz. Tente novamente ou digite o comando.') }
    instance.onend = () => setListening(false)
    recognition.current = instance
    setListening(true)
    instance.start()
  }

  return <>
    <style>{styles}</style>
    <div className="shell">
      <header>
        <div className="brand"><div className="orb">S</div><div><h1>SILVIA AI</h1><p>Assistente pessoal para Windows</p></div></div>
        <div className="status"><i className="dot"/>{desktop ? 'Aplicativo desktop ativo' : 'Modo de demonstração no navegador'}</div>
      </header>
      <main>
        <aside>
          <div className="avatar">S</div>
          <h2>Olá, sou a Silvia</h2>
          <p className="sub">Sua assistente para ajudar no computador. Vamos construir minhas funções com segurança, uma por uma.</p>
          <div className="pill">{desktop ? '● Conectada ao Windows' : '○ Prévia de interface'}</div>
          <div className="hint"><strong>Comandos locais disponíveis</strong><br/>• Abrir bloco de notas<br/>• Abrir calculadora<br/>• Abrir explorador de arquivos<br/>• Abrir navegador<br/>• Abrir downloads<br/>• Abrir gerenciador de tarefas<br/>• Abrir configurações<br/>• Abrir Paint</div>
        </aside>
        <section className="chat">
          <div className="chathead"><strong>Conversa com Silvia</strong><span>{messages.length - 1} mensagens</span></div>
          <div className="messages">
            {messages.map(message => <div key={message.id} className={`bubble ${message.role}`}>{message.text}</div>)}
            {busy && <div className="bubble silvia">Executando…</div>}
            <div ref={bottom}/>
          </div>
          <form className="composer" onSubmit={event => { event.preventDefault(); void send() }}>
            <button className="action" type="button" onClick={startVoice} disabled={listening} title="Falar">{listening ? 'Ouvindo…' : '🎙'}</button>
            <input value={input} onChange={event => setInput(event.target.value)} placeholder="Digite um comando para Silvia…" aria-label="Mensagem"/>
            <button className="action send" type="submit" disabled={busy || !input.trim()}>Enviar</button>
          </form>
        </section>
      </main>
      <footer>Silvia AI • Base local em construção • Nenhum comando é executado sem estar na lista permitida</footer>
    </div>
  </>
}

export default App

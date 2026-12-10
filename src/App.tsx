import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AudioLines, CalendarDays, Check, ChevronRight, Command, Heart, Menu, Mic, MicOff, Plus, Send, Settings2, Sparkles, Sun, Volume2, X, LogOut, Trash2, MessageSquare, Pencil, Bell, Clock, CalendarCheck } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import './styles.css'

type Message = { role: 'assistant' | 'user'; text: string; engine?: string; id?: string; memorySuggestion?: string; memoryCategory?: string; memorySaved?: boolean; calendarSuggestion?: { title: string; details: string; location: string; starts_at: string; ends_at: string }; calendarSaved?: boolean }
type Conversation = { id: string; title: string; updated_at: string }
type Reminder = { id: string; title: string; details: string | null; due_at: string | null; is_done: boolean }
type CalendarEvent = { id: string; title: string; details: string | null; location: string | null; starts_at: string; ends_at: string | null }
type MemoryItem = { id: string; category: string; content: string; is_active: boolean; created_at: string }
type SpeechRecognitionLike = {
  lang: string; interimResults: boolean; onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null
  onend: (() => void) | null; onerror: ((event: { error?: string }) => void) | null; start: () => void; stop: () => void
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
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeView, setActiveView] = useState<'chat' | 'reminders' | 'memory' | 'calendar'>('chat')
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([])
  const [calendarTitle, setCalendarTitle] = useState('')
  const [calendarDetails, setCalendarDetails] = useState('')
  const [calendarLocation, setCalendarLocation] = useState('')
  const [calendarStartsAt, setCalendarStartsAt] = useState('')
  const [calendarEndsAt, setCalendarEndsAt] = useState('')
  const [calendarSaving, setCalendarSaving] = useState(false)
  const [editingCalendarId, setEditingCalendarId] = useState<string | null>(null)
  const [calendarError, setCalendarError] = useState('')
  const [memories, setMemories] = useState<MemoryItem[]>([])
  const [memoriesLoading, setMemoriesLoading] = useState(false)
  const [memorySaving, setMemorySaving] = useState(false)
  const [memoryError, setMemoryError] = useState('')
  const [memoryContent, setMemoryContent] = useState('')
  const [memoryCategory, setMemoryCategory] = useState('preferência')
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null)
  const [remindersLoading, setRemindersLoading] = useState(false)
  const [reminderSaving, setReminderSaving] = useState(false)
  const [reminderError, setReminderError] = useState('')
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null)
  const [reminderTitle, setReminderTitle] = useState('')
  const [reminderDetails, setReminderDetails] = useState('')
  const [reminderDueAt, setReminderDueAt] = useState('')
  const [pushStatus, setPushStatus] = useState('')
  const [pushBusy, setPushBusy] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [chatSaving, setChatSaving] = useState(false)
  const [chatError, setChatError] = useState('')
  const [draft, setDraft] = useState('')
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceConversation, setVoiceConversation] = useState(false)
  const voiceConversationRef = useRef(false)
  const recognitionActiveRef = useRef(false)
  const voiceRestartTimerRef = useRef<number | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => () => {
    voiceConversationRef.current = false
    if (voiceRestartTimerRef.current !== null) window.clearTimeout(voiceRestartTimerRef.current)
    recognition.current?.stop()
    recognitionActiveRef.current = false
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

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
    async function loadConversationHistory() {
      setChatLoading(true); setChatError('')
      const { data: history, error: historyError } = await supabase!
        .from('conversations').select('id, title, updated_at').eq('user_id', session!.user.id)
        .order('updated_at', { ascending: false }).limit(50)
      if (cancelled) return
      if (historyError) { setChatError('Não foi possível carregar seu histórico.'); setChatLoading(false); return }
      setConversations(history || [])
      const latest = history?.[0]
      if (!latest) { setConversationId(null); setMessages(initial); setChatLoading(false); return }
      const { data: saved, error: messagesError } = await supabase!
        .from('messages').select('id, role, content').eq('conversation_id', latest.id)
        .eq('user_id', session!.user.id).order('created_at', { ascending: true })
      if (cancelled) return
      if (messagesError) setChatError('Não foi possível carregar as mensagens desta conversa.')
      else { setConversationId(latest.id); setMessages(saved?.length ? saved.map(item => ({ id: item.id, role: item.role as 'assistant' | 'user', text: item.content })) : initial) }
      setChatLoading(false)
    }
    void loadConversationHistory()
    return () => { cancelled = true }
  }, [session?.user.id])

  function decodeVapidKey(value: string) {
    const padding = '='.repeat((4 - value.length % 4) % 4)
    const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
    const raw = window.atob(base64)
    return Uint8Array.from([...raw].map(char => char.charCodeAt(0)))
  }

  async function enablePushNotifications() {
    const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPushStatus('Este navegador não oferece suporte a notificações push.')
      return
    }
    if (!vapidKey) {
      setPushStatus('A chave pública de notificações ainda precisa ser configurada no ambiente de publicação.')
      return
    }
    if (!supabase || !session?.user.id || pushBusy) return
    setPushBusy(true); setPushStatus('')
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('Permissão de notificações não concedida.')
      const appBase = import.meta.env.BASE_URL || '/'
      const registration = await navigator.serviceWorker.register(`${appBase}sw.js`, { scope: appBase })
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(vapidKey) })
      const json = subscription.toJSON()
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) throw new Error('O navegador não retornou os dados necessários da inscrição.')
      const { error } = await supabase.from('push_subscriptions').upsert({
        user_id: session.user.id, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth,
        expiration_time: json.expirationTime ? Math.floor(json.expirationTime) : null, updated_at: new Date().toISOString()
      }, { onConflict: 'endpoint' })
      if (error) throw error
      setPushStatus('Notificações ativadas neste dispositivo. O envio automático ainda depende da configuração do serviço de agendamento.')
    } catch (error) {
      setPushStatus(error instanceof Error ? error.message : 'Não foi possível ativar as notificações.')
    } finally { setPushBusy(false) }
  }

  async function loadReminders() {
    if (!supabase || !session?.user.id) return
    setRemindersLoading(true); setReminderError('')
    const { data, error } = await supabase.from('reminders').select('id, title, details, due_at, is_done').eq('user_id', session.user.id).order('is_done', { ascending: true }).order('due_at', { ascending: true })
    if (error) setReminderError('Não foi possível carregar seus lembretes.')
    else setReminders(data || [])
    setRemindersLoading(false)
  }

  useEffect(() => {
    if (activeView === 'reminders' && session?.user.id) void loadReminders()
  }, [activeView, session?.user.id])

  async function loadCalendarEvents() {
    if (!supabase || !session?.user.id) return
    setCalendarError('')
    const { data, error } = await supabase.from('calendar_events')
      .select('id, title, details, location, starts_at, ends_at')
      .eq('user_id', session.user.id).gte('starts_at', new Date(Date.now() - 86400000).toISOString())
      .order('starts_at', { ascending: true }).limit(100)
    if (error) setCalendarError('Não foi possível carregar sua agenda.')
    else setCalendarEvents(data || [])
  }

  useEffect(() => {
    if (activeView === 'calendar' && session?.user.id) void loadCalendarEvents()
  }, [activeView, session?.user.id])

  async function saveCalendarEvent(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session?.user.id || !calendarTitle.trim() || !calendarStartsAt || calendarSaving) return
    setCalendarSaving(true); setCalendarError('')
    const payload = {
      user_id: session.user.id, title: calendarTitle.trim(),
      details: calendarDetails.trim() || null, location: calendarLocation.trim() || null,
      starts_at: new Date(calendarStartsAt).toISOString(),
      ends_at: calendarEndsAt ? new Date(calendarEndsAt).toISOString() : null
    }
    const result = editingCalendarId
      ? await supabase.from('calendar_events').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editingCalendarId).eq('user_id', session.user.id)
      : await supabase.from('calendar_events').insert(payload)
    const { error } = result
    if (error) setCalendarError('Não foi possível salvar o compromisso. Confira a data e tente novamente.')
    else {
      setEditingCalendarId(null); setCalendarTitle(''); setCalendarDetails(''); setCalendarLocation('')
      setCalendarStartsAt(''); setCalendarEndsAt('')
      await loadCalendarEvents()
    }
    setCalendarSaving(false)
  }

  function editCalendarEvent(item: CalendarEvent) {
    setEditingCalendarId(item.id); setCalendarTitle(item.title); setCalendarDetails(item.details || ''); setCalendarLocation(item.location || '')
    setCalendarStartsAt(new Date(new Date(item.starts_at).getTime() - new Date(item.starts_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16))
    setCalendarEndsAt(item.ends_at ? new Date(new Date(item.ends_at).getTime() - new Date(item.ends_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function resetCalendarForm() {
    setEditingCalendarId(null); setCalendarTitle(''); setCalendarDetails(''); setCalendarLocation(''); setCalendarStartsAt(''); setCalendarEndsAt('')
  }

  async function deleteCalendarEvent(item: CalendarEvent) {
    if (!supabase || !session?.user.id) return
    if (!window.confirm('Excluir este compromisso da agenda?')) return
    const { error } = await supabase.from('calendar_events').delete().eq('id', item.id).eq('user_id', session.user.id)
    if (error) setCalendarError('Não foi possível excluir o compromisso.')
    else setCalendarEvents(prev => prev.filter(row => row.id !== item.id))
  }

  async function loadMemories() {
    if (!supabase || !session?.user.id) return
    setMemoriesLoading(true); setMemoryError('')
    const { data, error } = await supabase.from('memory_items').select('id, category, content, is_active, created_at')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(100)
    if (error) setMemoryError('Não foi possível carregar suas memórias.')
    else setMemories(data || [])
    setMemoriesLoading(false)
  }

  useEffect(() => {
    if (activeView === 'memory' && session?.user.id) void loadMemories()
  }, [activeView, session?.user.id])

  function resetMemoryForm() { setEditingMemoryId(null); setMemoryContent(''); setMemoryCategory('preferência') }

  async function saveMemory(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session?.user.id || !memoryContent.trim() || memorySaving) return
    setMemorySaving(true); setMemoryError('')
    const payload = { category: memoryCategory, content: memoryContent.trim(), is_active: true, source: 'manual', updated_at: new Date().toISOString() }
    const result = editingMemoryId
      ? await supabase.from('memory_items').update(payload).eq('id', editingMemoryId).eq('user_id', session.user.id)
      : await supabase.from('memory_items').insert({ ...payload, user_id: session.user.id })
    if (result.error) setMemoryError('Não foi possível salvar esta memória.')
    else { resetMemoryForm(); await loadMemories() }
    setMemorySaving(false)
  }

  function editMemory(item: MemoryItem) { setEditingMemoryId(item.id); setMemoryContent(item.content); setMemoryCategory(item.category) }

  async function toggleMemory(item: MemoryItem) {
    if (!supabase || !session?.user.id) return
    const { error } = await supabase.from('memory_items').update({ is_active: !item.is_active, updated_at: new Date().toISOString() }).eq('id', item.id).eq('user_id', session.user.id)
    if (error) setMemoryError('Não foi possível atualizar esta memória.')
    else setMemories(prev => prev.map(row => row.id === item.id ? { ...row, is_active: !row.is_active } : row))
  }

  async function removeMemory(item: MemoryItem) {
    if (!supabase || !session?.user.id) return
    if (!window.confirm('Apagar definitivamente esta memória?')) return
    const { error } = await supabase.from('memory_items').delete().eq('id', item.id).eq('user_id', session.user.id)
    if (error) setMemoryError('Não foi possível apagar esta memória.')
    else { setMemories(prev => prev.filter(row => row.id !== item.id)); if (editingMemoryId === item.id) resetMemoryForm() }
  }

  function resetReminderForm() {
    setEditingReminderId(null); setReminderTitle(''); setReminderDetails(''); setReminderDueAt('')
  }

  async function saveReminder(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session?.user.id || !reminderTitle.trim() || reminderSaving) return
    setReminderSaving(true); setReminderError('')
    const payload = { title: reminderTitle.trim(), details: reminderDetails.trim() || null, due_at: reminderDueAt ? new Date(reminderDueAt).toISOString() : null, notified_at: null, updated_at: new Date().toISOString() }
    const result = editingReminderId
      ? await supabase.from('reminders').update(payload).eq('id', editingReminderId).eq('user_id', session.user.id)
      : await supabase.from('reminders').insert({ ...payload, user_id: session.user.id })
    if (result.error) setReminderError('Não foi possível salvar o lembrete. Confira os dados e tente novamente.')
    else { resetReminderForm(); await loadReminders() }
    setReminderSaving(false)
  }

  function editReminder(item: Reminder) {
    setEditingReminderId(item.id); setReminderTitle(item.title); setReminderDetails(item.details || '')
    setReminderDueAt(item.due_at ? new Date(new Date(item.due_at).getTime() - new Date(item.due_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
  }

  async function toggleReminder(item: Reminder) {
    if (!supabase || !session?.user.id) return
    const { error } = await supabase.from('reminders').update({ is_done: !item.is_done, notified_at: item.is_done ? null : undefined, updated_at: new Date().toISOString() }).eq('id', item.id).eq('user_id', session.user.id)
    if (error) setReminderError('Não foi possível atualizar o lembrete.')
    else setReminders(prev => prev.map(row => row.id === item.id ? { ...row, is_done: !row.is_done } : row))
  }

  async function removeReminder(item: Reminder) {
    if (!supabase || !session?.user.id) return
    if (!window.confirm('Excluir o lembrete "' + item.title + '"?')) return
    const { error } = await supabase.from('reminders').delete().eq('id', item.id).eq('user_id', session.user.id)
    if (error) setReminderError('Não foi possível excluir o lembrete.')
    else { setReminders(prev => prev.filter(row => row.id !== item.id)); if (editingReminderId === item.id) resetReminderForm() }
  }

  async function openConversation(id: string) {
    if (!supabase || !session?.user.id || chatSaving) return
    setChatLoading(true); setChatError('')
    const { data, error } = await supabase.from('messages').select('id, role, content').eq('conversation_id', id).eq('user_id', session.user.id).order('created_at', { ascending: true })
    if (error) setChatError('Não foi possível abrir esta conversa.')
    else { setConversationId(id); setMessages(data?.length ? data.map(item => ({ id: item.id, role: item.role as 'assistant' | 'user', text: item.content })) : initial); setMenuOpen(false) }
    setChatLoading(false)
  }

  async function deleteConversation(id: string) {
    if (!supabase || !session?.user.id) return
    if (!window.confirm('Excluir esta conversa e todas as mensagens dela? Essa ação não pode ser desfeita.')) return
    const { error } = await supabase.from('conversations').delete().eq('id', id).eq('user_id', session.user.id)
    if (error) { setChatError('Não foi possível excluir a conversa.'); return }
    setConversations(prev => prev.filter(item => item.id !== id))
    if (conversationId === id) { setConversationId(null); setMessages(initial) }
    setChatError('')
  }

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

  // iOS Safari exige que a síntese de voz seja desbloqueada durante um gesto do usuário.
  // A fala real pode chegar depois da resposta da API, então fazemos um pequeno "aquecimento" no clique.
  function unlockSpeech() {
    if (!('speechSynthesis' in window)) return
    const warmup = new SpeechSynthesisUtterance(' ')
    warmup.lang = 'pt-BR'
    warmup.volume = 0
    warmup.rate = 10
    window.speechSynthesis.speak(warmup)
    window.setTimeout(() => window.speechSynthesis.cancel(), 80)
  }

  function speak(text: string) {
    if (!('speechSynthesis' in window)) {
      setChatError('Este navegador não oferece reprodução de voz. Abra a Silvia no Safari atualizado ou em outro navegador compatível.')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'pt-BR'
    utterance.rate = 0.94
    utterance.pitch = 1.05
    const chooseVoice = () => {
      const voices = window.speechSynthesis.getVoices()
      const portugueseVoice = voices.find(voice => voice.lang.toLowerCase() === 'pt-br')
        || voices.find(voice => voice.lang.toLowerCase().startsWith('pt'))
      if (portugueseVoice) utterance.voice = portugueseVoice
    }
    chooseVoice()
    window.speechSynthesis.onvoiceschanged = chooseVoice
    utterance.onstart = () => { setSpeaking(true); setChatError('') }
    utterance.onend = () => {
      setSpeaking(false)
      if (voiceConversationRef.current) window.setTimeout(() => startVoiceListening(), 350)
    }
    utterance.onerror = event => {
      setSpeaking(false)
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        setChatError('O navegador bloqueou o áudio. Toque no ícone de alto-falante da resposta para liberar a fala.')
      }
    }
    window.speechSynthesis.speak(utterance)
  }

  async function send(text = draft) {
    const value = text.trim()
    if (!value || chatSaving || chatLoading) return
    if (!supabase || !session?.user.id) {
      setChatError('Entre na sua conta para conversar com a Silvia.')
      return
    }
    unlockSpeech()
    setDraft(''); setChatError(''); setChatSaving(true)
    const optimisticUser: Message = { role: 'user', text: value }
    setMessages(prev => [...prev, optimisticUser])
    try {
      let activeConversationId = conversationId
      if (!activeConversationId) {
        const { data: created, error } = await supabase.from('conversations')
          .insert({ user_id: session.user.id, title: value.slice(0, 70) || 'Nova conversa' })
          .select('id').single()
        if (error) throw error
        activeConversationId = created.id
        setConversationId(activeConversationId)
      }
      const { data, error } = await supabase.functions.invoke('silvia-chat', {
        body: (() => {
          const now = new Date()
          const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'
          const local = new Date(now.toLocaleString('en-US', { timeZone: timezone }))
          const offsetMinutes = Math.round((local.getTime() - now.getTime()) / 60000)
          const sign = offsetMinutes >= 0 ? '+' : '-'
          const absOffset = Math.abs(offsetMinutes)
          const offset = sign + String(Math.floor(absOffset / 60)).padStart(2, '0') + ':' + String(absOffset % 60).padStart(2, '0')
          const localNow = new Date(now.getTime() + offsetMinutes * 60000).toISOString().slice(0, 19) + offset
          return { conversation_id: activeConversationId, message: value, local_now: localNow, timezone }
        })()
      })
      if (error) throw error
      if (!data?.reply) throw new Error('A Silvia não retornou uma resposta.')
      const assistantMessage: Message = { role: 'assistant', text: data.reply, engine: typeof data.model === 'string' ? data.model : undefined, memorySuggestion: data.memory_suggestion || '', memoryCategory: data.memory_category || 'preferência', calendarSuggestion: data.calendar_suggestion?.starts_at ? data.calendar_suggestion : undefined }
      setMessages(prev => [...prev, assistantMessage])
      const updatedAt = new Date().toISOString()
      setConversations(prev => {
        const existing = prev.find(item => item.id === activeConversationId)
        const item = { id: activeConversationId!, title: existing?.title || value.slice(0, 70), updated_at: updatedAt }
        return [item, ...prev.filter(row => row.id !== activeConversationId)].slice(0, 50)
      })
      if (data.reply) speak(data.reply)
    } catch (error) {
      let friendlyError = 'Não foi possível conectar à inteligência artificial. Tente novamente.'
      const context = error && typeof error === 'object' && 'context' in error ? (error as { context?: unknown }).context : null
      if (context instanceof Response) {
        try {
          const payload = await context.clone().json()
          if (typeof payload?.error === 'string') friendlyError = payload.error
        } catch { /* mantém a mensagem amigável padrão */ }
      } else if (error instanceof Error && error.message && !error.message.includes('non-2xx')) {
        friendlyError = error.message
      }
      setMessages(prev => [...prev, { role: 'assistant', text: friendlyError }])
      setChatError('')
    } finally { setChatSaving(false) }
  }

  async function saveSuggestedMemory(index: number) {
    const item = messages[index]
    if (!supabase || !session?.user.id || !item?.memorySuggestion || item.memorySaved) return
    const { error } = await supabase.from('memory_items').insert({
      user_id: session.user.id, category: item.memoryCategory || 'preferência',
      content: item.memorySuggestion, source: 'conversation', is_active: true
    })
    if (error) { setChatError('Não consegui salvar essa memória. Tente novamente.'); return }
    setMessages(prev => prev.map((row, i) => i === index ? { ...row, memorySaved: true } : row))
  }

  async function saveSuggestedCalendarEvent(index: number) {
    const item = messages[index]
    const suggestion = item?.calendarSuggestion
    if (!supabase || !session?.user.id || !suggestion?.starts_at || item.calendarSaved) return
    const startsAt = new Date(suggestion.starts_at)
    const endsAt = suggestion.ends_at ? new Date(suggestion.ends_at) : null
    if (Number.isNaN(startsAt.getTime()) || (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt))) {
      setChatError('A data sugerida não é válida. Peça à Silvia para confirmar o horário.'); return
    }
    const { error } = await supabase.from('calendar_events').insert({
      user_id: session.user.id, title: suggestion.title,
      details: suggestion.details || null, location: suggestion.location || null,
      starts_at: startsAt.toISOString(), ends_at: endsAt?.toISOString() || null
    })
    if (error) { setChatError('Não consegui adicionar esse compromisso à agenda.'); return }
    setMessages(prev => prev.map((row, i) => i === index ? { ...row, calendarSaved: true } : row))
  }

  function startVoiceListening() {
    const Engine = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Engine) {
      setVoiceConversation(false); voiceConversationRef.current = false
      setChatError('Este navegador não oferece reconhecimento de voz contínuo. Você pode usar o microfone comum ou digitar.')
      return
    }
    if (recognitionActiveRef.current) return
    if (voiceRestartTimerRef.current !== null) {
      window.clearTimeout(voiceRestartTimerRef.current)
      voiceRestartTimerRef.current = null
    }
    const instance = new Engine()
    let receivedTranscript = false
    instance.lang = 'pt-BR'
    instance.interimResults = false
    instance.onresult = event => {
      const transcript = event.results[0][0].transcript.trim()
      receivedTranscript = Boolean(transcript)
      setListening(false)
      if (!transcript) return
      if (voiceConversationRef.current) void send(transcript)
      else setDraft(transcript)
    }
    instance.onend = () => {
      if (recognition.current === instance) recognition.current = null
      recognitionActiveRef.current = false
      setListening(false)
      // Safari/iOS can end a recognition cycle even while voice mode remains enabled.
      // Restart only after the previous instance has fully ended.
      if (voiceConversationRef.current && !window.speechSynthesis?.speaking && !receivedTranscript) {
        voiceRestartTimerRef.current = window.setTimeout(() => {
          voiceRestartTimerRef.current = null
          if (voiceConversationRef.current && !recognitionActiveRef.current && !window.speechSynthesis?.speaking) startVoiceListening()
        }, 900)
      }
    }
    instance.onerror = event => {
      setListening(false)
      const error = event?.error || 'unknown'
      if (error === 'no-speech' || error === 'aborted') return
      if (error === 'not-allowed' || error === 'service-not-allowed') {
        voiceConversationRef.current = false
        setVoiceConversation(false)
        setChatError('O acesso ao microfone foi bloqueado. Permita o microfone nas configurações do Safari e tente novamente.')
        return
      }
      if (voiceConversationRef.current) {
        setChatError('O navegador pausou a escuta. A Silvia tentará retomar; se não conseguir, toque novamente no botão de conversa por voz.')
      }
    }
    recognition.current = instance
    recognitionActiveRef.current = true
    setListening(true)
    try { instance.start() } catch {
      recognitionActiveRef.current = false
      recognition.current = null
      setListening(false)
      if (voiceConversationRef.current) {
        voiceConversationRef.current = false
        setVoiceConversation(false)
        setChatError('Não foi possível iniciar o microfone. Verifique a permissão do navegador.')
      }
    }
  }

  function toggleVoiceConversation() {
    if (voiceConversationRef.current) {
      voiceConversationRef.current = false; setVoiceConversation(false)
      if (voiceRestartTimerRef.current !== null) { window.clearTimeout(voiceRestartTimerRef.current); voiceRestartTimerRef.current = null }
      recognition.current?.stop()
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
      setListening(false); setSpeaking(false); return
    }
    if (!('speechSynthesis' in window)) { setChatError('Este navegador não oferece reprodução de voz.'); return }
    unlockSpeech()
    voiceConversationRef.current = true; setVoiceConversation(true); setChatError('')
    startVoiceListening()
  }

  function toggleMic() {
    if (listening) { recognition.current?.stop(); setListening(false); return }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false); voiceConversationRef.current = false; setVoiceConversation(false)
    startVoiceListening()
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
      <div className="history-heading"><span>CONVERSAS RECENTES</span><span>{conversations.length}</span></div>
      <div className="conversation-list">
        {conversations.length === 0 ? <div className="history-empty">Suas conversas aparecerão aqui.</div> : conversations.map(item => <div className={"conversation-item " + (conversationId === item.id ? "selected" : "")} key={item.id}>
          <button className="conversation-open" onClick={() => openConversation(item.id)} title={item.title}><MessageSquare size={14}/><span>{item.title}</span></button>
          <button className="conversation-delete" onClick={() => deleteConversation(item.id)} title="Excluir conversa" aria-label={"Excluir " + item.title}><Trash2 size={14}/></button>
        </div>)}
      </div>
      <button className={"nav-item " + (activeView === "chat" ? "active" : "")} onClick={() => { setActiveView("chat"); setMenuOpen(false) }}><Sparkles size={18}/> Conversar</button>
      <button className={"nav-item " + (activeView === "calendar" ? "active" : "")} onClick={() => { setActiveView("calendar"); setMenuOpen(false) }}><CalendarDays size={18}/> Agenda</button>
      <button className={"nav-item " + (activeView === "reminders" ? "active" : "")} onClick={() => { setActiveView("reminders"); setMenuOpen(false) }}><Check size={18}/> Lembretes</button>
      <button className={"nav-item " + (activeView === "memory" ? "active" : "")} onClick={() => { setActiveView("memory"); setMenuOpen(false) }}><Heart size={18}/> Minha memória</button>
      <div className="sidebar-bottom"><div className="privacy"><div className="privacy-dot"/><div><b>Seu espaço, suas regras</b><small>Privacidade em primeiro lugar</small></div></div><button className="nav-item"><Settings2 size={18}/> Configurações</button><button className="nav-item" onClick={signOut}><LogOut size={17}/> Sair da conta</button><div className="version">SILVIA AI · VERSÃO 0.2.0</div></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}/>}
    <main className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu size={20}/></button><div className="status"><span className="status-dot"/> Acesso privado ativo</div><div className="top-actions"><span className="secure"><span/> {session.user.email}</span><button className="avatar">{(session.user.email?.[0] || 'S').toUpperCase()}</button></div></header>
      <section className="workspace">
        {activeView === 'calendar' ? <div className="reminders-page">
          <div className="reminders-heading"><div className="eyebrow"><CalendarDays size={13}/> ORGANIZAÇÃO PESSOAL</div><h1>Minha agenda<span>.</span></h1><p>Cadastre compromissos e mantenha seus horários organizados. A criação é sempre confirmada por você.</p></div>
          <form className="reminder-form" onSubmit={saveCalendarEvent}>
            <div className="reminder-form-title"><span>{editingCalendarId ? "EDITAR COMPROMISSO" : "NOVO COMPROMISSO"}</span><CalendarCheck size={16}/></div>
            <label>Nome do compromisso<input value={calendarTitle} onChange={e => setCalendarTitle(e.target.value)} placeholder="Ex.: Consulta, reunião, aniversário..." maxLength={300} required/></label>
            <label>Data e horário de início<input type="datetime-local" value={calendarStartsAt} onChange={e => setCalendarStartsAt(e.target.value)} required/></label>
            <label>Data e horário de término (opcional)<input type="datetime-local" value={calendarEndsAt} onChange={e => setCalendarEndsAt(e.target.value)}/></label>
            <label>Local (opcional)<input value={calendarLocation} onChange={e => setCalendarLocation(e.target.value)} placeholder="Endereço ou local"/></label>
            <label>Detalhes (opcional)<textarea value={calendarDetails} onChange={e => setCalendarDetails(e.target.value)} placeholder="Informações adicionais..." rows={2}/></label>
            <div className="reminder-form-actions"><button className="reminder-save" type="submit" disabled={calendarSaving || !calendarTitle.trim() || !calendarStartsAt || (!!calendarEndsAt && new Date(calendarEndsAt) <= new Date(calendarStartsAt))}>{calendarSaving ? 'Salvando...' : editingCalendarId ? 'Salvar alterações' : 'Adicionar à agenda'}</button></div>
          </form>
          {editingCalendarId && <button type="button" className="reminder-cancel" onClick={resetCalendarForm}>Cancelar edição</button>}{calendarError && <div className="chat-error">{calendarError}</div>}
          <div className="reminders-list-heading"><strong>Próximos compromissos</strong><span>{calendarEvents.length} agendados</span></div>
          {calendarEvents.length === 0 ? <div className="reminders-empty"><CalendarCheck size={27}/><strong>Sua agenda está livre</strong><span>Adicione um compromisso acima.</span></div> : <div className="reminder-list">{calendarEvents.map(item => <article className="reminder-card" key={item.id}>
            <div className="reminder-info"><strong>{item.title}</strong><span><Clock size={12}/>{new Date(item.starts_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' })}</span>{item.location && <p>{item.location}</p>}{item.details && <p>{item.details}</p>}</div>
            <div className="reminder-actions"><button onClick={() => editCalendarEvent(item)} title="Editar compromisso"><Pencil size={14}/></button><button onClick={() => deleteCalendarEvent(item)} title="Excluir compromisso"><Trash2 size={14}/></button></div>
          </article>)}</div>}
        </div> : activeView === 'memory' ? <div className="reminders-page memory-page">
          <div className="reminders-heading"><div className="eyebrow"><Heart size={13}/> MEMÓRIA PESSOAL</div><h1>O que a Silvia lembra<span>.</span></h1><p>Você controla o que fica salvo. Memórias desativadas não entram no contexto das respostas.</p></div>
          <form className="reminder-form" onSubmit={saveMemory}>
            <div className="reminder-form-title"><span>{editingMemoryId ? 'EDITAR MEMÓRIA' : 'ENSINAR ALGO À SILVIA'}</span><Heart size={16}/></div>
            <label>Categoria<select value={memoryCategory} onChange={e => setMemoryCategory(e.target.value)}><option value="preferência">Preferência</option><option value="pessoal">Informação pessoal</option><option value="rotina">Rotina</option><option value="trabalho">Trabalho</option><option value="objetivo">Objetivo</option><option value="outro">Outro</option></select></label>
            <label>O que você quer que eu lembre?<textarea value={memoryContent} onChange={e => setMemoryContent(e.target.value)} placeholder="Ex.: Prefiro receber respostas objetivas e em português." rows={3} maxLength={1000} required/></label>
            <div className="reminder-form-actions">{editingMemoryId && <button type="button" className="reminder-cancel" onClick={resetMemoryForm}>Cancelar</button>}<button className="reminder-save" type="submit" disabled={memorySaving || !memoryContent.trim()}>{memorySaving ? 'Salvando...' : editingMemoryId ? 'Salvar alterações' : 'Salvar memória'}</button></div>
          </form>
          {memoryError && <div className="chat-error">{memoryError}</div>}
          <div className="reminders-list-heading"><strong>Memórias salvas</strong><span>{memories.filter(item => item.is_active).length} ativas</span></div>
          {memoriesLoading ? <div className="chat-notice">Carregando memórias...</div> : memories.length === 0 ? <div className="reminders-empty"><Heart size={27}/><strong>Ainda não tenho memórias suas</strong><span>Adicione uma informação acima para começar.</span></div> : <div className="reminder-list">{memories.map(item => <article className={'reminder-card memory-card ' + (!item.is_active ? 'done' : '')} key={item.id}>
            <div className="reminder-info"><span className="memory-category">{item.category} · {item.is_active ? 'Ativa' : 'Pausada'}</span><strong>{item.content}</strong></div>
            <div className="reminder-actions"><button onClick={() => toggleMemory(item)} title={item.is_active ? 'Pausar memória' : 'Ativar memória'}>{item.is_active ? <Bell size={14}/> : <Check size={14}/>}</button><button onClick={() => editMemory(item)} title="Editar"><Pencil size={14}/></button><button onClick={() => removeMemory(item)} title="Apagar"><Trash2 size={14}/></button></div>
          </article>)}</div>}
        </div> : activeView === 'reminders' ? <div className="reminders-page">
          <div className="reminders-heading"><div className="eyebrow"><Bell size={13}/> ORGANIZAÇÃO PESSOAL</div><h1>Meus lembretes<span>.</span></h1><p>Guarde compromissos e tarefas importantes em um só lugar.</p><button className="push-enable" onClick={enablePushNotifications} disabled={pushBusy}>{pushBusy ? "Ativando..." : "Ativar notificações neste dispositivo"}</button>{pushStatus && <div className="push-status">{pushStatus}</div>}</div>
          <form className="reminder-form" onSubmit={saveReminder}>
            <div className="reminder-form-title"><span>{editingReminderId ? 'EDITAR LEMBRETE' : 'NOVO LEMBRETE'}</span><Bell size={16}/></div>
            <label>O que você precisa lembrar?<input value={reminderTitle} onChange={e => setReminderTitle(e.target.value)} placeholder="Ex.: Buscar encomenda" maxLength={500} required/></label>
            <label>Detalhes (opcional)<textarea value={reminderDetails} onChange={e => setReminderDetails(e.target.value)} placeholder="Adicione alguma informação..." rows={2}/></label>
            <label>Data e horário (opcional)<input type="datetime-local" value={reminderDueAt} onChange={e => setReminderDueAt(e.target.value)}/></label>
            <div className="reminder-form-actions">{editingReminderId && <button type="button" className="reminder-cancel" onClick={resetReminderForm}>Cancelar</button>}<button className="reminder-save" type="submit" disabled={reminderSaving || !reminderTitle.trim()}>{reminderSaving ? 'Salvando...' : editingReminderId ? 'Salvar alterações' : 'Criar lembrete'}</button></div>
          </form>
          {reminderError && <div className="chat-error">{reminderError}</div>}
          <div className="reminders-list-heading"><strong>Seus lembretes</strong><span>{reminders.filter(item => !item.is_done).length} pendentes</span></div>
          {remindersLoading ? <div className="chat-notice">Carregando lembretes...</div> : reminders.length === 0 ? <div className="reminders-empty"><CalendarCheck size={27}/><strong>Nenhum lembrete por enquanto</strong><span>Crie seu primeiro lembrete acima.</span></div> : <div className="reminder-list">{reminders.map(item => <article className={'reminder-card ' + (item.is_done ? 'done' : '')} key={item.id}>
            <button className="reminder-check" onClick={() => toggleReminder(item)} title={item.is_done ? 'Marcar como pendente' : 'Concluir lembrete'}><Check size={16}/></button>
            <div className="reminder-info"><strong>{item.title}</strong>{item.details && <p>{item.details}</p>}{item.due_at && <span><Clock size={12}/>{new Date(item.due_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>}</div>
            <div className="reminder-actions"><button onClick={() => editReminder(item)} title="Editar"><Pencil size={14}/></button><button onClick={() => removeReminder(item)} title="Excluir"><Trash2 size={14}/></button></div>
          </article>)}</div>}
        </div> : <>
        {messages.length <= 1 ? <div className="welcome silvia-welcome"><div className="silvia-stage"><div className="silvia-aura"/><div className="silvia-orbit silvia-orbit-one"/><div className="silvia-orbit silvia-orbit-two"/><img className={`silvia-character ${speaking ? 'is-speaking' : ''} ${listening ? 'is-listening' : ''} ${chatSaving ? 'is-thinking' : ''}`} src={`${import.meta.env.BASE_URL}silvia-avatar.webp?v=4`} alt="Silvia, sua assistente virtual"/><span className="silvia-spark spark-one">✦</span><span className="silvia-spark spark-two">✧</span><span className="silvia-spark spark-three">·</span></div><div className="eyebrow"><Sparkles size={13}/> SUA COMPANHEIRA INTELIGENTE</div><h1>Olá, eu sou a <span>Silvia.</span></h1><p>Estou aqui. O que você precisa hoje?</p><div className="silvia-live"><i/>{listening ? 'Estou ouvindo você' : speaking ? 'Silvia está falando' : 'Pronta para conversar'}</div></div> : <div className="conversation-heading"><div className={`conversation-avatar-wrap ${speaking ? "is-speaking" : ""} ${listening ? "is-listening" : ""} ${chatSaving ? "is-thinking" : ""}`}><img src={`${import.meta.env.BASE_URL}silvia-avatar.webp?v=4`} alt="Silvia"/></div><div><strong>Silvia IA</strong><span>Sua companheira inteligente</span></div><span className="conversation-online"><i/> Online</span></div>}
        <div className="chat-area">
          {chatLoading && <div className="chat-notice">Carregando suas conversas salvas...</div>}
          {chatError && <div className="chat-error">{chatError}</div>}
          {chatSaving && <div className="chat-notice">Salvando sua conversa...</div>}
          <div className="messages">{messages.map((m, i) => <div className={`message-row ${m.role}`} key={i}>{m.role === 'assistant' && <div className="mini-avatar"><AudioLines size={15}/></div>}<div className="message-content"><div className="bubble">{m.text}{m.role === 'assistant' && <button className="speak-button" title="Ouvir resposta" onClick={() => speak(m.text)}><Volume2 size={14}/></button>}</div>{m.role === 'assistant' && m.engine && <span className="engine-label">Motor: {m.engine}</span>}{m.role === 'assistant' && m.memorySuggestion && <div className="memory-suggestion"><div><Heart size={14}/><span>A Silvia percebeu algo que talvez seja útil lembrar:</span></div><p>{m.memorySuggestion}</p>{m.memorySaved ? <span className="memory-saved"><Check size={13}/> Salvo na sua memória</span> : <button onClick={() => saveSuggestedMemory(i)}>Sim, guardar na memória</button>}</div>}{m.role === 'assistant' && m.calendarSuggestion && <div className="calendar-suggestion"><div><CalendarDays size={14}/><span>Compromisso identificado</span></div><strong>{m.calendarSuggestion.title}</strong><p>{new Date(m.calendarSuggestion.starts_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' })}</p>{m.calendarSuggestion.location && <p>{m.calendarSuggestion.location}</p>}{m.calendarSuggestion.details && <p>{m.calendarSuggestion.details}</p>}{m.calendarSaved ? <span className="memory-saved"><Check size={13}/> Adicionado à sua agenda</span> : <button onClick={() => saveSuggestedCalendarEvent(i)}>Confirmar e adicionar à agenda</button>}</div>}</div></div>)}<div ref={bottom}/></div>
          <div className="composer"><textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder={voiceConversation ? "Conversa por voz ativada..." : "Escreva para a Silvia..."} rows={1}/><div className="composer-actions"><span className="hint"><Command size={12}/> Enter para enviar</span><div className="action-buttons"><button className={`mic-button voice-mode ${voiceConversation ? 'active' : ''}`} onClick={toggleVoiceConversation} title={voiceConversation ? 'Desativar conversa contínua' : 'Ativar conversa contínua'}><AudioLines size={17}/></button><button className={`mic-button ${listening ? 'recording' : ''}`} onClick={toggleMic} title={listening ? 'Parar gravação' : 'Falar'}>{listening ? <MicOff size={17}/> : <Mic size={17}/>}</button><button className="send-button" onClick={() => send()} disabled={!draft.trim()}><Send size={16}/></button></div></div></div>
          <div className="disclaimer">A Silvia está em fase inicial. Voz e conversa funcionam neste dispositivo; integrações serão ativadas após configuração.</div>
        </div>
        {messages.length <= 1 && <div className="suggestions"><span>EXPERIMENTE</span>{['Me ajude a organizar meu dia','Crie um lembrete','Quero conversar um pouco'].map(s => <button key={s} onClick={() => send(s)}>{s}<ChevronRight size={13}/></button>)}</div>}
        </>}
      </section>
      <footer><span>Feita para estar ao seu lado.</span><span><Sun size={13}/> Um passo de cada vez</span></footer>
    </main>
  </div>
}

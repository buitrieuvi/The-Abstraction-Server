import { createContext, useContext, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Masonry, ResponsiveMasonry } from 'react-responsive-masonry'
import { motion } from 'motion/react'
import { FiArrowLeft, FiArrowUpRight, FiBookmark, FiCheck, FiCompass, FiGrid, FiHeart, FiHome, FiImage, FiLogOut, FiMessageCircle, FiPlus, FiSearch, FiSend, FiTrash2, FiUser, FiX } from 'react-icons/fi'
import { FaFacebookF } from 'react-icons/fa'
import { FcGoogle } from 'react-icons/fc'
import { Button } from '@/components/ui/button'
import type { Board, Pin, PinComment } from './socialData'
import { defaultBoards, defaultPins } from './socialData'
import './App.css'

const PIN_KEY = ['social', 'pins']
const BOARD_KEY = ['social', 'boards']
const SELF_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'
const API = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '')
const FEED_KEY = ['social', 'timeline']
const FRIENDS_KEY = ['social', 'friends']

type AuthSession = { userId: string; name: string; userName: string; token: string }

async function authRequest<T>(path: string, body: Record<string, unknown>): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error(`Không kết nối được máy chủ tại ${API}. Hãy kiểm tra API đang chạy.`)
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    const errors = result?.errors ? Object.values(result.errors).flat().join(' ') : ''
    throw new Error(result?.message || result?.title || result?.detail || errors || `Yêu cầu thất bại (${response.status}).`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

type FeedPost = { id: string; authorId: string; content: string; createdDate: string; likeCount: number; commentCount: number }
type FeedComment = { id: string; postId: string; authorId: string; content: string; createdDate: string }
type FeedFriend = { userId: string; userName: string; fullName: string; status: string; createdDate: string }

async function socialRequest<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
    })
  } catch {
    throw new Error(`Không kết nối được máy chủ tại ${API}. Hãy kiểm tra API đang chạy.`)
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || result?.title || result?.detail || result?.error || `Yêu cầu thất bại (${response.status}).`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function readSession(): AuthSession | null {
  try {
    const value = JSON.parse(localStorage.getItem('abstraction-user') || 'null')
    if (!value?.token || !value?.userId) return null
    return { userId: value.userId, name: value.name || value.fullName || 'Thành viên', userName: value.userName || value.name || 'member', token: value.token }
  } catch { return null }
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    if (!value) {
      localStorage.setItem(key, JSON.stringify(fallback))
      return fallback
    }
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

type SocialContextValue = {
  pins: Pin[]
  boards: Board[]
  changePins: (change: (current: Pin[]) => Pin[]) => void
  changeBoards: (change: (current: Board[]) => Board[]) => void
}

const SocialContext = createContext<SocialContextValue | null>(null)
type AuthContextValue = AuthSession & { signOut: () => void }
const AuthContext = createContext<AuthContextValue | null>(null)
function useSocial() {
  const context = useContext(SocialContext)
  if (!context) throw new Error('Social pages need SocialContext')
  return context
}
function useAuth() {
  const session = useContext(AuthContext)
  if (!session) throw new Error('Private pages need an authenticated session')
  return session
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState<AuthSession | null>(readSession)
  const client = useQueryClient()
  const pinsQuery = useQuery({ queryKey: PIN_KEY, queryFn: () => readLocal('abstraction-social-pins', defaultPins), staleTime: Infinity, enabled: Boolean(session) })
  const boardsQuery = useQuery({ queryKey: BOARD_KEY, queryFn: () => readLocal('abstraction-social-boards', defaultBoards), staleTime: Infinity, enabled: Boolean(session) })

  const finishLogin = (next: AuthSession) => {
    localStorage.setItem('abstraction-user', JSON.stringify(next))
    setSession(next)
    navigate('/', { replace: true })
  }
  const signOut = () => {
    localStorage.removeItem('abstraction-user')
    setSession(null)
    navigate('/login', { replace: true })
  }

  const changePins = (change: (current: Pin[]) => Pin[]) => {
    const next = change(client.getQueryData<Pin[]>(PIN_KEY) ?? defaultPins)
    client.setQueryData(PIN_KEY, next)
    try { localStorage.setItem('abstraction-social-pins', JSON.stringify(next)) } catch { /* Keep this session usable if browser storage is full. */ }
  }
  const changeBoards = (change: (current: Board[]) => Board[]) => {
    const next = change(client.getQueryData<Board[]>(BOARD_KEY) ?? defaultBoards)
    client.setQueryData(BOARD_KEY, next)
    try { localStorage.setItem('abstraction-social-boards', JSON.stringify(next)) } catch { /* Keep this session usable if browser storage is full. */ }
  }

  if (!session) {
    const path = location.pathname
    const mode = path === '/register' ? 'register' : path === '/forgot-password' ? 'forgot' : 'login'
    return <AuthPage mode={mode} onAuthenticated={finishLogin}/>
  }
  if (location.pathname === '/login' || location.pathname === '/register' || location.pathname === '/forgot-password') return <Navigate to="/" replace/>
  if (pinsQuery.isPending || boardsQuery.isPending) return <div className="social-loading"><span className="loading-ring"/><p>Đang mở bảng cảm hứng…</p></div>
  return <SocialContext.Provider value={{ pins: pinsQuery.data ?? defaultPins, boards: boardsQuery.data ?? defaultBoards, changePins, changeBoards }}><AuthContext.Provider value={{ ...session, signOut }}><SocialShell/></AuthContext.Provider></SocialContext.Provider>
}

type AuthMode = 'login' | 'register' | 'forgot'
type ApiLoginResult = { userId: string; name: string; token: string }

function AuthPage({ mode, onAuthenticated }: { mode: AuthMode; onAuthenticated: (session: AuthSession) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')
    const data = new FormData(event.currentTarget)
    try {
      if (mode === 'forgot') {
        await authRequest<void>('/auth/forgot-password', { email: String(data.get('email')).trim() })
        setSuccess('Nếu email này đã đăng ký, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn.')
        return
      }
      const userName = String(data.get('userName')).trim()
      const password = String(data.get('password'))
      if (mode === 'register') {
        const fullName = String(data.get('fullName')).trim()
        const email = String(data.get('email')).trim()
        const confirmationPassword = String(data.get('confirmationPassword'))
        if (password !== confirmationPassword) throw new Error('Mật khẩu xác nhận chưa khớp.')
        await authRequest<void>('/users', { fullName, userName, email, password, confirmationPassword, roles: ['user'] })
      }
      const result = await authRequest<ApiLoginResult>('/auth/login', { userName, password })
      onAuthenticated({ ...result, name: result.name || String(data.get('fullName') || userName), userName })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  const signInWithProvider = (provider: 'google' | 'facebook') => {
    const url = provider === 'google' ? import.meta.env.VITE_GOOGLE_AUTH_URL : import.meta.env.VITE_FACEBOOK_AUTH_URL
    if (url) window.location.assign(url)
    else setError(`Đăng nhập ${provider === 'google' ? 'Google' : 'Facebook'} chưa được cấu hình ở máy chủ.`)
  }

  const title = mode === 'login' ? 'Chào bạn trở lại' : mode === 'register' ? 'Tạo tài khoản mới' : 'Đặt lại mật khẩu'
  const subtitle = mode === 'login' ? 'Đăng nhập để tiếp tục lưu những điều bạn yêu thích.' : mode === 'register' ? 'Tạo một không gian riêng cho những ý tưởng của bạn.' : 'Nhập email đã đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại.'
  return <main className="auth-screen">
    <section className="auth-showcase">
      <Link to="/login" className="social-brand auth-brand"><span className="brand-symbol"><i/><i/><i/><i/></span><span>pinspace<span className="brand-dot">.</span></span></Link>
      <div className="auth-showcase-copy"><span className="auth-kicker"><i/> A PLACE FOR GOOD IDEAS</span><h1>Ý tưởng đẹp<br/>nên được <em>giữ lại.</em></h1><p>Khám phá những góc nhìn mới, lưu cảm hứng của bạn và tạo nên bộ sưu tập mang dấu ấn riêng.</p><div className="auth-preview"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=560&q=85" alt="Góc nhà ngập nắng"/><img src="https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=360&q=85" alt="Bàn vẽ sáng tạo"/><img src="https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=360&q=85" alt="Bó hoa mùa hè"/></div><div className="auth-social-proof"><div className="auth-avatar-stack"><img src={SELF_AVATAR} alt=""/><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&h=80&q=80" alt=""/><img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=80&h=80&q=80" alt=""/></div><span><b>Những ý tưởng mới</b><small>được chia sẻ mỗi ngày</small></span></div></div>
      <span className="auth-showcase-footer">SƯU TẦM CẢM HỨNG · CHIA SẺ ĐIỀU BẠN YÊU</span>
    </section>
    <section className="auth-panel-wrap"><div className="auth-panel">
      <div className="auth-mobile-brand"><Link to="/login" className="social-brand"><span className="brand-symbol"><i/><i/><i/><i/></span><span>pinspace<span className="brand-dot">.</span></span></Link></div>
      <div className="auth-heading"><span className="auth-step">{mode === 'login' ? 'ĐĂNG NHẬP' : mode === 'register' ? 'THAM GIA PINSPACE' : 'KHÔI PHỤC TÀI KHOẢN'}</span><h2>{title}</h2><p>{subtitle}</p></div>
      {mode !== 'forgot' && <div className="auth-provider-row"><button type="button" onClick={() => signInWithProvider('google')}><FcGoogle/> Tiếp tục với Google</button><button type="button" onClick={() => signInWithProvider('facebook')}><FaFacebookF/> Facebook</button></div>}
      {mode !== 'forgot' && <div className="auth-divider"><span/>hoặc dùng email<span/></div>}
      <form className="auth-form" onSubmit={submit}>
        {mode === 'register' && <label className="auth-field">Tên hiển thị<input name="fullName" autoComplete="name" placeholder="Nguyễn Minh Anh" minLength={2} maxLength={80} required/></label>}
        {mode !== 'login' && <label className="auth-field">Email<input name="email" type="email" autoComplete="email" placeholder="ban@email.com" required/></label>}
        {mode !== 'forgot' && <label className="auth-field">Tên đăng nhập<input name="userName" autoComplete="username" placeholder="ten-dang-nhap" minLength={3} required/></label>}
        {mode !== 'forgot' && <label className="auth-field">Mật khẩu<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Ít nhất 8 ký tự" minLength={6} required/></label>}
        {mode === 'register' && <label className="auth-field">Nhập lại mật khẩu<input name="confirmationPassword" type="password" autoComplete="new-password" placeholder="Nhập lại mật khẩu" minLength={6} required/></label>}
        {mode === 'login' && <Link to="/forgot-password" className="auth-forgot-link">Quên mật khẩu?</Link>}
        {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}{success && <p className="auth-feedback auth-success" role="status">{success}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Tạo tài khoản' : 'Gửi hướng dẫn'}<FiArrowUpRight/></button>
      </form>
      <div className="auth-switch">{mode === 'login' ? <>Chưa có tài khoản? <Link to="/register">Đăng ký miễn phí</Link></> : mode === 'register' ? <>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></> : <>Nhớ lại mật khẩu? <Link to="/login">Quay lại đăng nhập</Link></>}</div>
      <p className="auth-terms">Bằng cách tiếp tục, bạn đồng ý với <a href="#terms">Điều khoản sử dụng</a> và <a href="#privacy">Chính sách riêng tư</a>.</p>
    </div><Link to="/login" className="auth-help">Cần trợ giúp? <span>Liên hệ chúng tôi</span></Link></section>
  </main>
}

function SocialShell() {
  const session = useAuth()
  const [searchText, setSearchText] = useState('')
  const navigate = useNavigate()
  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const term = searchText.trim()
    if (term) navigate(`/search?q=${encodeURIComponent(term)}`)
  }

  return <div className="social-app">
    <aside className="social-sidebar">
      <Link to="/" className="social-brand" aria-label="Pinspace trang chủ"><span className="brand-symbol"><i/><i/><i/><i/></span><span>pinspace<span className="brand-dot">.</span></span></Link>
      <div className="sidebar-caption">KHÔNG GIAN CỦA BẠN</div>
      <nav className="social-nav" aria-label="Điều hướng chính">
        <NavLink to="/" end className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiHome/><span>Trang chủ</span></NavLink>
        <NavLink to="/feed" className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiMessageCircle/><span>Bản tin</span></NavLink>
        <NavLink to="/search?q=thi%E1%BA%BFt%20k%E1%BA%BF" className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiCompass/><span>Khám phá</span></NavLink>
        <NavLink to="/boards" className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiGrid/><span>Bộ sưu tập</span></NavLink>
        <NavLink to={`/profile/${session.userName}`} className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiUser/><span>Hồ sơ của tôi</span></NavLink>
      </nav>
      <div className="sidebar-caption board-caption">BỘ SƯU TẬP GẦN ĐÂY <button aria-label="Xem tất cả bộ sưu tập" onClick={() => navigate('/boards')}><FiArrowUpRight/></button></div>
      <div className="sidebar-boards">{defaultBoards.slice(0, 3).map((board) => <Link key={board.id} to={`/board/${board.id}`}><span className="sidebar-board-dot" style={{ background: board.color }}/>{board.name}</Link>)}</div>
      <div className="sidebar-bottom"><div className="sidebar-note"><span>✳</span><strong>Lưu lại những điều<br/>khiến bạn rung động.</strong><p>Mỗi ý tưởng hay đều bắt đầu từ một nơi.</p><Link to="/create">Tạo pin đầu tiên <FiArrowUpRight/></Link></div><div className="sidebar-user"><img src={SELF_AVATAR} alt=""/><span><b>{session.name}</b><small>@{session.userName}</small></span><button className="logout-button" onClick={session.signOut} aria-label="Đăng xuất" title="Đăng xuất"><FiLogOut/></button></div></div>
    </aside>

    <main className="social-main">
      <header className="social-topbar">
        <form className="social-search" onSubmit={submitSearch}><FiSearch/><input aria-label="Tìm kiếm ý tưởng" placeholder="Tìm kiếm ý tưởng, người sáng tạo..." value={searchText} onChange={(event) => setSearchText(event.target.value)}/><kbd>↵</kbd></form>
        <div className="topbar-actions"><Link to="/create" className="topbar-create"><FiPlus/><span>Tạo pin</span></Link><button className="topbar-logout" type="button" onClick={session.signOut} aria-label="Đăng xuất" title="Đăng xuất"><FiLogOut/></button><Link to={`/profile/${session.userName}`} className="topbar-avatar" aria-label={`Hồ sơ của ${session.name}`}><img src={SELF_AVATAR} alt=""/></Link></div>
      </header>
      <div className="social-content"><Routes>
        <Route path="/" element={<HomePage/>}/>
        <Route path="/feed" element={<FeedPage/>}/>
        <Route path="/search" element={<SearchPage/>}/>
        <Route path="/pin/:pinId" element={<PinDetailPage/>}/>
        <Route path="/profile/:handle" element={<ProfilePage/>}/>
        <Route path="/boards" element={<BoardsPage/>}/>
        <Route path="/board/:boardId" element={<BoardPage/>}/>
        <Route path="/create" element={<CreatePinPage/>}/>
        <Route path="*" element={<HomePage/>}/>
      </Routes></div>
      <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại"><NavLink to="/" end aria-label="Trang chủ"><FiHome/></NavLink><NavLink to="/feed" aria-label="Bản tin"><FiMessageCircle/></NavLink><NavLink to="/search?q=thi%E1%BA%BFt%20k%E1%BA%BF" aria-label="Khám phá"><FiCompass/></NavLink><NavLink to="/create" className="mobile-create" aria-label="Tạo pin"><FiPlus/></NavLink><NavLink to="/boards" aria-label="Bộ sưu tập"><FiGrid/></NavLink><NavLink to={`/profile/${session.userName}`} aria-label="Hồ sơ"><FiUser/></NavLink></nav>
    </main>
  </div>
}

function HomePage() {
  const { pins } = useSocial()
  const session = useAuth()
  const [activeCategory, setActiveCategory] = useState('Dành cho bạn')
  const categories = ['Dành cho bạn', 'Nội thất', 'Lifestyle', 'Thiết kế', 'Kiến trúc', 'Nghệ thuật']
  const shownPins = activeCategory === 'Dành cho bạn' ? pins : pins.filter((pin) => pin.category === activeCategory)
  return <>
    <section className="welcome-row"><div><p className="eyebrow">MỖI NGÀY MỘT CHÚT CẢM HỨNG</p><h1>Gom nhặt những <em>điều đẹp.</em></h1><p className="welcome-subtitle">Một góc nhỏ cho những ý tưởng bạn muốn giữ lại.</p></div><Link to={`/profile/${session.userName}`} className="welcome-profile"><img src={SELF_AVATAR} alt=""/><span>Không gian của {session.name}</span><FiArrowUpRight/></Link></section>
    <section className="feed-section"><div className="feed-heading"><div><span className="section-label">BẢNG TIN CỦA BẠN</span><h2>Ý tưởng dành cho bạn</h2></div><button className="feed-sort"><span className="sort-dot"/> Đang thịnh hành</button></div>
      <div className="category-pills" aria-label="Lọc theo chủ đề">{categories.map((category) => <button key={category} type="button" className={category === activeCategory ? 'selected' : ''} onClick={() => setActiveCategory(category)}>{category}</button>)}</div>
      <PinMasonry pins={shownPins}/>
    </section>
  </>
}

function FeedPage() {
  const session = useAuth()
  const client = useQueryClient()
  const [content, setContent] = useState('')
  const [likedIds, setLikedIds] = useState<string[]>(() => readLocal(`abstraction-liked-posts-${session.userId}`, []))
  const friends = useQuery({ queryKey: [...FRIENDS_KEY, session.userId], queryFn: () => socialRequest<FeedFriend[]>('/social/friends', session.token), staleTime: 60_000 })
  const feed = useInfiniteQuery({
    queryKey: [...FEED_KEY, session.userId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => socialRequest<FeedPost[]>(`/social/feed?page=${pageParam}&pageSize=20`, session.token),
    getNextPageParam: (lastPage, pages) => lastPage.length === 20 ? pages.length + 1 : undefined,
  })
  const publish = useMutation({
    mutationFn: (text: string) => socialRequest<FeedPost>('/social/posts', session.token, { method: 'POST', body: JSON.stringify({ content: text }) }),
    onSuccess: () => { setContent(''); void client.invalidateQueries({ queryKey: [...FEED_KEY, session.userId] }) },
  })
  const remove = useMutation({
    mutationFn: (postId: string) => socialRequest<void>(`/social/posts/${encodeURIComponent(postId)}`, session.token, { method: 'DELETE' }),
    onSuccess: () => void client.invalidateQueries({ queryKey: [...FEED_KEY, session.userId] }),
  })
  const toggleLike = useMutation({
    mutationFn: ({ postId, liked }: { postId: string; liked: boolean }) => socialRequest<void>(`/social/posts/${encodeURIComponent(postId)}/like`, session.token, { method: liked ? 'DELETE' : 'POST' }),
    onMutate: async ({ postId, liked }) => {
      await client.cancelQueries({ queryKey: [...FEED_KEY, session.userId] })
      const previous = client.getQueryData<typeof feed.data>([...FEED_KEY, session.userId])
      client.setQueryData<typeof feed.data>([...FEED_KEY, session.userId], (current) => current && ({ ...current, pages: current.pages.map((page) => page.map((post) => post.id === postId ? { ...post, likeCount: Math.max(0, post.likeCount + (liked ? -1 : 1)) } : post)) }))
      const next = liked ? likedIds.filter((id) => id !== postId) : [...likedIds, postId]
      setLikedIds(next)
      try { localStorage.setItem(`abstraction-liked-posts-${session.userId}`, JSON.stringify(next)) } catch { /* This preference is optional. */ }
      return { previous, previousLiked: likedIds }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData([...FEED_KEY, session.userId], context.previous)
      if (context?.previousLiked) {
        setLikedIds(context.previousLiked)
        try { localStorage.setItem(`abstraction-liked-posts-${session.userId}`, JSON.stringify(context.previousLiked)) } catch { /* This preference is optional. */ }
      }
    },
  })
  const friendsById = new Map((friends.data ?? []).map((friend) => [friend.userId, friend]))
  const posts = feed.data?.pages.flat() ?? []
  const submitPost = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = content.trim()
    if (text) publish.mutate(text)
  }

  return <section className="timeline-page">
    <div className="timeline-heading"><div><p className="section-label">KẾT NỐI CÙNG BẠN BÈ</p><h1 className="page-title">Bản tin <em>hôm nay.</em></h1><p className="route-subtitle">Chia sẻ điều đang nghĩ và cập nhật từ những người bạn kết nối.</p></div><span className="timeline-live"><i/> ĐANG HOẠT ĐỘNG</span></div>
    <form className="post-composer" onSubmit={submitPost}><img className="post-avatar" src={SELF_AVATAR} alt=""/><div className="composer-main"><label htmlFor="feed-post-content">Chia sẻ một điều với bạn bè</label><textarea id="feed-post-content" maxLength={2000} placeholder="Bạn đang nghĩ gì?" value={content} onChange={(event) => setContent(event.target.value)}/><div className="composer-footer"><span>{content.length}/2000</span><button type="submit" disabled={!content.trim() || publish.isPending}>{publish.isPending ? 'Đang đăng…' : <><FiSend/> Đăng bài</>}</button></div>{publish.isError && <p className="timeline-error" role="alert">{publish.error.message}</p>}</div></form>
    <div className="timeline-toolbar"><div><span className="section-label">DÒNG THỜI GIAN</span><h2>Bài viết mới nhất</h2></div><span>{posts.length} bài đã tải</span></div>
    {feed.isPending && <div className="timeline-state"><span className="loading-ring"/><p>Đang tải bản tin…</p></div>}
    {feed.isError && <div className="timeline-message"><b>Không tải được bản tin</b><p>{feed.error.message}</p><button onClick={() => void feed.refetch()}>Thử lại</button></div>}
    {!feed.isPending && !feed.isError && posts.length === 0 && <EmptyState title="Bản tin còn yên ắng" detail={friends.data?.length ? 'Hãy đăng bài đầu tiên để bắt đầu cuộc trò chuyện.' : 'Kết nối với bạn bè để xem bài viết của mọi người tại đây.'}/>}
    <div className="timeline-list">{posts.map((post) => {
      const author = post.authorId === session.userId ? { fullName: session.name, userName: session.userName } : friendsById.get(post.authorId)
      return <article className="timeline-post" key={post.id}>
        <div className="timeline-post-head"><div className="timeline-author-avatar">{(author?.fullName || author?.userName || 'M').trim().slice(0, 1).toLocaleUpperCase('vi')}</div><div className="timeline-author"><b>{author?.fullName || author?.userName || 'Thành viên'}</b><span>@{author?.userName || 'ban-be'} · {formatRelativeDate(post.createdDate)}</span></div>{post.authorId === session.userId && <button className="timeline-delete" type="button" aria-label="Xóa bài viết" title="Xóa bài viết" disabled={remove.isPending} onClick={() => remove.mutate(post.id)}><FiTrash2/></button>}</div>
        <p className="timeline-post-content">{post.content}</p>
        <div className="timeline-stats"><span>{post.likeCount} lượt thích</span><span>{post.commentCount} bình luận</span></div>
        <div className="timeline-actions"><button type="button" className={likedIds.includes(post.id) ? 'is-liked' : ''} aria-pressed={likedIds.includes(post.id)} disabled={toggleLike.isPending} onClick={() => toggleLike.mutate({ postId: post.id, liked: likedIds.includes(post.id) })}><FiHeart/>{likedIds.includes(post.id) ? 'Đã thích' : 'Thích'}</button><FeedComments post={post} session={session} friends={friends.data ?? []}/></div>
        {remove.isError && remove.variables === post.id && <p className="timeline-error" role="alert">{remove.error.message}</p>}
      </article>
    })}</div>
    {feed.hasNextPage && <button className="timeline-load-more" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>{feed.isFetchingNextPage ? 'Đang tải…' : 'Xem bài viết cũ hơn'}</button>}
  </section>
}

function FeedComments({ post, session, friends }: { post: FeedPost; session: AuthSession; friends: FeedFriend[] }) {
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [content, setContent] = useState('')
  const comments = useQuery({ queryKey: ['social', 'comments', post.id], queryFn: () => socialRequest<FeedComment[]>(`/social/posts/${encodeURIComponent(post.id)}/comments`, session.token), enabled: open, staleTime: 30_000 })
  const addComment = useMutation({
    mutationFn: (text: string) => socialRequest<FeedComment>(`/social/posts/${encodeURIComponent(post.id)}/comments`, session.token, { method: 'POST', body: JSON.stringify({ content: text }) }),
    onSuccess: () => { setContent(''); void client.invalidateQueries({ queryKey: ['social', 'comments', post.id] }); void client.invalidateQueries({ queryKey: [...FEED_KEY, session.userId] }) },
  })
  return <div className="timeline-comment-area"><button type="button" className="timeline-comment-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}><FiMessageCircle/>{open ? 'Ẩn bình luận' : `Bình luận (${post.commentCount})`}</button>{open && <div className="timeline-comments">
    {comments.isPending && <p className="timeline-muted">Đang tải bình luận…</p>}{comments.isError && <p className="timeline-error" role="alert">{comments.error.message}</p>}
    {comments.data?.map((comment) => { const author = comment.authorId === session.userId ? session.name : friends.find((friend) => friend.userId === comment.authorId)?.fullName || 'Thành viên'; return <div className="timeline-comment" key={comment.id}><div className="timeline-comment-avatar">{author.slice(0, 1).toLocaleUpperCase('vi')}</div><div><b>{author}</b><p>{comment.content}</p><small>{formatRelativeDate(comment.createdDate)}</small></div></div> })}
    <form className="timeline-comment-form" onSubmit={(event) => { event.preventDefault(); const text = content.trim(); if (text) addComment.mutate(text) }}><input aria-label="Viết bình luận" maxLength={1000} placeholder="Viết bình luận…" value={content} onChange={(event) => setContent(event.target.value)}/><button type="submit" disabled={!content.trim() || addComment.isPending} aria-label="Gửi bình luận"><FiSend/></button></form>{addComment.isError && <p className="timeline-error" role="alert">{addComment.error.message}</p>}
  </div>}</div>
}

function formatRelativeDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'vừa xong'
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000))
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} ngày trước`
  return new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'short' }).format(date)
}

function PinMasonry({ pins }: { pins: Pin[] }) {
  if (!pins.length) return <EmptyState title="Chưa có ý tưởng ở đây" detail="Thử chọn chủ đề khác hoặc tạo pin mới nhé."/>
  return <ResponsiveMasonry columnsCountBreakPoints={{ 360: 2, 560: 3, 820: 4, 1180: 5, 1500: 6 }}><Masonry gutter="18px">
    {pins.map((pin, index) => <motion.article key={pin.id} layout initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32, delay: Math.min(index * .025, .25) }} className="pin-card">
      <Link to={`/pin/${pin.id}`} className="pin-image-link" aria-label={`Mở pin: ${pin.title}`}><img className="pin-image" src={pin.image} alt={pin.title} loading={index > 5 ? 'lazy' : 'eager'}/><span className="pin-image-shade"/><span className="pin-category-tag">{pin.category}</span><span className="pin-open-hint">Mở pin <FiArrowUpRight/></span></Link>
      <div className="pin-card-info"><div className="pin-card-title-row"><Link to={`/pin/${pin.id}`} className="pin-card-title">{pin.title}</Link><SaveButton pin={pin}/></div><p className="pin-card-description">{pin.description}</p><div className="pin-card-author"><Link to={`/profile/${pin.creatorHandle}`}><img src={pin.avatar} alt=""/><span>{pin.creator}</span></Link><LikeButton pin={pin}/></div></div>
    </motion.article>)}
  </Masonry></ResponsiveMasonry>
}

function SaveButton({ pin, label = false }: { pin: Pin; label?: boolean }) {
  const { changePins } = useSocial()
  return <Button type="button" variant={pin.isSaved ? 'secondary' : 'outline'} size="sm" className={`save-button ${pin.isSaved ? 'saved' : ''}`} onClick={() => changePins((current) => current.map((item) => item.id === pin.id ? { ...item, isSaved: !item.isSaved } : item))} aria-pressed={pin.isSaved}>
    {pin.isSaved ? <FiCheck/> : <FiBookmark/>}{label && <span>{pin.isSaved ? 'Đã lưu' : 'Lưu'}</span>}
  </Button>
}

function LikeButton({ pin }: { pin: Pin }) {
  const { changePins } = useSocial()
  return <button type="button" className={`like-pin ${pin.isLiked ? 'liked' : ''}`} aria-label={pin.isLiked ? 'Bỏ thích pin' : 'Thích pin'} aria-pressed={Boolean(pin.isLiked)} onClick={() => changePins((current) => current.map((item) => item.id === pin.id ? { ...item, isLiked: !item.isLiked, likes: item.likes + (item.isLiked ? -1 : 1) } : item))}><FiHeart/><span>{pin.likes}</span></button>
}

function SearchPage() {
  const { pins } = useSocial()
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const results = useMemo(() => {
    const needle = query.replace(/^#/, '').toLocaleLowerCase('vi')
    if (!needle) return []
    return pins.filter((pin) => `${pin.title} ${pin.description} ${pin.category} ${pin.creator} ${pin.creatorHandle}`.toLocaleLowerCase('vi').includes(needle))
  }, [pins, query])
  return <section className="route-page"><p className="section-label">KHÁM PHÁ Ý TƯỞNG</p><h1 className="page-title">{query ? <>Kết quả cho <em>“{query}”</em></> : 'Bạn đang tìm gì?'}</h1><p className="route-subtitle">Tìm cảm hứng trong hình ảnh, chủ đề và cộng đồng sáng tạo.</p>{results.length ? <PinMasonry pins={results}/> : <EmptyState title={query ? 'Chưa tìm thấy kết quả' : 'Bắt đầu bằng một từ khóa'} detail={query ? 'Thử tìm “nội thất”, “lifestyle” hoặc tên người sáng tạo.' : 'Gõ một chủ đề vào thanh tìm kiếm phía trên.'}/>}</section>
}

function PinDetailPage() {
  const { pinId } = useParams()
  const { pins, changePins } = useSocial()
  const session = useAuth()
  const [comment, setComment] = useState('')
  const pin = pins.find((item) => item.id === pinId)
  if (!pin) return <EmptyState title="Không tìm thấy pin" detail="Pin này có thể đã được gỡ khỏi bảng tin."/>
  const addComment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = comment.trim()
    if (!text) return
    const nextComment: PinComment = { id: crypto.randomUUID(), author: session.name, text, createdAt: 'Vừa xong' }
    changePins((current) => current.map((item) => item.id === pin.id ? { ...item, comments: [...item.comments, nextComment] } : item))
    setComment('')
  }
  return <section className="detail-page"><Link className="back-link" to="/"><FiArrowLeft/> Quay về bảng tin</Link><article className="detail-card">
    <div className="detail-image-wrap"><img src={pin.image} alt={pin.title}/><div className="detail-image-actions"><SaveButton pin={pin} label/><button aria-label="Chia sẻ pin" onClick={() => navigator.clipboard?.writeText(window.location.href)}><FiSend/></button></div></div>
    <div className="detail-info"><div className="detail-topline"><span className="pin-category-tag static-tag">{pin.category}</span><LikeButton pin={pin}/></div><h1>{pin.title}</h1><p className="detail-description">{pin.description}</p><Link className="detail-creator" to={`/profile/${pin.creatorHandle}`}><img src={pin.avatar} alt=""/><span><b>{pin.creator}</b><small>@{pin.creatorHandle}</small></span><FiArrowUpRight/></Link><div className="detail-divider"/><div className="comments-heading"><h2>Ý kiến hay <span>{pin.comments.length}</span></h2><button aria-label="Tùy chọn bình luận"><FiGrid/></button></div><div className="comment-list">{pin.comments.length ? pin.comments.map((item) => <div className="comment-item" key={item.id}><img src={item.author === session.name ? SELF_AVATAR : 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=100&h=100&q=80'} alt=""/><div><p><b>{item.author}</b> {item.text}</p><small>{item.createdAt}</small></div></div>) : <p className="no-comments">Chưa có bình luận. Hãy là người đầu tiên chia sẻ cảm nhận.</p>}</div><form className="comment-form" onSubmit={addComment}><img src={SELF_AVATAR} alt=""/><input aria-label="Viết bình luận" placeholder="Thêm một bình luận..." value={comment} onChange={(event) => setComment(event.target.value)}/><button type="submit" aria-label="Gửi bình luận" disabled={!comment.trim()}><FiArrowUpRight/></button></form></div>
  </article></section>
}

function ProfilePage() {
  const session = useAuth()
  const { handle = session.userName } = useParams()
  const { pins } = useSocial()
  const isSelf = handle === session.userName
  const profilePins = pins.filter((pin) => pin.creatorHandle === handle)
  return <section className="profile-page"><div className="profile-cover"><div className="profile-cover-grid"/><span className="profile-cover-badge">VISUAL JOURNAL / 2025</span></div><div className="profile-header"><img className="profile-avatar" src={isSelf ? SELF_AVATAR : profilePins[0]?.avatar || SELF_AVATAR} alt=""/><div className="profile-intro"><span className="section-label">NGƯỜI SÁNG TẠO</span><h1>{isSelf ? session.name : profilePins[0]?.creator || handle}</h1><p>@{handle} · Hà Nội, Việt Nam</p><span>Thu thập những điều nhỏ xinh, màu sắc và không gian sống có chủ đích.</span></div><Button variant="outline" className="profile-follow" onClick={(event) => { event.currentTarget.classList.toggle('following'); event.currentTarget.textContent = event.currentTarget.classList.contains('following') ? 'Đang theo dõi' : 'Theo dõi' }}>{isSelf ? 'Chỉnh sửa hồ sơ' : 'Theo dõi'}</Button></div><div className="profile-stats"><span><b>{profilePins.length}</b> pin</span><span><b>1.2k</b> người theo dõi</span><span><b>248</b> đang theo dõi</span></div><div className="profile-tabs"><button className="active">Đã tạo</button><NavLink to="/boards">Bộ sưu tập</NavLink></div>{profilePins.length ? <PinMasonry pins={profilePins}/> : <EmptyState title="Bảng của bạn đang chờ ý tưởng" detail="Tạo pin đầu tiên để bắt đầu bộ sưu tập." action={<Link className="primary-link" to="/create"><FiPlus/> Tạo pin</Link>}/>}</section>
}

function BoardsPage() {
  const { boards, pins, changeBoards } = useSocial()
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const createBoard = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const title = name.trim()
    if (!title) return
    changeBoards((current) => [...current, { id: crypto.randomUUID(), name: title, description: 'Bộ sưu tập mới của bạn', category: 'Cá nhân', color: '#958d72' }])
    setName('')
    setCreating(false)
  }
  const savedPins = pins.filter((pin) => pin.isSaved)
  return <section className="route-page"><div className="boards-header"><div><p className="section-label">CÁ NHÂN HÓA CẢM HỨNG</p><h1 className="page-title">Bộ sưu tập <em>của bạn.</em></h1><p className="route-subtitle">Sắp xếp những ý tưởng bạn muốn tìm lại.</p></div><Button className="create-board-button" onClick={() => setCreating((value) => !value)}><FiPlus/> Tạo bộ sưu tập</Button></div>
    {creating && <form className="new-board-form" onSubmit={createBoard}><input autoFocus aria-label="Tên bộ sưu tập" placeholder="Ví dụ: Góc bếp mơ ước" value={name} onChange={(event) => setName(event.target.value)}/><Button type="submit" disabled={!name.trim()}>Tạo</Button><Button type="button" variant="ghost" onClick={() => setCreating(false)} aria-label="Hủy"><FiX/></Button></form>}
    <div className="board-grid">{boards.map((board, index) => { const boardPins = board.id === 'saved' ? savedPins : pins.filter((pin) => pin.boardId === board.id); return <Link to={`/board/${board.id}`} className="board-card" key={board.id}><div className={`board-cover board-cover-${index % 4}`} style={{ '--board-color': board.color } as React.CSSProperties}>{boardPins.slice(0, 3).map((pin, photoIndex) => <img key={pin.id} className={`board-photo board-photo-${photoIndex}`} src={pin.image} alt=""/>)}{boardPins.length === 0 && <span className="board-empty-mark"><FiImage/></span>}<span className="board-count">{boardPins.length} pin</span></div><strong>{board.name}</strong><span>{board.description}</span></Link>})}<Link to="/board/saved" className="board-card"><div className="board-cover board-cover-saved" style={{ '--board-color': '#a84738' } as React.CSSProperties}>{savedPins.slice(0, 3).map((pin, index) => <img key={pin.id} className={`board-photo board-photo-${index}`} src={pin.image} alt=""/>)}{!savedPins.length && <span className="board-empty-mark"><FiBookmark/></span>}<span className="board-count">{savedPins.length} pin</span></div><strong>Đã lưu</strong><span>Tất cả ý tưởng bạn đánh dấu</span></Link></div>
  </section>
}

function BoardPage() {
  const { boardId } = useParams()
  const { boards, pins } = useSocial()
  const board = boards.find((item) => item.id === boardId)
  const boardPins = boardId === 'saved' ? pins.filter((pin) => pin.isSaved) : pins.filter((pin) => pin.boardId === boardId)
  if (!board && boardId !== 'saved') return <EmptyState title="Không tìm thấy bộ sưu tập" detail="Bộ sưu tập này có thể đã bị xóa."/>
  return <section className="route-page"><Link to="/boards" className="back-link"><FiArrowLeft/> Tất cả bộ sưu tập</Link><p className="section-label">BỘ SƯU TẬP / {board?.category ?? 'CÁ NHÂN'}</p><h1 className="page-title">{board?.name ?? 'Đã lưu'}<em>.</em></h1><p className="route-subtitle">{board?.description ?? 'Những ý tưởng bạn muốn giữ lại.'}</p><PinMasonry pins={boardPins}/></section>
}

function CreatePinPage() {
  const session = useAuth()
  const { boards, changePins } = useSocial()
  const navigate = useNavigate()
  const [image, setImage] = useState('')
  const [imageName, setImageName] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Nội thất')
  const [boardId, setBoardId] = useState(boards[0]?.id ?? '')
  const [error, setError] = useState('')
  const mutation = useMutation({ mutationFn: async () => {
    if (!image) throw new Error('Hãy chọn một ảnh để đăng.')
    if (!title.trim()) throw new Error('Hãy đặt tiêu đề cho pin.')
    const pin: Pin = { id: crypto.randomUUID(), image, title: title.trim(), description: description.trim(), creator: session.name, creatorHandle: session.userName, avatar: SELF_AVATAR, category, boardId, likes: 0, isSaved: false, comments: [], createdAt: 'Vừa xong' }
    changePins((current) => [pin, ...current])
    return pin
  }, onSuccess: (pin) => navigate(`/pin/${pin.id}`), onError: (cause) => setError(cause instanceof Error ? cause.message : 'Không thể tạo pin.') })

  const selectImage = async (file?: File) => {
    setError('')
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Chọn tệp ảnh định dạng JPG, PNG hoặc WebP.'); return }
    try {
      const data = await compressImage(file)
      setImage(data)
      setImageName(file.name)
    } catch { setError('Không thể đọc ảnh này. Vui lòng thử một ảnh khác.') }
  }
  return <section className="create-page"><Link to="/" className="back-link"><FiArrowLeft/> Quay lại</Link><div className="create-heading"><p className="section-label">CHIA SẺ ĐIỀU BẠN YÊU THÍCH</p><h1 className="page-title">Tạo một <em>pin mới.</em></h1><p className="route-subtitle">Lưu lại một khoảnh khắc, ý tưởng hoặc góc nhìn của bạn.</p></div>
    <form className="create-pin-form" onSubmit={(event) => { event.preventDefault(); setError(''); mutation.mutate() }}>
      <label className={`upload-card ${image ? 'has-image' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void selectImage(event.dataTransfer.files[0]) }}><input type="file" accept="image/*" onChange={(event) => void selectImage(event.currentTarget.files?.[0])}/>{image ? <><img src={image} alt="Xem trước pin"/><span className="upload-edit"><FiImage/> Thay ảnh</span></> : <span className="upload-prompt"><i><FiImage/></i><b>Chọn ảnh để bắt đầu</b><small>Kéo ảnh vào đây hoặc chọn từ thiết bị</small><em>JPG, PNG hoặc WebP</em></span>}</label>
      <div className="create-fields"><label>Tiêu đề<input required maxLength={90} placeholder="Đặt tiêu đề cho pin" value={title} onChange={(event) => setTitle(event.target.value)}/></label><label>Mô tả<textarea rows={4} maxLength={500} placeholder="Điều gì khiến bạn muốn lưu khoảnh khắc này?" value={description} onChange={(event) => setDescription(event.target.value)}/></label><div className="form-row"><label>Chủ đề<select value={category} onChange={(event) => setCategory(event.target.value)}>{['Nội thất', 'Lifestyle', 'Thiết kế', 'Kiến trúc', 'Nghệ thuật', 'Du lịch'].map((item) => <option key={item}>{item}</option>)}</select></label><label>Lưu vào<select value={boardId} onChange={(event) => setBoardId(event.target.value)}>{boards.map((board) => <option key={board.id} value={board.id}>{board.name}</option>)}</select></label></div>{imageName && <p className="selected-file"><FiCheck/> {imageName}</p>}{error && <p className="form-error" role="alert">{error}</p>}<Button className="publish-pin" type="submit" disabled={mutation.isPending}><FiPlus/>{mutation.isPending ? 'Đang đăng...' : 'Đăng pin'}</Button></div>
    </form>
  </section>
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const max = 1400
      const scale = Math.min(1, max / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      if (!context) { URL.revokeObjectURL(objectUrl); reject(new Error('Canvas unavailable')); return }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(objectUrl)
      resolve(canvas.toDataURL('image/jpeg', .8))
    }
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Invalid image')) }
    image.src = objectUrl
  })
}

function EmptyState({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return <div className="social-empty"><span><FiImage/></span><h2>{title}</h2><p>{detail}</p>{action}</div>
}

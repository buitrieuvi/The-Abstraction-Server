import { createContext, useContext, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FiArrowUpRight, FiCheck, FiDatabase, FiEdit2, FiExternalLink, FiHeart, FiHome, FiImage, FiLogOut, FiMapPin, FiMessageCircle, FiPlus, FiSearch, FiSend, FiSettings, FiTrash2, FiUser, FiX } from 'react-icons/fi'
import { FaFacebookF } from 'react-icons/fa'
import { HubConnectionBuilder, type HubConnection } from '@microsoft/signalr'
import { FcGoogle } from 'react-icons/fc'
import { Button } from '@/components/ui/button'
import { CreateProduct, Marketplace, MyProducts, ProductDetails } from './Marketplace'
import './App.css'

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

type FeedPost = { id: string; authorId: string; content: string; createdDate: string; likeCount: number; commentCount: number; imageIds: string[] }
type FeedComment = { id: string; postId: string; authorId: string; content: string; createdDate: string }
type FeedFriend = { userId: string; userName: string; fullName: string; status: string; createdDate: string }

async function socialRequest<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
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

function tokenHasAdminRole(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    const roleClaims = [payload.role, payload.roles, payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']].flat().filter(Boolean)
    return roleClaims.some((role) => ['admin', 'administrator'].includes(String(role).toLowerCase()))
  } catch { return false }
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

type AuthContextValue = AuthSession & { signOut: () => void }
const AuthContext = createContext<AuthContextValue | null>(null)
function useAuth() {
  const session = useContext(AuthContext)
  if (!session) throw new Error('Private pages need an authenticated session')
  return session
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState<AuthSession | null>(readSession)
  const finishLogin = (next: AuthSession) => {
    localStorage.setItem('abstraction-user', JSON.stringify(next))
    setSession(next)
    navigate(tokenHasAdminRole(next.token) && location.pathname === '/admin/login' ? '/admin' : '/', { replace: true })
  }
  const signOut = () => {
    localStorage.removeItem('abstraction-user')
    setSession(null)
    navigate('/login', { replace: true })
  }

  if (!session) {
    const path = location.pathname
    const mode = path === '/admin/login' ? 'admin' : path === '/register' ? 'register' : path === '/forgot-password' ? 'forgot' : 'login'
    return <AuthPage mode={mode} onAuthenticated={finishLogin}/>
  }
  if (location.pathname === '/admin/login') return <Navigate to={tokenHasAdminRole(session.token) ? '/admin' : '/'} replace/>
  if (location.pathname === '/login' || location.pathname === '/register' || location.pathname === '/forgot-password') return <Navigate to="/" replace/>
  if (location.pathname.startsWith('/admin')) {
    return <AuthContext.Provider value={{ ...session, signOut }}>{tokenHasAdminRole(session.token) ? <AdminShell/> : <AdminAccessDenied/>}</AuthContext.Provider>
  }
  return <AuthContext.Provider value={{ ...session, signOut }}><SocialShell/></AuthContext.Provider>
}

function AdminShell() {
  const session = useAuth()
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Link to="/admin" className="admin-brand"><span className="brand-symbol"><i/><i/><i/><i/></span><span>pinspace<span className="brand-dot">.</span></span></Link>
      <p className="admin-sidebar-label">QUẢN TRỊ HỆ THỐNG</p>
      <nav className="admin-nav"><NavLink to="/admin" end><FiSettings/>Tổng quan</NavLink><NavLink to="/admin/database"><FiDatabase/>Database</NavLink></nav>
      <div className="admin-sidebar-bottom"><span>Đăng nhập: <b>{session.userName}</b></span><button onClick={session.signOut}><FiLogOut/> Đăng xuất</button><Link to="/">Quay lại trang người dùng</Link></div>
    </aside>
    <main className="admin-main"><header className="admin-topbar"><span>ADMIN CONSOLE</span><span className="admin-top-user"><i/>{session.userName}</span></header><div className="admin-content"><Routes><Route path="/admin" element={<AdminPage/>}/><Route path="/admin/database" element={<AdminDatabasePage/>}/><Route path="*" element={<Navigate to="/admin" replace/>}/></Routes></div></main>
  </div>
}

function AdminAccessDenied() {
  return <main className="admin-access-denied"><div><FiSettings/><h1>Quyền truy cập bị từ chối</h1><p>Khu vực này chỉ dành cho tài khoản có role admin.</p><Link to="/admin/login">Đăng nhập tài khoản admin</Link><Link to="/">Về trang người dùng</Link></div></main>
}

type AuthMode = 'login' | 'admin' | 'register' | 'forgot'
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
      if (mode === 'admin' && !tokenHasAdminRole(result.token)) {
        setError('Tài khoản này chưa được cấp quyền quản trị viên.')
        return
      }
      onAuthenticated({ ...result, name: result.name || String(data.get('fullName') || userName), userName: result.name || userName })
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

  const title = mode === 'admin' ? 'Đăng nhập quản trị' : mode === 'login' ? 'Chào bạn trở lại' : mode === 'register' ? 'Tạo tài khoản mới' : 'Đặt lại mật khẩu'
  const subtitle = mode === 'admin' ? 'Đăng nhập bằng tài khoản được cấp quyền admin để tiếp tục.' : mode === 'login' ? 'Đăng nhập để tiếp tục lưu những điều bạn yêu thích.' : mode === 'register' ? 'Tạo một không gian riêng cho những ý tưởng của bạn.' : 'Nhập email đã đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại.'
  return <main className="auth-screen">
    <section className="auth-showcase">
      <Link to="/login" className="social-brand auth-brand"><span className="brand-symbol"><i/><i/><i/><i/></span><span>pinspace<span className="brand-dot">.</span></span></Link>
      <div className="auth-showcase-copy"><span className="auth-kicker"><i/> A PLACE FOR GOOD IDEAS</span><h1>Ý tưởng đẹp<br/>nên được <em>giữ lại.</em></h1><p>Khám phá những góc nhìn mới, lưu cảm hứng của bạn và tạo nên bộ sưu tập mang dấu ấn riêng.</p><div className="auth-preview"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=560&q=85" alt="Góc nhà ngập nắng"/><img src="https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=360&q=85" alt="Bàn vẽ sáng tạo"/><img src="https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=360&q=85" alt="Bó hoa mùa hè"/></div><div className="auth-social-proof"><div className="auth-avatar-stack"><img src={SELF_AVATAR} alt=""/><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&h=80&q=80" alt=""/><img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=80&h=80&q=80" alt=""/></div><span><b>Những ý tưởng mới</b><small>được chia sẻ mỗi ngày</small></span></div></div>
      <span className="auth-showcase-footer">SƯU TẦM CẢM HỨNG · CHIA SẺ ĐIỀU BẠN YÊU</span>
    </section>
    <section className="auth-panel-wrap"><div className="auth-panel">
      <div className="auth-mobile-brand"><Link to="/login" className="social-brand"><span className="brand-symbol"><i/><i/><i/><i/></span><span>pinspace<span className="brand-dot">.</span></span></Link></div>
      <div className="auth-heading"><span className="auth-step">{mode === 'admin' ? 'KHU VỰC QUẢN TRỊ' : mode === 'login' ? 'ĐĂNG NHẬP' : mode === 'register' ? 'THAM GIA PINSPACE' : 'KHÔI PHỤC TÀI KHOẢN'}</span><h2>{title}</h2><p>{subtitle}</p></div>
      {mode === 'admin' && <div className="admin-login-mark"><FiSettings/><span>ADMIN CONSOLE</span></div>}
      {mode === 'login' && <div className="auth-provider-row"><button type="button" onClick={() => signInWithProvider('google')}><FcGoogle/> Tiếp tục với Google</button><button type="button" onClick={() => signInWithProvider('facebook')}><FaFacebookF/> Facebook</button></div>}
      {mode === 'login' && <div className="auth-divider"><span/>hoặc dùng email<span/></div>}
      <form className="auth-form" onSubmit={submit}>
        {mode === 'register' && <label className="auth-field">Tên hiển thị<input name="fullName" autoComplete="name" placeholder="Nguyễn Minh Anh" minLength={2} maxLength={80} required/></label>}
        {(mode === 'register' || mode === 'forgot') && <label className="auth-field">Email<input name="email" type="email" autoComplete="email" placeholder="ban@email.com" required/></label>}
        {mode !== 'forgot' && <label className="auth-field">{mode === 'admin' ? 'Email hoặc tên đăng nhập' : 'Tên đăng nhập'}<input name="userName" autoComplete="username" placeholder={mode === 'admin' ? 'admin@email.com hoặc admin' : 'ten-dang-nhap'} minLength={3} required/></label>}
        {mode !== 'forgot' && <label className="auth-field">Mật khẩu<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Ít nhất 8 ký tự" minLength={6} required/></label>}
        {mode === 'register' && <label className="auth-field">Nhập lại mật khẩu<input name="confirmationPassword" type="password" autoComplete="new-password" placeholder="Nhập lại mật khẩu" minLength={6} required/></label>}
        {(mode === 'login' || mode === 'admin') && <Link to="/forgot-password" className="auth-forgot-link">Quên mật khẩu?</Link>}
        {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}{success && <p className="auth-feedback auth-success" role="status">{success}</p>}
        <button className={`auth-submit ${mode === 'admin' ? 'admin-auth-submit' : ''}`} type="submit" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'admin' || mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Tạo tài khoản' : 'Gửi hướng dẫn'}<FiArrowUpRight/></button>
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
    navigate(term ? `/friends?q=${encodeURIComponent(term)}` : '/friends')
  }

  return <div className="social-app">
    <aside className="social-sidebar">
      <Link to="/" className="social-brand" aria-label="Chợ mở"><span className="brand-symbol"><i/><i/><i/><i/></span><span>chợ mở<span className="brand-dot">.</span></span></Link>
      <div className="sidebar-caption">MUA BÁN TRONG CỘNG ĐỒNG</div>
      <nav className="social-nav" aria-label="Điều hướng chính">
        <NavLink to="/" end className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiHome/><span>Chợ rao vặt</span></NavLink>
        <NavLink to="/feed" className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiMessageCircle/><span>Bản tin bạn bè</span></NavLink>
        <NavLink to="/friends" className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiUser/><span>Bạn bè & chat</span></NavLink>
        <NavLink to={`/profile/${session.userName}`} className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiUser/><span>Hồ sơ của tôi</span></NavLink>
      </nav>
      <div className="marketplace-side-note"><span className="section-label">GÓC CỘNG ĐỒNG</span><strong>Tìm món đồ tiếp theo, hoặc đăng bán món bạn không còn dùng.</strong><p>Sản phẩm được tải trực tiếp từ cửa hàng.</p><Link to="/products/new"><FiPlus/> Đăng tin bán đồ</Link></div>
      <div className="sidebar-bottom"><div className="sidebar-user"><img src={SELF_AVATAR} alt=""/><span><b>{session.name}</b><small>@{session.userName}</small></span><button className="logout-button" onClick={session.signOut} aria-label="Đăng xuất" title="Đăng xuất"><FiLogOut/></button></div></div>
    </aside>

    <main className="social-main">
      <header className="social-topbar">
        <form className="social-search" onSubmit={submitSearch}><FiSearch/><input aria-label="Tìm bạn bè" placeholder="Tìm người truyền cảm hứng..." value={searchText} onChange={(event) => setSearchText(event.target.value)}/><kbd>↵</kbd></form>
        <div className="topbar-actions"><Link to="/products/new" className="topbar-create"><FiPlus/><span>Đăng bán</span></Link><button className="topbar-logout" type="button" onClick={session.signOut} aria-label="Đăng xuất" title="Đăng xuất"><FiLogOut/></button><Link to={`/profile/${session.userName}`} className="topbar-avatar" aria-label={`Hồ sơ của ${session.name}`}><img src={SELF_AVATAR} alt=""/></Link></div>
      </header>
      <div className="social-content"><Routes>
        <Route path="/" element={<Marketplace session={session} apiBaseUrl={API}/>}/>
        <Route path="/products/new" element={<CreateProduct session={session} apiBaseUrl={API}/>}/>
        <Route path="/products/:productId" element={<ProductDetails session={session} apiBaseUrl={API}/>}/>
        <Route path="/feed" element={<FeedPage/>}/>
        <Route path="/friends" element={<FriendsChatPage/>}/>
        <Route path="/admin" element={<AdminPage/>}/>
        <Route path="/admin/database" element={<AdminDatabasePage/>}/>
        <Route path="/profile/:handle" element={<ProfilePage/>}/>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes></div>
      <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại"><NavLink to="/" end aria-label="Chợ rao vặt"><FiHome/></NavLink><NavLink to="/feed" aria-label="Bản tin bạn bè"><FiMessageCircle/></NavLink><NavLink to="/products/new" className="mobile-create" aria-label="Đăng bán"><FiPlus/></NavLink><NavLink to={`/profile/${session.userName}`} aria-label="Hồ sơ"><FiUser/></NavLink></nav>
    </main>
  </div>
}

function FeedPage() {
  const session = useAuth()
  const client = useQueryClient()
  const [content, setContent] = useState('')
  const [images, setImages] = useState<File[]>([])
  const [imageError, setImageError] = useState('')
  const [likedIds, setLikedIds] = useState<string[]>(() => readLocal(`abstraction-liked-posts-${session.userId}`, []))
  const friends = useQuery({ queryKey: [...FRIENDS_KEY, session.userId], queryFn: () => socialRequest<FeedFriend[]>('/social/friends', session.token), staleTime: 60_000 })
  const feed = useInfiniteQuery({
    queryKey: [...FEED_KEY, session.userId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => socialRequest<FeedPost[]>(`/social/feed?page=${pageParam}&pageSize=20`, session.token),
    getNextPageParam: (lastPage, pages) => lastPage.length === 20 ? pages.length + 1 : undefined,
  })
  const publish = useMutation({
    mutationFn: ({ text, files }: { text: string; files: File[] }) => {
      const body = new FormData()
      body.append('content', text)
      files.forEach((file) => body.append('images', file))
      return socialRequest<FeedPost>('/social/posts', session.token, { method: 'POST', body })
    },
    onSuccess: () => { setContent(''); setImages([]); setImageError(''); void client.invalidateQueries({ queryKey: [...FEED_KEY, session.userId] }) },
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
    if (text || images.length) publish.mutate({ text, files: images })
  }

  return <section className="timeline-page mx-auto w-full">
    <div className="timeline-heading"><div><p className="section-label">KẾT NỐI CÙNG BẠN BÈ</p><h1 className="page-title">Bản tin <em>hôm nay.</em></h1><p className="route-subtitle">Chia sẻ điều đang nghĩ và cập nhật từ những người bạn kết nối.</p></div><span className="timeline-live"><i/> ĐANG HOẠT ĐỘNG</span></div>
    <aside className="feed-discovery-rail">
      <section className="feed-note-card"><span className="feed-note-mark">✳</span><span className="section-label">GÓC CỦA BẠN</span><h2>Những ý tưởng đẹp bắt đầu từ một lần chia sẻ.</h2><Link to={`/profile/${session.userName}`}>Ghé hồ sơ của bạn <FiArrowUpRight/></Link></section>
      <section className="feed-friends-card"><div className="feed-rail-heading"><span>BẠN BÈ</span><Link to="/friends">Tất cả</Link></div>{friends.data?.slice(0, 4).map((friend) => <Link className="feed-friend-row" to={`/profile/${friend.userName}`} key={friend.userId}><span className="feed-friend-avatar">{(friend.fullName || friend.userName).slice(0, 1).toLocaleUpperCase('vi')}</span><span><b>{friend.fullName || friend.userName}</b><small>@{friend.userName}</small></span><FiArrowUpRight/></Link>)}{!friends.data?.length && <p className="feed-friends-empty">Kết nối với bạn bè để cùng chia sẻ cảm hứng.</p>}</section>
      <Link className="feed-create-link" to="/products/new"><FiPlus/> Chia sẻ điều bạn đang làm</Link>
      <p className="feed-rail-footer">Một không gian nhỏ cho những ý tưởng lớn.</p>
    </aside>
    <form className="post-composer" onSubmit={submitPost}><img className="post-avatar" src={SELF_AVATAR} alt=""/><div className="composer-main"><label htmlFor="feed-post-content">Chia sẻ một điều với bạn bè</label><textarea id="feed-post-content" maxLength={2000} placeholder="Bạn đang nghĩ gì?" value={content} onChange={(event) => setContent(event.target.value)}/>{images.length > 0 && <div className="composer-image-previews">{images.map((image, index) => <div key={`${image.name}-${index}`}><ImageFilePreview file={image}/><button type="button" aria-label="Bỏ ảnh" onClick={() => setImages((current) => current.filter((_, fileIndex) => fileIndex !== index))}><FiX/></button></div>)}</div>}<div className="composer-footer"><span>{content.length}/2000 · {images.length}/5 ảnh</span><div className="composer-buttons"><label className="composer-image-button"><FiImage/> Thêm ảnh<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(event) => { const selected = Array.from(event.target.files ?? []); const next = [...images, ...selected]; if (next.length > 5) setImageError('Mỗi bài viết tối đa 5 ảnh.'); else if (next.some((file) => file.size > 5 * 1024 * 1024)) setImageError('Mỗi ảnh tối đa 5 MB.'); else { setImages(next); setImageError('') } event.currentTarget.value = '' }}/></label><button type="submit" disabled={(!content.trim() && !images.length) || publish.isPending}>{publish.isPending ? 'Đang đăng…' : <><FiSend/> Đăng bài</>}</button></div></div>{(imageError || publish.isError) && <p className="timeline-error" role="alert">{imageError || publish.error?.message}</p>}</div></form>
    <div className="timeline-toolbar"><div><span className="section-label">DÒNG THỜI GIAN</span><h2>Bài viết mới nhất</h2></div><span>{posts.length} bài đã tải</span></div>
    {feed.isPending && <div className="timeline-state"><span className="loading-ring"/><p>Đang tải bản tin…</p></div>}
    {feed.isError && <div className="timeline-message"><b>Không tải được bản tin</b><p>{feed.error.message}</p><button onClick={() => void feed.refetch()}>Thử lại</button></div>}
    {!feed.isPending && !feed.isError && posts.length === 0 && <EmptyState title="Bản tin còn yên ắng" detail={friends.data?.length ? 'Hãy đăng bài đầu tiên để bắt đầu cuộc trò chuyện.' : 'Kết nối với bạn bè để xem bài viết của mọi người tại đây.'}/>}
    <div className="timeline-list">{posts.map((post) => {
      const author = post.authorId === session.userId ? { fullName: session.name, userName: session.userName } : friendsById.get(post.authorId)
      return <article className="timeline-post" key={post.id}>
        <div className="timeline-post-head"><div className="timeline-author-avatar">{(author?.fullName || author?.userName || 'M').trim().slice(0, 1).toLocaleUpperCase('vi')}</div><div className="timeline-author"><b>{author?.fullName || author?.userName || 'Thành viên'}</b><span>@{author?.userName || 'ban-be'} · {formatRelativeDate(post.createdDate)}</span></div>{post.authorId === session.userId && <PostManagement post={post} session={session}/>}</div>
        <p className="timeline-post-content">{post.content}</p>
        {post.imageIds?.length > 0 && <div className={`timeline-post-images count-${Math.min(post.imageIds.length, 5)}`}>{post.imageIds.map((imageId) => <PostImage key={imageId} postId={post.id} imageId={imageId} token={session.token}/>)}</div>}
        <div className="timeline-stats"><span>{post.likeCount} lượt thích</span><span>{post.commentCount} bình luận</span></div>
        <div className="timeline-actions"><button type="button" className={likedIds.includes(post.id) ? 'is-liked' : ''} aria-pressed={likedIds.includes(post.id)} disabled={toggleLike.isPending} onClick={() => toggleLike.mutate({ postId: post.id, liked: likedIds.includes(post.id) })}><FiHeart/>{likedIds.includes(post.id) ? 'Đã thích' : 'Thích'}</button><FeedComments post={post} session={session} friends={friends.data ?? []}/></div>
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

function ImageFilePreview({ file }: { file: File }) {
  const [source, setSource] = useState('')
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file)
    setSource(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  return source ? <img src={source} alt={file.name}/> : null
}

function PostImage({ postId, imageId, token }: { postId: string; imageId: string; token: string }) {
  const [source, setSource] = useState('')
  useEffect(() => {
    const abort = new AbortController()
    let objectUrl = ''
    void fetch(`${API}/social/posts/${encodeURIComponent(postId)}/images/${encodeURIComponent(imageId)}`, { headers: { Authorization: `Bearer ${token}` }, signal: abort.signal })
      .then((response) => { if (!response.ok) throw new Error('Unable to load image'); return response.blob() })
      .then((blob) => { objectUrl = URL.createObjectURL(blob); setSource(objectUrl) })
      .catch(() => undefined)
    return () => { abort.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [imageId, postId, token])
  return source ? <img src={source} alt="Ảnh trong bài viết" loading="lazy"/> : <span className="post-image-loading" aria-label="Đang tải ảnh"/>
}

function PostManagement({ post, session }: { post: FeedPost; session: AuthSession }) {
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(post.content)
  const refresh = () => {
    void client.invalidateQueries({ queryKey: [...FEED_KEY, session.userId] })
    void client.invalidateQueries({ queryKey: ['social', 'user-posts'] })
  }
  const update = useMutation({
    mutationFn: () => socialRequest<FeedPost>(`/social/posts/${encodeURIComponent(post.id)}`, session.token, { method: 'PUT', body: JSON.stringify({ content }) }),
    onSuccess: () => { setEditing(false); refresh() },
  })
  const remove = useMutation({
    mutationFn: () => socialRequest<void>(`/social/posts/${encodeURIComponent(post.id)}`, session.token, { method: 'DELETE' }),
    onSuccess: refresh,
  })
  if (editing) return <form className="post-edit-inline" onSubmit={(event) => { event.preventDefault(); update.mutate() }}><textarea aria-label="Sửa nội dung bài viết" maxLength={2000} value={content} onChange={(event) => setContent(event.target.value)}/><div><button type="submit" disabled={update.isPending}><FiCheck/> Lưu</button><button type="button" onClick={() => { setContent(post.content); setEditing(false) }}><FiX/> Hủy</button></div>{update.isError && <p className="timeline-error" role="alert">{update.error.message}</p>}</form>
  return <div className="post-management"><button className="timeline-delete" type="button" title="Sửa bài viết" aria-label="Sửa bài viết" onClick={() => { setContent(post.content); setEditing(true) }}><FiEdit2/></button><button className="timeline-delete" type="button" title="Xóa bài viết" aria-label="Xóa bài viết" disabled={remove.isPending} onClick={() => window.confirm('Xóa bài viết này?') && remove.mutate()}><FiTrash2/></button>{remove.isError && <p className="timeline-error" role="alert">{remove.error.message}</p>}</div>
}

function OwnSocialPosts({ session, userId, editable }: { session: AuthSession; userId: string; editable: boolean }) {
  const posts = useQuery({ queryKey: ['social', 'user-posts', userId], queryFn: () => socialRequest<FeedPost[]>(`/social/users/${encodeURIComponent(userId)}/posts`, session.token) })
  return <section className="profile-posts"><div className="profile-posts-heading"><span className="section-label">BÀI VIẾT</span><span>{posts.data?.length ?? 0}</span></div>{posts.isPending && <p className="friends-empty">Đang tải bài viết…</p>}{posts.isError && <p className="timeline-error" role="alert">{posts.error.message}</p>}{posts.data?.length === 0 && <p className="friends-empty">Chưa có bài viết nào.</p>}<div className="timeline-list">{posts.data?.map((post) => <article className="timeline-post" key={post.id}><div className="timeline-post-head"><div className="timeline-author-avatar">{session.name.slice(0, 1).toLocaleUpperCase('vi')}</div><div className="timeline-author"><b>{session.name}</b><span>@{session.userName} · {formatRelativeDate(post.createdDate)}</span></div>{editable && <PostManagement post={post} session={session}/>}</div>{post.content && <p className="timeline-post-content">{post.content}</p>}{post.imageIds?.length > 0 && <div className={`timeline-post-images count-${Math.min(post.imageIds.length, 5)}`}>{post.imageIds.map((imageId) => <PostImage key={imageId} postId={post.id} imageId={imageId} token={session.token}/>)}</div>}<div className="timeline-stats"><span>{post.likeCount} lượt thích</span><span>{post.commentCount} bình luận</span></div></article>)}</div></section>
}

type ChatMessage = { id: string; senderId: string; recipientId: string; content: string; createdDate: string }

function FriendsChatPage() {
  const session = useAuth()
  const client = useQueryClient()
  const location = useLocation()
  const searchTerm = new URLSearchParams(location.search).get('q')?.trim() ?? ''
  const [selected, setSelected] = useState('')
  const [text, setText] = useState('')
  const [friendId, setFriendId] = useState('')
  const friends = useQuery({ queryKey: [...FRIENDS_KEY, session.userId], queryFn: () => socialRequest<FeedFriend[]>('/social/friends', session.token) })
  const requests = useQuery({ queryKey: ['social', 'friend-requests', session.userId], queryFn: () => socialRequest<FeedFriend[]>('/social/friends/requests', session.token) })
  const searchResults = useQuery({ queryKey: ['social', 'people-search', session.userId, searchTerm], queryFn: () => socialRequest<FeedFriend[]>(`/social/friends/search?q=${encodeURIComponent(searchTerm)}`, session.token), enabled: searchTerm.length >= 2 })
  const messagesKey = ['social', 'messages', session.userId, selected]
  const messages = useQuery({ queryKey: messagesKey, queryFn: () => socialRequest<ChatMessage[]>(`/social/chats/${encodeURIComponent(selected)}/messages`, session.token), enabled: Boolean(selected) })
  const sendRequest = useMutation({ mutationFn: (id: string) => socialRequest<void>(`/social/friends/${encodeURIComponent(id)}/requests`, session.token, { method: 'POST' }), onSuccess: () => { setFriendId(''); void client.invalidateQueries({ queryKey: ['social', 'friend-requests'] }) } })
  const accept = useMutation({ mutationFn: (id: string) => socialRequest<void>(`/social/friends/requests/${encodeURIComponent(id)}/accept`, session.token, { method: 'POST' }), onSuccess: () => { void client.invalidateQueries({ queryKey: [...FRIENDS_KEY] }); void client.invalidateQueries({ queryKey: ['social', 'friend-requests'] }) } })
  const requestById = useMutation({ mutationFn: (id: string) => socialRequest<void>(`/social/friends/${encodeURIComponent(id)}/requests`, session.token, { method: 'POST' }), onSuccess: () => { void client.invalidateQueries({ queryKey: ['social', 'people-search'] }); void client.invalidateQueries({ queryKey: ['social', 'friend-requests'] }) } })

  useEffect(() => {
    if (!selected) return
    let connection: HubConnection | undefined
    let active = true
    const hubUrl = `${API.replace(/\/api\/v1$/, '')}/hubs/chat`
    connection = new HubConnectionBuilder().withUrl(hubUrl, { accessTokenFactory: () => session.token }).withAutomaticReconnect().build()
    connection.on('MessageReceived', (message: ChatMessage) => {
      if (active && [message.senderId, message.recipientId].includes(selected)) {
        client.setQueryData<ChatMessage[]>(messagesKey, (current = []) => current.some((item) => item.id === message.id) ? current : [...current, message])
      }
    })
    void connection.start().catch(() => undefined)
    return () => { active = false; void connection?.stop() }
  }, [client, selected, session.token])

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const content = text.trim()
    if (!content || !selected) return
    const connection = new HubConnectionBuilder().withUrl(`${API.replace(/\/api\/v1$/, '')}/hubs/chat`, { accessTokenFactory: () => session.token }).withAutomaticReconnect().build()
    try {
      await connection.start()
      await connection.invoke('SendMessage', selected, content)
      setText('')
    } catch {
      const sent = await socialRequest<ChatMessage>(`/social/chats/${encodeURIComponent(selected)}/messages`, session.token, { method: 'POST', body: JSON.stringify({ content }) })
      client.setQueryData<ChatMessage[]>(messagesKey, (current = []) => [...current, sent])
      setText('')
    } finally { await connection.stop() }
  }

  return <section className="friends-page">
    <div className="friends-heading"><div><span className="section-label">KẾT NỐI CỘNG ĐỒNG</span><h1 className="page-title">Bạn bè <em>& trò chuyện.</em></h1><p className="route-subtitle">Tìm những người cùng cảm hứng và giữ cuộc trò chuyện ở gần bạn.</p></div><div className="friends-online"><i/> {friends.data?.length ?? 0} BẠN BÈ</div></div>
    <div className="friends-layout">
      <aside className="friends-panel">
        {searchTerm.length >= 2 && <section className="friends-section"><div className="friends-section-heading"><h2>Kết quả tìm kiếm</h2><span>{searchResults.data?.length ?? 0}</span></div>{searchResults.isPending && <p className="friends-empty">Đang tìm…</p>}{searchResults.isError && <p className="timeline-error" role="alert">{searchResults.error.message}</p>}{searchResults.data?.length === 0 && <p className="friends-empty">Không tìm thấy người dùng phù hợp.</p>}{searchResults.data?.map((user) => <div className="person-row" key={user.userId}><div className="person-avatar">{(user.fullName || user.userName).slice(0, 1).toUpperCase()}</div><span className="person-name"><b>{user.fullName || user.userName}</b><small>@{user.userName}</small></span>{user.status === 'None' ? <button className="friend-action" onClick={() => requestById.mutate(user.userId)} disabled={requestById.isPending}>Kết bạn</button> : user.status === 'Received' ? <button className="friend-action" onClick={() => accept.mutate(user.userId)}>Chấp nhận</button> : <span className="friend-status">{user.status === 'Sent' ? 'Đã gửi' : 'Bạn bè'}</span>}</div>)}</section>}
        <form className="friend-invite" onSubmit={(event) => { event.preventDefault(); if (friendId.trim()) sendRequest.mutate(friendId.trim()) }}>
          <div><span className="section-label">LỜI MỜI NHANH</span><p>Gửi lời mời bằng ID người dùng</p></div>
          <div className="friend-invite-form"><input id="friend-id" value={friendId} onChange={(event) => setFriendId(event.target.value)} placeholder="User ID"/><button disabled={sendRequest.isPending || !friendId.trim()}>Gửi</button></div>
          {sendRequest.isError && <p className="timeline-error" role="alert">{sendRequest.error.message}</p>}
        </form>
        <section className="friends-section"><div className="friends-section-heading"><h2>Lời mời đang chờ</h2><span>{requests.data?.length ?? 0}</span></div>{requests.data?.length === 0 && <p className="friends-empty">Bạn chưa có lời mời mới.</p>}{requests.data?.map((request) => <div className="person-row" key={request.userId}><div className="person-avatar">{(request.fullName || request.userName).slice(0, 1).toUpperCase()}</div><span className="person-name"><b>{request.fullName || request.userName}</b><small>@{request.userName}</small></span><button className="friend-action" onClick={() => accept.mutate(request.userId)}>Chấp nhận</button></div>)}</section>
        <section className="friends-section friends-list"><div className="friends-section-heading"><h2>Bạn bè</h2><span>{friends.data?.length ?? 0}</span></div>{friends.data?.map((friend) => <button className={`person-row friend-select ${selected === friend.userId ? 'selected' : ''}`} key={friend.userId} onClick={() => setSelected(friend.userId)} aria-pressed={selected === friend.userId}><div className="person-avatar">{(friend.fullName || friend.userName).slice(0, 1).toUpperCase()}</div><span className="person-name"><b>{friend.fullName || friend.userName}</b><small>@{friend.userName}</small></span><FiMessageCircle/></button>)}{friends.isError && <p className="timeline-error" role="alert">{friends.error.message}</p>}{friends.data?.length === 0 && <p className="friends-empty">Kết bạn để bắt đầu trò chuyện.</p>}</section>
      </aside>
      <section className="chat-panel" aria-label="Cuộc trò chuyện">
        {selected ? <><header className="chat-header"><div className="person-avatar">{(friends.data?.find((friend) => friend.userId === selected)?.fullName || '?').slice(0, 1).toUpperCase()}</div><div><b>{friends.data?.find((friend) => friend.userId === selected)?.fullName || 'Bạn bè'}</b><small>@{friends.data?.find((friend) => friend.userId === selected)?.userName}</small></div><span className="chat-secure">TRÒ CHUYỆN RIÊNG TƯ</span></header>
          <div className="chat-messages">{messages.isPending && <p className="friends-empty">Đang tải tin nhắn…</p>}{messages.data?.length === 0 && <div className="chat-welcome"><FiMessageCircle/><b>Bắt đầu cuộc trò chuyện</b><span>Gửi lời chào đầu tiên tới người bạn này.</span></div>}{messages.data?.map((message) => <div key={message.id} className={`chat-bubble ${message.senderId === session.userId ? 'mine' : ''}`}><p>{message.content}</p><time>{new Date(message.createdDate).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</time></div>)}{messages.isError && <p className="timeline-error" role="alert">{messages.error.message}</p>}</div>
          <form className="chat-composer" onSubmit={send}><input aria-label="Tin nhắn" maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} placeholder="Viết tin nhắn…"/><button disabled={!text.trim()} aria-label="Gửi tin nhắn"><FiSend/></button></form></> : <div className="chat-placeholder"><div><FiMessageCircle/><h2>Một cuộc trò chuyện hay<br/><em>bắt đầu từ đây.</em></h2><p>Chọn một người bạn để xem tin nhắn và tiếp tục kết nối.</p></div></div>}
      </section>
    </div>
  </section>
}

type AdminUser = { id: string; fullName: string; userName: string; email: string; roles: string[] }

function AdminPage() {
  const session = useAuth()
  const client = useQueryClient()
  const [fullName, setFullName] = useState('')
  const [userName, setUserName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: () => socialRequest<AdminUser[]>('/users', session.token) })
  const refresh = () => client.invalidateQueries({ queryKey: ['admin', 'users'] })
  const create = useMutation({ mutationFn: () => socialRequest('/users', session.token, { method: 'POST', body: JSON.stringify({ fullName, userName, email, password, confirmationPassword: password }) }), onSuccess: () => { setFullName(''); setUserName(''); setEmail(''); setPassword(''); void refresh() } })
  const deleteUser = useMutation({ mutationFn: (id: string) => socialRequest<void>(`/users/${encodeURIComponent(id)}`, session.token, { method: 'DELETE' }), onSuccess: () => void refresh() })
  const changeAdmin = useMutation({ mutationFn: ({ user, grant }: { user: AdminUser; grant: boolean }) => {
    const roles = grant
      ? [...new Set([...user.roles, 'admin'])]
      : user.roles.filter((role) => role.toLowerCase() !== 'admin' && role.toLowerCase() !== 'administrator')
    if (!grant && roles.length === 0) roles.push('user')
    return socialRequest<void>(`/users/${encodeURIComponent(user.id)}/roles`, session.token, { method: 'PUT', body: JSON.stringify({ roles }) })
  }, onSuccess: () => void refresh() })
  const updateUser = useMutation({ mutationFn: (user: AdminUser) => {
    const nextName = window.prompt('Tên hiển thị', user.fullName)
    if (nextName === null) return Promise.resolve()
    const nextEmail = window.prompt('Email', user.email)
    if (nextEmail === null) return Promise.resolve()
    return socialRequest<void>(`/users/${encodeURIComponent(user.id)}`, session.token, { method: 'PUT', body: JSON.stringify({ fullName: nextName.trim(), email: nextEmail.trim(), roles: user.roles }) })
  }, onSuccess: () => void refresh() })

  return <section className="admin-page">
    <header className="admin-heading"><div><span className="section-label">ADMIN</span><h1 className="page-title">Quản lý người dùng</h1></div><Link className="admin-database-link" to="/admin/database"><FiSettings/> Database</Link></header>
    {users.isError ? <div className="admin-denied"><FiSettings/><h2>Không có quyền truy cập</h2><p>{users.error.message}. Đăng nhập bằng tài khoản có role admin để quản lý dữ liệu.</p><Link to="/admin/login">Đăng nhập quản trị viên</Link></div> : <>
      <section className="admin-card"><div className="admin-card-heading"><h2>Tạo tài khoản</h2></div>
        <form className="admin-create-form" onSubmit={(event) => { event.preventDefault(); create.mutate() }}><label>Họ tên<input required value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Tên hiển thị"/></label><label>Username<input required minLength={3} value={userName} onChange={(event) => setUserName(event.target.value)} placeholder="username"/></label><label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="user@email.com"/></label><label>Mật khẩu tạm<input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ít nhất 6 ký tự"/></label><button disabled={create.isPending}><FiPlus/> Tạo tài khoản</button></form>
        {create.isError && <p className="timeline-error" role="alert">{create.error.message}</p>}{updateUser.isError && <p className="timeline-error" role="alert">{updateUser.error.message}</p>}{deleteUser.isError && <p className="timeline-error" role="alert">{deleteUser.error.message}</p>}
        <div className="admin-card-heading admin-users-heading"><h2>Danh sách người dùng</h2><span>{users.data?.length ?? 0}</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>NGƯỜI DÙNG</th><th>EMAIL</th><th>VAI TRÒ</th><th></th></tr></thead><tbody>{users.data?.map((user) => <tr key={user.id}><td><b>{user.fullName}</b><small>@{user.userName}</small></td><td>{user.email}</td><td><div className="admin-role-list">{user.roles.map((role) => <span key={role}>{role}</span>)}</div></td><td><div className="admin-actions"><button title="Sửa" aria-label={`Sửa ${user.userName}`} onClick={() => updateUser.mutate(user)}><FiEdit2/></button><button title={user.roles.some((role) => ['admin', 'administrator'].includes(role.toLowerCase())) ? 'Gỡ quyền admin' : 'Cấp quyền admin'} onClick={() => changeAdmin.mutate({ user, grant: !user.roles.some((role) => ['admin', 'administrator'].includes(role.toLowerCase())) })}>{user.roles.some((role) => ['admin', 'administrator'].includes(role.toLowerCase())) ? 'Gỡ admin' : 'Cấp admin'}</button><button className="danger" title="Xóa" aria-label={`Xóa ${user.userName}`} disabled={user.id === session.userId} onClick={() => window.confirm(`Xóa tài khoản ${user.userName}?`) && deleteUser.mutate(user.id)}><FiTrash2/></button></div></td></tr>)}</tbody></table>{users.isPending && <p className="friends-empty">Đang tải danh sách…</p>}</div>
      </section>
    </>}
  </section>
}

type AdminDbTable = { name: string; count: number; editableColumns: string[] }
type AdminDbRows = { name: string; editableColumns: string[]; rows: Array<Record<string, string | number | null>> }

function AdminDatabasePage() {
  const session = useAuth()
  const client = useQueryClient()
  const [selectedTable, setSelectedTable] = useState('')
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const tables = useQuery({ queryKey: ['admin', 'database', 'tables'], queryFn: () => socialRequest<AdminDbTable[]>('/admin/database/tables', session.token) })
  const contents = useQuery({ queryKey: ['admin', 'database', selectedTable], queryFn: () => socialRequest<AdminDbRows>(`/admin/database/${encodeURIComponent(selectedTable)}`, session.token), enabled: Boolean(selectedTable) })
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['admin', 'database', selectedTable] })
    await client.invalidateQueries({ queryKey: ['admin', 'database', 'tables'] })
  }
  const save = useMutation({ mutationFn: () => socialRequest<void>(editingId ? `/admin/database/${encodeURIComponent(selectedTable)}/${encodeURIComponent(editingId)}` : `/admin/database/${encodeURIComponent(selectedTable)}`, session.token, { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(formValues) }), onSuccess: () => { setEditingId(null); setFormValues({}); void refresh() } })
  const remove = useMutation({ mutationFn: (id: string) => socialRequest<void>(`/admin/database/${encodeURIComponent(selectedTable)}/${encodeURIComponent(id)}`, session.token, { method: 'DELETE' }), onSuccess: () => void refresh() })
  const beginEdit = (row: Record<string, string | number | null>) => {
    setEditingId(String(row.Id))
    setFormValues(Object.fromEntries((contents.data?.editableColumns ?? []).map((column) => [column, String(row[column] ?? '')])))
  }
  const closeForm = () => { setEditingId(null); setFormValues({}) }

  return <section className="admin-page">
    <header className="admin-heading"><div><span className="section-label">ADMIN / DATABASE</span><h1 className="page-title">Database</h1><p className="route-subtitle">Xem và quản lý dữ liệu nghiệp vụ.</p></div><Link className="admin-database-link" to="/admin">Quản lý người dùng</Link></header>
    {tables.isError ? <div className="admin-denied"><h2>Không thể tải database</h2><p>{tables.error.message}</p></div> : <>
      <section className="admin-card db-browser"><div className="db-toolbar"><label>Bảng dữ liệu<select value={selectedTable} onChange={(event) => { setSelectedTable(event.target.value); closeForm() }}><option value="">Chọn bảng</option>{tables.data?.map((table) => <option key={table.name} value={table.name}>{table.name} · {table.count}</option>)}</select></label>{selectedTable && <button className="db-add-button" onClick={() => { setEditingId(null); setFormValues(Object.fromEntries((contents.data?.editableColumns ?? []).map((column) => [column, '']))) }}><FiPlus/> Thêm bản ghi</button>}</div>
        {selectedTable && <><p className="db-count">{contents.data?.rows.length ?? 0} bản ghi hiển thị · giới hạn 100 dòng</p>{save.isError && <p className="timeline-error" role="alert">{save.error.message}</p>}{remove.isError && <p className="timeline-error" role="alert">{remove.error.message}</p>}
          {editingId !== null || Object.keys(formValues).length > 0 ? <form className="db-edit-form" onSubmit={(event) => { event.preventDefault(); save.mutate() }}><h2>{editingId ? 'Sửa bản ghi' : 'Thêm bản ghi'}</h2><div className="db-edit-fields">{contents.data?.editableColumns.map((column) => <label key={column}>{column}<textarea rows={column === 'Content' || column === 'Description' || column === 'DynamicAttributes' ? 3 : 1} required value={formValues[column] ?? ''} onChange={(event) => setFormValues((current) => ({ ...current, [column]: event.target.value }))}/></label>)}</div><div className="db-form-actions"><button type="submit" disabled={save.isPending}>Lưu</button><button type="button" onClick={closeForm}>Hủy</button></div></form> : null}
          <div className="admin-table-wrap"><table className="admin-table db-table"><thead><tr>{['Id', ...(contents.data?.editableColumns ?? []), 'CreatedDate', ''].map((column, index) => <th key={`${column}-${index}`}>{column}</th>)}</tr></thead><tbody>{contents.data?.rows.map((row) => <tr key={String(row.Id)}><td className="db-id" title={String(row.Id)}>{String(row.Id).slice(0, 8)}…</td>{contents.data?.editableColumns.map((column) => <td key={column} title={String(row[column] ?? '')}>{String(row[column] ?? '—').slice(0, 100)}</td>)}<td>{row.CreatedDate ? new Date(String(row.CreatedDate)).toLocaleDateString() : '—'}</td><td><div className="admin-actions"><button aria-label="Sửa bản ghi" onClick={() => beginEdit(row)}><FiEdit2/></button><button className="danger" aria-label="Xóa bản ghi" onClick={() => window.confirm('Xóa bản ghi này?') && remove.mutate(String(row.Id))}><FiTrash2/></button></div></td></tr>)}</tbody></table>{contents.isPending && <p className="friends-empty">Đang tải dữ liệu…</p>}{contents.data?.rows.length === 0 && <p className="friends-empty">Bảng này chưa có bản ghi.</p>}</div>
        </>}
      </section>
    </>}
  </section>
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

type UserProfile = { bio?: string | null; headline?: string | null; location?: string | null; avatarUrl?: string | null; coverImageUrl?: string | null; websiteUrl?: string | null; pronouns?: string | null; dateOfBirth?: string | null; theme?: string | null; accentColor?: string | null; interests: string[]; skills: string[]; socialLinks: Record<string, string> }

function ProfilePage() {
  const session = useAuth()
  const { handle = session.userName } = useParams()
  const isSelf = handle.toLowerCase() === session.userName.toLowerCase()
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [activeTab, setActiveTab] = useState<'posts' | 'products' | 'about'>('about')
  const [error, setError] = useState('')
  const query = useQuery({
    queryKey: ['user-profile', handle],
    queryFn: async () => {
      const user = await socialRequest<{ id: string; fullName: string; userName: string }>(`/users?userName=${encodeURIComponent(handle)}`, session.token)
      const profile = await socialRequest<UserProfile>(`/users/${encodeURIComponent(user.id)}/profile`, session.token)
      return { user, profile }
    },
  })
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const data = query.data
      if (!data) throw new Error('Không tìm thấy tài khoản.')
      const user = data.user
      const val = (key: string) => String(form.get(key) || '').trim()
      const profile: UserProfile = {
        bio: val('bio'), headline: val('headline'), location: val('location'), avatarUrl: val('avatarUrl'),
        coverImageUrl: val('coverImageUrl'), websiteUrl: val('websiteUrl'), pronouns: val('pronouns'),
        dateOfBirth: val('dateOfBirth') || null, theme: data.profile.theme || 'dark',
        accentColor: data.profile.accentColor || '#c9785c',
        interests: val('interests').split(',').map(x => x.trim()).filter(Boolean),
        skills: val('skills').split(',').map(x => x.trim()).filter(Boolean),
        socialLinks: Object.fromEntries(['Instagram', 'Behance', 'LinkedIn'].map(n => [n, val('social-' + n)]).filter(([, url]) => url)),
      }
      return socialRequest<UserProfile>(`/users/${encodeURIComponent(user.id)}/profile`, session.token, { method: 'PUT', body: JSON.stringify(profile) })
    },
    onSuccess: profile => { if (query.data) client.setQueryData(['user-profile', handle], { user: query.data.user, profile }); setEditing(false); setError('') },
    onError: e => setError(e instanceof Error ? e.message : 'Không thể lưu hồ sơ.'),
  })
  if (query.isPending) return <div className="profile-state"><span className="loading-ring"/><p>Đang tải hồ sơ...</p></div>
  if (query.isError || !query.data) return <div className="profile-state profile-state-error"><FiUser/><h2>Không tìm thấy hồ sơ</h2><p>{query.error instanceof Error ? query.error.message : 'Tài khoản này không tồn tại.'}</p><Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button></div>
  const { user, profile } = query.data!
  const socials = Object.entries(profile.socialLinks || {}).filter(([, url]) => url)
  return <section className="profile-page">
    <div className="profile-cover" style={profile.coverImageUrl ? { backgroundImage: `linear-gradient(90deg,#15151288,#15151220),url("${profile.coverImageUrl}")` } : undefined}>{!profile.coverImageUrl && <div className="profile-cover-grid"/>}<span className="profile-cover-badge">CREATIVE PROFILE</span></div>
    <div className="profile-header"><img className="profile-avatar" src={profile.avatarUrl || SELF_AVATAR} alt="" onError={e => { e.currentTarget.src = SELF_AVATAR }}/>
      <div className="profile-intro"><span className="section-label">HỒ SƠ SÁNG TẠO</span><h1>{user.fullName || user.userName}</h1><p>@{user.userName}{profile.pronouns ? ' · ' + profile.pronouns : ''}{profile.location && <> · <FiMapPin/> {profile.location}</>}</p><span>{profile.headline || profile.bio || 'Chia sẻ điều bạn đang sáng tạo.'}</span></div>
      {isSelf && <Button variant="outline" className="profile-follow" onClick={() => { setError(''); setActiveTab('about'); setEditing(x => !x) }}><FiEdit2/>{editing ? 'Đóng' : 'Chỉnh sửa hồ sơ'}</Button>}
    </div>
    <div className="profile-stats"><span><b>{profile.interests?.length || 0}</b> sở thích</span><span><b>{profile.skills?.length || 0}</b> kỹ năng</span></div>
    <div className="profile-tabs" role="tablist" aria-label="Nội dung hồ sơ">
      <button type="button" role="tab" aria-selected={activeTab === 'about'} className={activeTab === 'about' ? 'active' : ''} onClick={() => setActiveTab('about')}>Giới thiệu</button>
      <button type="button" role="tab" aria-selected={activeTab === 'posts'} className={activeTab === 'posts' ? 'active' : ''} onClick={() => { setEditing(false); setActiveTab('posts') }}>Bài viết</button>
      {isSelf && <button type="button" role="tab" aria-selected={activeTab === 'products'} className={activeTab === 'products' ? 'active' : ''} onClick={() => { setEditing(false); setActiveTab('products') }}>Sản phẩm</button>}
    </div>
    {activeTab === 'posts' && <OwnSocialPosts session={session} userId={user.id} editable={isSelf}/>}
    {activeTab === 'products' && isSelf && <MyProducts session={session} apiBaseUrl={API}/>}
    {editing && isSelf && activeTab === 'about' && <form className="profile-edit-card" onSubmit={e => { e.preventDefault(); setError(''); save.mutate(new FormData(e.currentTarget)) }}>
      <div className="profile-edit-heading"><div><span className="section-label">CÁ NHÂN HÓA</span><h2>Chỉnh sửa hồ sơ</h2></div><button type="button" className="profile-close" onClick={() => setEditing(false)} aria-label="Đóng"><FiX/></button></div>
      <div className="profile-edit-grid">
        <label>Tiêu đề<input name="headline" maxLength={100} defaultValue={profile.headline || ''}/></label><label>Thành phố<input name="location" maxLength={100} defaultValue={profile.location || ''}/></label>
        <label className="profile-edit-wide">Giới thiệu<textarea name="bio" maxLength={500} rows={3} defaultValue={profile.bio || ''}/></label>
        <label>Ảnh đại diện (URL)<input name="avatarUrl" type="url" defaultValue={profile.avatarUrl || ''}/></label><label>Ảnh bìa (URL)<input name="coverImageUrl" type="url" defaultValue={profile.coverImageUrl || ''}/></label>
        <label>Website<input name="websiteUrl" type="url" defaultValue={profile.websiteUrl || ''}/></label><label>Danh xưng<input name="pronouns" defaultValue={profile.pronouns || ''}/></label>
        <label>Ngày sinh<input name="dateOfBirth" type="date" defaultValue={profile.dateOfBirth?.slice(0,10) || ''}/></label>
        <label>Sở thích (phân tích bằng dấu phẩy)<input name="interests" defaultValue={(profile.interests || []).join(', ')}/></label>
        <label>Kỹ năng (phân tích bằng dấu phẩy)<input name="skills" defaultValue={(profile.skills || []).join(', ')}/></label>
        {['Instagram','Behance','LinkedIn'].map(n => <label key={n}>{n}<input name={'social-' + n} type="url" defaultValue={profile.socialLinks?.[n] || ''}/></label>)}
      </div>
      {error && <p className="profile-save-error" role="alert">{error}</p>}<div className="profile-edit-actions"><span>Ảnh cần dùng liên kết công khai.</span><Button type="submit" disabled={save.isPending}><FiCheck/>{save.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}</Button></div>
    </form>}
    {activeTab === 'about' && (profile.bio || profile.websiteUrl || profile.interests?.length || profile.skills?.length || socials.length > 0) && <div className="profile-details-grid">
      {profile.bio && <article className="profile-detail-card profile-bio-card"><span className="section-label">GIỚI THIỆU</span><p>{profile.bio}</p></article>}
      {profile.websiteUrl && <a className="profile-detail-card profile-website" href={profile.websiteUrl} target="_blank" rel="noreferrer"><span>WEBSITE</span><b>{profile.websiteUrl}</b><FiExternalLink/></a>}
      {!!profile.interests?.length && <article className="profile-detail-card"><span className="section-label">ĐIỀU QUAN TÂM</span><div className="profile-chips">{profile.interests.map(x => <span key={x}>{x}</span>)}</div></article>}
      {!!profile.skills?.length && <article className="profile-detail-card"><span className="section-label">KỸ NĂNG</span><div className="profile-chips profile-skill-chips">{profile.skills.map(x => <span key={x}>{x}</span>)}</div></article>}
      {socials.length > 0 && <article className="profile-detail-card"><span className="section-label">KẾT NỐI</span><div className="profile-social-links">{socials.map(([n,url]) => <a key={n} href={url} target="_blank" rel="noreferrer">{n}<FiExternalLink/></a>)}</div></article>}
    </div>}
  </section>
}

function EmptyState({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return <div className="social-empty"><span><FiImage/></span><h2>{title}</h2><p>{detail}</p>{action}</div>
}

import { createContext, useContext, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FiArrowUpRight, FiCheck, FiEdit2, FiExternalLink, FiHeart, FiHome, FiImage, FiLogOut, FiMapPin, FiMessageCircle, FiPlus, FiSearch, FiSend, FiTrash2, FiUser, FiX } from 'react-icons/fi'
import { FaFacebookF } from 'react-icons/fa'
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
    navigate('/', { replace: true })
  }
  const signOut = () => {
    localStorage.removeItem('abstraction-user')
    setSession(null)
    navigate('/login', { replace: true })
  }

  if (!session) {
    const path = location.pathname
    const mode = path === '/register' ? 'register' : path === '/forgot-password' ? 'forgot' : 'login'
    return <AuthPage mode={mode} onAuthenticated={finishLogin}/>
  }
  if (location.pathname === '/login' || location.pathname === '/register' || location.pathname === '/forgot-password') return <Navigate to="/" replace/>
  return <AuthContext.Provider value={{ ...session, signOut }}><SocialShell/></AuthContext.Provider>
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
    navigate(term ? `/?q=${encodeURIComponent(term)}` : '/')
  }

  return <div className="social-app">
    <aside className="social-sidebar">
      <Link to="/" className="social-brand" aria-label="Chợ mở"><span className="brand-symbol"><i/><i/><i/><i/></span><span>chợ mở<span className="brand-dot">.</span></span></Link>
      <div className="sidebar-caption">MUA BÁN TRONG CỘNG ĐỒNG</div>
      <nav className="social-nav" aria-label="Điều hướng chính">
        <NavLink to="/" end className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiHome/><span>Chợ rao vặt</span></NavLink>
        <NavLink to="/feed" className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiMessageCircle/><span>Bản tin bạn bè</span></NavLink>
        <NavLink to={`/profile/${session.userName}`} className={({ isActive }) => `social-nav-link ${isActive ? 'active' : ''}`}><FiUser/><span>Hồ sơ của tôi</span></NavLink>
      </nav>
      <div className="marketplace-side-note"><span className="section-label">GÓC CỘNG ĐỒNG</span><strong>Tìm món đồ tiếp theo, hoặc đăng bán món bạn không còn dùng.</strong><p>Sản phẩm được tải trực tiếp từ cửa hàng.</p><Link to="/products/new"><FiPlus/> Đăng tin bán đồ</Link></div>
      <div className="sidebar-bottom"><div className="sidebar-user"><img src={SELF_AVATAR} alt=""/><span><b>{session.name}</b><small>@{session.userName}</small></span><button className="logout-button" onClick={session.signOut} aria-label="Đăng xuất" title="Đăng xuất"><FiLogOut/></button></div></div>
    </aside>

    <main className="social-main">
      <header className="social-topbar">
        <form className="social-search" onSubmit={submitSearch}><FiSearch/><input aria-label="Tìm sản phẩm" placeholder="Tìm món đồ, thương hiệu, danh mục..." value={searchText} onChange={(event) => setSearchText(event.target.value)}/><kbd>↵</kbd></form>
        <div className="topbar-actions"><Link to="/products/new" className="topbar-create"><FiPlus/><span>Đăng bán</span></Link><button className="topbar-logout" type="button" onClick={session.signOut} aria-label="Đăng xuất" title="Đăng xuất"><FiLogOut/></button><Link to={`/profile/${session.userName}`} className="topbar-avatar" aria-label={`Hồ sơ của ${session.name}`}><img src={SELF_AVATAR} alt=""/></Link></div>
      </header>
      <div className="social-content"><Routes>
        <Route path="/" element={<Marketplace session={session} apiBaseUrl={API}/>}/>
        <Route path="/products/new" element={<CreateProduct session={session} apiBaseUrl={API}/>}/>
        <Route path="/products/:productId" element={<ProductDetails session={session} apiBaseUrl={API}/>}/>
        <Route path="/feed" element={<FeedPage/>}/>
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

type UserProfile = { bio?: string | null; headline?: string | null; location?: string | null; avatarUrl?: string | null; coverImageUrl?: string | null; websiteUrl?: string | null; pronouns?: string | null; dateOfBirth?: string | null; theme?: string | null; accentColor?: string | null; interests: string[]; skills: string[]; socialLinks: Record<string, string> }

function ProfilePage() {
  const session = useAuth()
  const { handle = session.userName } = useParams()
  const isSelf = handle.toLowerCase() === session.userName.toLowerCase()
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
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
      {isSelf && <Button variant="outline" className="profile-follow" onClick={() => { setError(''); setEditing(x => !x) }}><FiEdit2/>{editing ? 'Đóng' : 'Chỉnh sửa hồ sơ'}</Button>}
    </div>
    <div className="profile-stats"><span><b>{profile.interests?.length || 0}</b> sở thích</span><span><b>{profile.skills?.length || 0}</b> kỹ năng</span></div>
    {isSelf && <MyProducts session={session} apiBaseUrl={API}/>}
    {editing && isSelf && <form className="profile-edit-card" onSubmit={e => { e.preventDefault(); setError(''); save.mutate(new FormData(e.currentTarget)) }}>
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
    {(profile.bio || profile.websiteUrl || profile.interests?.length || profile.skills?.length || socials.length > 0) && <div className="profile-details-grid">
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

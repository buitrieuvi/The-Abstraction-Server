import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'
import { Button } from '@/components/ui/button'

// In development, Vite proxies /api to the ASP.NET API. Set VITE_API_URL when
// deploying the frontend separately, e.g. https://api.example.com/api/v1.
const API = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '')
type User = { userId: string; name: string; token: string }
type ProductVariant = { id: string; sku: string; price: number; stock: number; attributes?: Record<string, unknown> }
type Product = { id: string; name: string; description: string; categoryId: string; categoryName: string; variants: ProductVariant[]; sellerId?: string }
type Category = { id: string; name: string }
const primaryVariant = (product: Product) => product.variants?.[0] || { id: '', sku: '', price: 0, stock: 0, attributes: {} }
type Profile = { fullName?: string; userName?: string; email?: string; bio?: string; headline?: string; location?: string; avatarUrl?: string; coverImageUrl?: string; websiteUrl?: string; pronouns?: string; interests?: string[]; skills?: string[]; socialLinks?: Record<string, string> }
type Notice = { kind: 'success' | 'error'; text: string } | null
const PRODUCTS_PER_PAGE = 8

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response: Response
  try {
    response = await fetch(`${API}${path}`, { ...options, headers })
  } catch {
    throw new Error(`Không kết nối được API (${API}). Hãy kiểm tra server đang chạy và cấu hình VITE_API_URL.`)
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const message = body?.message || body?.title || body?.detail || (body?.errors ? Object.values(body.errors).flat().join(' ') : '') || `Yêu cầu thất bại (${response.status})`
    throw new Error(message)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value)
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase() || 'A'

function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>, bag: <><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></>, grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>, user: <><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></>, plus: <><path d="M12 5v14M5 12h14"/></>, logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>, arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>, close: <><path d="m18 6-12 12M6 6l12 12"/></>, sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z"/></>, compass: <><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z"/></>, shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>, edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/></>, heart: <path d="M20.8 8.6c0 5.4-8.8 10.4-8.8 10.4S3.2 14 3.2 8.6A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.8 2.3Z"/>, box: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9"/></>, check: <path d="m5 12 4 4L19 6"/>, pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/></>, chevron: <path d="m9 18 6-6-6-6"/>, filter: <><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="12" r="2"/></>, globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>, briefcase: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>, quote: <><path d="M3 11h6V5H5a2 2 0 0 0-2 2v4Zm12 0h6V5h-4a2 2 0 0 0-2 2v4ZM3 11v2a6 6 0 0 0 6 6M15 11v2a6 6 0 0 0 6 6"/></>, bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></>, menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>, eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>, upload: <><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M20 16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3"/></>, image: <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>, trash: <><path d="M3 6h18M8 6V4h8v2m-9 0 1 15h8l1-15M10 11v6m4-6v6"/></>, clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></> }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.sparkle}</svg>
}

function App() {
  const [user, setUser] = useState<User | null>(() => { try { return JSON.parse(localStorage.getItem('abstraction-user') || 'null') } catch { return null } })
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [profile, setProfile] = useState<Profile>({})
  const [notice, setNotice] = useState<Notice>(null)
  const [modal, setModal] = useState<'auth' | 'sell' | 'edit-product' | 'profile' | 'detail' | 'categories' | null>(null)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [activeNav, setActiveNav] = useState('Khám phá')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Tất cả')
  const [selected, setSelected] = useState<Product | null>(null)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)

  const announce = useCallback((text: string, kind: 'success' | 'error' = 'success') => { setNotice({ text, kind }); window.setTimeout(() => setNotice(null), 4200) }, [])
  useEffect(() => {
    let active = true
    request<Product[]>('/products')
      .then((data) => { if (active) setProducts(Array.isArray(data) ? data : []) })
      .catch((error: unknown) => { if (active) announce(error instanceof Error ? error.message : 'Không thể tải sản phẩm', 'error') })
      .finally(() => { if (active) setLoading(false) })
    request<Category[]>('/categories')
      .then((data) => { if (active) setCategories(Array.isArray(data) ? data : []) })
      .catch((error: unknown) => { if (active) announce(error instanceof Error ? error.message : 'Không thể tải danh mục', 'error') })
    return () => { active = false }
  }, [announce])
  useEffect(() => {
    if (!user) return
    let active = true
    request<Profile>(`/users/${user.userId}/profile`, {}, user.token)
      .then((data) => { if (active) setProfile(data) })
      .catch(() => { if (active) setProfile({}) })
    return () => { active = false }
  }, [user])

  const filtered = useMemo(() => products.filter((product) => (category === 'Tất cả' || product.categoryName === category) && `${product.name} ${product.description} ${product.categoryName}`.toLowerCase().includes(query.toLowerCase())), [products, category, query])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE))
  const displayPage = Math.min(currentPage, pageCount)
  const pageProducts = useMemo(() => filtered.slice((displayPage - 1) * PRODUCTS_PER_PAGE, displayPage * PRODUCTS_PER_PAGE), [filtered, displayPage])
  const categoriesStat = categories.length
  const chooseCategory = (value: string) => { setCategory(value); setCurrentPage(1) }
  const searchProducts = (value: string) => { setQuery(value); setCurrentPage(1) }

  function signOut() { localStorage.removeItem('abstraction-user'); setUser(null); setProfile({}); setActiveNav('Khám phá'); announce('Bạn đã đăng xuất thành công.') }
  function acceptAuth(next: User) { localStorage.setItem('abstraction-user', JSON.stringify(next)); setUser(next); setModal(null); setActiveNav('Khám phá'); announce('Chào mừng bạn đến với Abstraction!') }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={() => setActiveNav('Khám phá')} aria-label="Abstraction trang chủ"><span className="brand-mark"><span/><span/><span/><span/></span><span className="brand-word">abstraction<span className="brand-period">.</span><small>CREATIVE MARKETPLACE</small></span></a>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Điều hướng chính">
        {[['Khám phá', 'compass'], ['Danh mục', 'grid']].map(([label, icon]) => <button className={`nav-item ${activeNav === label ? 'active' : ''}`} key={label} onClick={() => { setActiveNav(label); if (label === 'Danh mục') document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' }) }}><Icon name={icon}/><span>{label}</span>{label === 'Khám phá' && <span className="nav-pill">{products.length}</span>}</button>)}
        <button className={`nav-item ${activeNav === 'Yêu thích' ? 'active' : ''}`} onClick={() => { setActiveNav('Yêu thích'); announce('Danh sách yêu thích sẽ sớm có mặt.') }}><Icon name="heart"/><span>Yêu thích</span><span className="nav-soon">SOON</span></button>
      </nav>
      <div className="sidebar-label collections-label">BỘ SƯU TẬP</div>
      <div className="collection-list"><button onClick={() => chooseCategory('Templates')}><i className="collection-dot mint"/>Templates<span>08</span></button><button onClick={() => chooseCategory('Graphics')}><i className="collection-dot coral"/>Graphics<span>12</span></button><button onClick={() => chooseCategory('Fonts')}><i className="collection-dot lilac"/>Fonts<span>06</span></button></div>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-spark"><Icon name="sparkle" size={17}/></div><strong>Ý tưởng xứng đáng được nhìn thấy.</strong><p>Chia sẻ tác phẩm tiếp theo của bạn với cộng đồng.</p><button onClick={() => user ? setModal('sell') : (setAuthMode('login'), setModal('auth'))}>Bắt đầu bán <Icon name="arrow" size={15}/></button><div className="help-orb orb-one"/><div className="help-orb orb-two"/></div><button className="sidebar-link" onClick={() => announce('Cài đặt sẽ sớm có mặt.')}><Icon name="grid" size={17}/> Cài đặt</button><button className="sidebar-link" onClick={() => announce('Trung tâm trợ giúp đang được hoàn thiện.')}><Icon name="sparkle" size={17}/> Trợ giúp</button></div>
      <div className="sidebar-footer"><span>© 2025 Abstraction Inc.</span><button onClick={() => announce('Điều khoản dịch vụ đang được cập nhật.')}>Điều khoản</button></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>Workspace</span><Icon name="chevron" size={14}/><strong>{activeNav}</strong></div><div className="topbar-right"><label className="global-search"><Icon name="search" size={17}/><input placeholder="Tìm kiếm tài nguyên..." value={query} onChange={(event) => searchProducts(event.target.value)}/><kbd>⌘ K</kbd></label><button className="icon-button notification-button" aria-label="Thông báo" onClick={() => announce('Bạn đã xem hết thông báo mới.')}><Icon name="bell" size={19}/><i/></button><span className="topbar-divider"/>{user ? <div className="user-menu"><button className="user-menu-button" onClick={() => setActiveNav('Hồ sơ')}><Avatar name={profile.fullName || user.name} url={profile.avatarUrl} size="small"/><span><b>{profile.fullName || user.name}</b><small>Thành viên</small></span><Icon name="chevron" size={15}/></button><button className="icon-button logout-icon" title="Đăng xuất" onClick={signOut}><Icon name="logout" size={17}/></button></div> : <div className="guest-actions"><button className="text-action" onClick={() => { setAuthMode('login'); setModal('auth') }}>Đăng nhập</button><button className="button button-dark button-small" onClick={() => { setAuthMode('register'); setModal('auth') }}>Tạo tài khoản <Icon name="arrow" size={14}/></button></div>}</div></header>

      <div className={`page-content ${user && activeNav === 'Hồ sơ' ? 'profile-mode' : ''}`}>
        {user && activeNav === 'Hồ sơ' && <ProfilePage user={user} profile={profile} products={[]} onEdit={() => setModal('profile')} onSell={() => setModal('sell')} onProductClick={(product) => { setEditingProduct(product); setModal('edit-product') }}/ >}
        <section className="hero-banner"><div className="hero-content"><div className="eyebrow"><span className="live-dot"/> KHÔNG GIAN SÁNG TẠO CỦA BẠN</div><h1>Tạo nên điều<br/><em>khác biệt.</em></h1><p>Một góc nhỏ dành cho những ý tưởng lớn.<br className="desktop-only"/> Khám phá, chia sẻ và truyền cảm hứng.</p><div className="hero-actions"><button className="button button-light" onClick={() => document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' })}>Khám phá ngay <Icon name="arrow" size={16}/></button><button className="hero-link" onClick={() => user ? setModal('sell') : (setAuthMode('register'), setModal('auth'))}>Bắt đầu bán <Icon name="arrow" size={15}/></button></div><div className="hero-proof"><div className="proof-avatars"><span>H</span><span>M</span><span>A</span><span>N</span></div><span>Được tạo bởi <b>những người sáng tạo</b></span><i/></div></div><div className="hero-art" aria-hidden="true"><div className="art-ring ring-one"/><div className="art-ring ring-two"/><div className="art-card art-card-back"><span className="art-sun"/><span className="art-line line-a"/><span className="art-line line-b"/><span className="art-label">FORM / 024</span></div><div className="art-card art-card-front"><span className="art-kicker">A STUDY IN</span><strong>quiet<br/>forms</strong><span className="art-shape"/><span className="art-index">NO. 08 — 25</span></div><div className="art-sticker">MADE<br/>WITH<br/><b>INTENT.</b></div><div className="art-floating"><Icon name="sparkle" size={17}/></div></div><div className="hero-bottom-note"><span>CHAPTER 01</span><span>MAKE YOURSELF AT HOME</span></div><div className="hero-noise"/></section>

        <section className="stats-row" aria-label="Thống kê marketplace"><div className="stat-item"><div className="stat-icon mint-icon"><Icon name="box" size={18}/></div><div><strong>{products.length}</strong><small>Sản phẩm sáng tạo</small></div></div><div className="stat-item"><div className="stat-icon peach-icon"><Icon name="grid" size={18}/></div><div><strong>{categoriesStat}</strong><small>Danh mục</small></div></div><div className="stat-item"><div className="stat-icon lilac-icon"><Icon name="user" size={18}/></div><div><strong>—</strong><small>Nhà sáng tạo</small></div></div><div className="stat-note"><span className="tiny-stars">✳</span> Mỗi ý tưởng đều có một nơi thuộc về.</div></section>

        <section className="category-section" id="categories"><div className="section-heading"><div><span className="section-kicker">TÌM ĐIỀU BẠN ĐANG TÌM</span><h2>Khám phá danh mục</h2></div><div className="category-heading-actions">{user && <button className="subtle-link" onClick={() => setModal('categories')}><Icon name="edit" size={15}/> Quản lý danh mục</button>}<button className="subtle-link" onClick={() => chooseCategory('Tất cả')}>Tất cả danh mục <Icon name="arrow" size={15}/></button></div></div><div className="category-grid">{categories.map((item, index) => { const styles = [{type:'template',color:'mint',desc:'Thiết kế sẵn, ý tưởng mở'}, {type:'graphic',color:'peach',desc:'Từng nét vẽ kể câu chuyện'}, {type:'font',color:'lilac',desc:'Tìm đúng giọng điệu thị giác'}, {type:'illustration',color:'yellow',desc:'Một thế giới trong nét vẽ'}]; const art = styles[index % styles.length]; return <button key={item.id} className={`category-card cat-${art.color} ${category === item.name ? 'category-selected' : ''}`} onClick={() => { chooseCategory(item.name); document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' }) }}><CategoryArt type={art.type}/><span className="category-meta">{products.filter((product) => product.categoryId === item.id).length} SẢN PHẨM</span><strong>{item.name}</strong><span className="category-desc">{art.desc}</span><span className="category-arrow"><Icon name="arrow" size={17}/></span></button> })}</div></section>

        <section className="market-section" id="marketplace"><div className="section-heading market-heading"><div><span className="section-kicker">ĐƯỢC CỘNG ĐỒNG YÊU THÍCH</span><h2>Sản phẩm nổi bật <span className="heading-spark">✳</span></h2></div><button className="button button-outline" onClick={() => user ? setModal('sell') : (setAuthMode('login'), setModal('auth'))}><Icon name="plus" size={16}/> Đăng sản phẩm</button></div><div className="market-toolbar"><div className="filter-tabs">{['Tất cả', ...categories.map((entry) => entry.name)].map((item) => <button key={item} className={category === item ? 'filter-active' : ''} onClick={() => chooseCategory(item)}>{item}</button>)}</div><button className="filter-button" onClick={() => announce('Bộ lọc nâng cao sẽ sớm có mặt.')}><Icon name="filter" size={15}/> Bộ lọc</button></div><div className="product-grid">{loading ? <div className="empty-state"><div className="loading-mark"><span/><span/><span/></div><strong>Đang tìm những ý tưởng hay...</strong><p>Chờ Abstraction một chút nhé.</p></div> : filtered.length ? pageProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} onClick={() => { setSelected(product); setModal('detail') }}/>) : <div className="empty-state"><span className="empty-art"><Icon name="search" size={24}/></span><strong>{query ? 'Chưa tìm thấy sản phẩm phù hợp' : 'Gian hàng đang chờ ý tưởng đầu tiên'}</strong><p>{query ? 'Thử đổi từ khóa hoặc xem tất cả sản phẩm nhé.' : 'Hãy là người đầu tiên chia sẻ sản phẩm với cộng đồng.'}</p>{!query && <button className="button button-dark button-small" onClick={() => user ? setModal('sell') : (setAuthMode('register'), setModal('auth'))}>Đăng sản phẩm đầu tiên <Icon name="arrow" size={14}/></button>}</div>}</div>{!loading && filtered.length > 0 && <ProductPagination currentPage={displayPage} pageCount={pageCount} onPageChange={setCurrentPage}/>}<div className="market-footer"><span>ĐANG HIỂN THỊ <b>{filtered.length ? (displayPage - 1) * PRODUCTS_PER_PAGE + 1 : 0}–{Math.min(displayPage * PRODUCTS_PER_PAGE, filtered.length)}</b> TRONG <b>{filtered.length}</b> SẢN PHẨM</span><button onClick={() => { chooseCategory('Tất cả'); searchProducts('') }}>XEM TẤT CẢ SẢN PHẨM <Icon name="arrow" size={14}/></button></div></section>

        <section className="creator-banner"><div className="creator-copy"><span className="section-kicker">DÀNH CHO NGƯỜI SÁNG TẠO</span><h2>Ý tưởng của bạn<br/>xứng đáng <em>được chia sẻ.</em></h2><p>Mang sản phẩm của bạn đến gần hơn với những người đang tìm kiếm điều đặc biệt.</p><button className="button button-dark" onClick={() => user ? setModal('sell') : (setAuthMode('register'), setModal('auth'))}>Trở thành người bán <Icon name="arrow" size={15}/></button><div className="creator-stats"><span><b>0%</b> phí đăng ký</span><i/><span><b>24/7</b> luôn mở cửa</span></div></div><div className="creator-art"><div className="creator-grid"/><div className="creator-note"><span>FIELD NOTES — 04</span><strong>Good things<br/>take shape.</strong><i>ABSTRACTION STUDIO / 2025</i></div><div className="creator-sticker">YOUR<br/><b>IDEA</b><br/>HERE</div><div className="creator-orbit"/></div></section>

        <footer className="main-footer"><a className="footer-brand" href="#home"><span className="brand-mark"><span/><span/><span/><span/></span>abstraction<span>.</span></a><span>Được làm ra với sự tò mò <i>✳</i> và một chút không hoàn hảo.</span><div><button onClick={() => announce('Cộng đồng sẽ sớm có mặt.')}>Cộng đồng</button><button onClick={() => announce('Liên hệ: hello@abstraction.studio')}>Liên hệ</button><span>© 2025 Abstraction</span></div></footer>
      </div>
    </main>

    {notice && <div className={`toast toast-${notice.kind}`} role="status"><span className="toast-icon"><Icon name={notice.kind === 'success' ? 'check' : 'close'} size={17}/></span>{notice.text}<button onClick={() => setNotice(null)} aria-label="Đóng"><Icon name="close" size={15}/></button></div>}
    {modal && <Modal onClose={() => setModal(null)}><div className="modal-body">{modal === 'auth' && <AuthForm mode={authMode} setMode={setAuthMode} onSuccess={acceptAuth} onError={(message) => announce(message, 'error')}/ >}{(modal === 'sell' || modal === 'edit-product') && user && <ProductForm categories={categories} product={modal === 'edit-product' ? editingProduct || undefined : undefined} token={user.token} onCancel={() => setModal(null)} onSuccess={(product) => { setProducts((current) => modal === 'edit-product' ? current.map((item) => item.id === product.id ? product : item) : [product, ...current]); setCurrentPage(1); setModal(null); announce(modal === 'edit-product' ? 'Sản phẩm đã được cập nhật!' : 'Sản phẩm đã được đăng thành công!') }} onError={(message) => announce(message, 'error')}/ >}{modal === 'profile' && user && <ProfileForm user={user} profile={profile} onCancel={() => setModal(null)} onSuccess={(next) => { setProfile(next); setModal(null); announce('Hồ sơ của bạn đã được cập nhật.') }} onError={(message) => announce(message, 'error')}/ >}{modal === 'categories' && user && <CategoryManager categories={categories} token={user.token} onChange={(next) => { setCategories(next); if (category !== 'Tất cả' && !next.some((item) => item.name === category)) chooseCategory('Tất cả') }} onClose={() => setModal(null)} onError={(message) => announce(message, 'error')}/ >}{modal === 'detail' && selected && <ProductDetail product={selected} onClose={() => setModal(null)} onEdit={user ? () => { setEditingProduct(selected); setModal('edit-product') } : undefined} onDelete={user ? async () => { if (!window.confirm(`Xóa sản phẩm “${selected.name}”?`)) return; try { await request<void>(`/products/${selected.id}`, { method: 'DELETE' }, user.token); setProducts((items) => items.filter((item) => item.id !== selected.id)); setModal(null); announce('Đã xóa sản phẩm.') } catch (error) { announce(error instanceof Error ? error.message : 'Không thể xóa sản phẩm.', 'error') } } : undefined}/>}</div></Modal>}
    {user && activeNav !== 'Hồ sơ' && <button className="profile-edit-fab" onClick={() => setModal('profile')}><Icon name="edit" size={16}/> Chỉnh sửa hồ sơ</button>}
  </div>
}

function Avatar({ name, url, size = '' }: { name: string; url?: string; size?: string }) { return url ? <img className={`avatar ${size}`} src={url} alt={name} onError={(event) => { event.currentTarget.style.display = 'none' }}/> : <span className={`avatar avatar-fallback ${size}`}>{initials(name)}</span> }
function CategoryArt({ type }: { type: string }) { return <span className={`category-art art-${type}`}>{type === 'template' ? <><i/><b/><em/></> : type === 'graphic' ? <><i/><b/><em/><small/></> : type === 'font' ? <><b>Aa</b><i/></> : <><i/><b/><em/><small/></>}</span> }

function ProductPagination({ currentPage, pageCount, onPageChange }: { currentPage: number; pageCount: number; onPageChange: (page: number) => void }) {
  const pages: (number | 'ellipsis-start' | 'ellipsis-end')[] = pageCount <= 5
    ? Array.from({ length: pageCount }, (_, index) => index + 1)
    : currentPage <= 3
      ? [1, 2, 3, 4, 'ellipsis-end', pageCount]
      : currentPage >= pageCount - 2
        ? [1, 'ellipsis-start', pageCount - 3, pageCount - 2, pageCount - 1, pageCount]
        : [1, 'ellipsis-start', currentPage - 1, currentPage, currentPage + 1, 'ellipsis-end', pageCount]

  const navigate = (event: React.MouseEvent<HTMLAnchorElement>, page: number) => {
    event.preventDefault()
    if (page < 1 || page > pageCount) return
    onPageChange(page)
    document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return <Pagination>
    <PaginationContent>
      <PaginationItem><PaginationPrevious href={`#products-page-${currentPage - 1}`} text="Trước" aria-disabled={currentPage === 1} tabIndex={currentPage === 1 ? -1 : 0} onClick={(event) => navigate(event, currentPage - 1)}/></PaginationItem>
      {pages.map((page) => typeof page === 'number'
        ? <PaginationItem key={page}><PaginationLink href={`#products-page-${page}`} size="icon" isActive={currentPage === page} aria-label={`Trang ${page}`} onClick={(event) => navigate(event, page)}>{page}</PaginationLink></PaginationItem>
        : <PaginationItem key={page}><PaginationEllipsis/></PaginationItem>)}
      <PaginationItem><PaginationNext href={`#products-page-${currentPage + 1}`} text="Tiếp" aria-disabled={currentPage === pageCount} tabIndex={currentPage === pageCount ? -1 : 0} onClick={(event) => navigate(event, currentPage + 1)}/></PaginationItem>
    </PaginationContent>
  </Pagination>
}

function ProductCard({ product, index, onClick }: { product: Product; index: number; onClick: () => void }) {
  const [favorite, setFavorite] = useState(false)
  const styles = ['product-visual-mint', 'product-visual-lilac', 'product-visual-peach', 'product-visual-yellow']
  const variant = primaryVariant(product)
  return <article className="product-card"><button className={`product-visual ${styles[index % styles.length]}`} onClick={onClick} aria-label={`Xem ${product.name}`}><ProductArt index={index} name={product.name}/><span className="product-label">{product.categoryName || 'CREATIVE'}</span></button><div className="product-info"><div className="product-title-line"><button className="product-name" onClick={onClick}>{product.name}</button><button className={`favorite-button ${favorite ? 'is-favorite' : ''}`} aria-label="Yêu thích" onClick={() => setFavorite(!favorite)}><Icon name="heart" size={17}/></button></div><p>{product.description || 'Một tác phẩm sáng tạo dành cho bạn.'}</p><div className="product-meta"><span>{product.categoryName || 'Sáng tạo'}</span><i/><span>{variant.stock} có sẵn</span><strong>{money(variant.price)}</strong></div><div className="seller-line"><Avatar name="Abstraction Studio"/><span>{variant.sku || 'Sản phẩm sáng tạo'}</span><span className="verified"><Icon name="check" size={10}/></span><button onClick={onClick} aria-label="Xem chi tiết"><Icon name="arrow" size={15}/></button></div></div></article>
}

function ProfilePage({ user, profile, products, onEdit, onSell, onProductClick }: { user: User; profile: Profile; products: Product[]; onEdit: () => void; onSell: () => void; onProductClick: (product: Product) => void }) {
  const name = profile.fullName?.trim() || user.name
  const socials = Object.entries(profile.socialLinks || {}).filter(([, url]) => Boolean(url))
  const productCategories = new Set(products.map((product) => product.categoryName).filter(Boolean)).size

  return <section className="profile-page" aria-labelledby="profile-title">
    <div className="profile-page-heading"><div><span className="section-kicker">Hồ sơ nhà sáng tạo</span><h1 id="profile-title">Trang cá nhân</h1><p>Không gian của bạn trong cộng đồng Abstraction.</p></div></div>
    <div className="profile-hero-card">
      <div className="profile-cover" style={profile.coverImageUrl ? { backgroundImage: `linear-gradient(105deg, rgba(31,55,137,.76), rgba(49,79,206,.18)), url("${profile.coverImageUrl}")` } : undefined}><span>ABSTRACTION / CREATOR PROFILE</span></div>
      <div className="profile-identity"><Avatar name={name} url={profile.avatarUrl} size="profile-avatar"/><div className="profile-identity-copy"><div className="profile-name-row"><h2>{name}</h2>{profile.pronouns && <span className="profile-pronouns">{profile.pronouns}</span>}</div><p>{profile.headline || 'Nhà sáng tạo độc lập'}</p><div className="profile-inline-meta">{profile.location && <span><Icon name="pin" size={14}/>{profile.location}</span>}<span><Icon name="user" size={14}/>@{profile.userName || user.name}</span>{profile.websiteUrl && <a href={profile.websiteUrl} target="_blank" rel="noreferrer"><Icon name="globe" size={14}/>{profile.websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>}</div></div><div className="profile-identity-actions"><Button variant="outline" className="profile-edit-button" onClick={onEdit}><Icon name="edit" size={15}/> Chỉnh sửa hồ sơ</Button><Button className="profile-publish-button" onClick={onSell}><Icon name="plus" size={15}/> Đăng sản phẩm</Button></div></div>
    </div>
    <div className="profile-stats"><div><strong>{products.length}</strong><span>Sản phẩm</span></div><div><strong>{productCategories}</strong><span>Danh mục</span></div><div><strong>{profile.skills?.length || 0}</strong><span>Kỹ năng</span></div><div className="profile-stat-note">Mỗi tác phẩm là một phần trong câu chuyện của bạn.</div></div>
    <div className="profile-layout">
      <div className="profile-main-column">
        <section className="profile-panel about-panel"><div className="profile-panel-heading"><div><span className="section-kicker">Giới thiệu</span><h3>Về tôi</h3></div><button className="profile-icon-action" aria-label="Sửa giới thiệu" onClick={onEdit}><Icon name="edit" size={15}/></button></div><p className="profile-bio">{profile.bio?.trim() || 'Bạn chưa thêm phần giới thiệu. Hãy kể đôi điều về cảm hứng, cách làm việc hoặc những điều bạn muốn chia sẻ với cộng đồng.'}</p>{socials.length > 0 && <div className="profile-socials">{socials.map(([label, url]) => <a key={label} href={url.startsWith('http') ? url : `https://${url}`} target="_blank" rel="noreferrer"><Icon name="globe" size={14}/>{label}</a>)}</div>}</section>
        <section className="profile-panel profile-products-panel"><div className="profile-panel-heading"><div><span className="section-kicker">Tác phẩm đã chia sẻ</span><h3>Sản phẩm của tôi <span>{products.length}</span></h3><small className="profile-edit-hint">Chọn sản phẩm để chỉnh sửa</small></div><Button variant="outline" className="profile-edit-button profile-add-button" onClick={onSell}><Icon name="plus" size={15}/> Thêm sản phẩm</Button></div>{products.length > 0 ? <div className="profile-products-grid">{products.map((product, index) => <ProductCard key={product.id} product={product} index={index} onClick={() => onProductClick(product)}/>)}</div> : <div className="profile-empty"><span className="profile-empty-icon"><Icon name="box" size={20}/></span><div><strong>Gian hàng của bạn đang chờ tác phẩm đầu tiên</strong><p>Đăng một sản phẩm để giới thiệu điều bạn làm với cộng đồng.</p></div><Button className="profile-publish-button" onClick={onSell}><Icon name="plus" size={15}/> Đăng sản phẩm</Button></div>}</section>
      </div>
      <aside className="profile-side-column"><section className="profile-panel skills-panel"><div className="profile-panel-heading"><div><span className="section-kicker">Chuyên môn</span><h3>Kỹ năng</h3></div><button className="profile-icon-action" aria-label="Sửa kỹ năng" onClick={onEdit}><Icon name="edit" size={15}/></button></div>{profile.skills?.length ? <div className="profile-tags">{profile.skills.map((skill) => <span key={skill}>{skill}</span>)}</div> : <p className="profile-muted">Thêm kỹ năng để mọi người hiểu bạn đang làm gì.</p>}</section><section className="profile-panel interests-panel"><div className="profile-panel-heading"><div><span className="section-kicker">Ngoài công việc</span><h3>Sở thích</h3></div><button className="profile-icon-action" aria-label="Sửa sở thích" onClick={onEdit}><Icon name="edit" size={15}/></button></div>{profile.interests?.length ? <div className="profile-tags interest-tags">{profile.interests.map((interest) => <span key={interest}>{interest}</span>)}</div> : <p className="profile-muted">Chia sẻ những điều truyền cảm hứng cho bạn.</p>}</section><div className="profile-note"><span className="profile-note-mark"><Icon name="sparkle" size={16}/></span><strong>Mọi ý tưởng đều bắt đầu từ một người.</strong><p>Hồ sơ chỉn chu giúp sản phẩm của bạn được nhận ra.</p><Button variant="ghost" onClick={onEdit}>Hoàn thiện hồ sơ <Icon name="arrow" size={14}/></Button></div></aside>
    </div>
  </section>
}
function ProductArt({ index, name }: { index: number; name: string }) { return <span className={`product-art product-art-${index % 4}`}><span className="pa-top">{['STUDIO / 01', 'FOLIO — 2025', 'FORME®', 'THE DAILY'][index % 4]}</span><strong>{name}</strong><i/><b/><em/><small>DESIGNED WITH INTENTION</small></span> }

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) { useEffect(() => { const handle = (event: KeyboardEvent) => event.key === 'Escape' && onClose(); window.addEventListener('keydown', handle); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', handle); document.body.style.overflow = '' } }, [onClose]); return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal-panel">{children}<button className="modal-close" onClick={onClose} aria-label="Đóng cửa sổ"><Icon name="close" size={18}/></button></div></div> }

function AuthForm({ mode, setMode, onSuccess, onError }: { mode: 'login' | 'register'; setMode: (mode: 'login' | 'register') => void; onSuccess: (user: User) => void; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); const data = new FormData(event.currentTarget); const username = String(data.get('userName')); const password = String(data.get('password'))
    try { if (mode === 'register') { const fullName = String(data.get('fullName')); const email = String(data.get('email')); const confirmationPassword = String(data.get('confirmationPassword')); await request('/users', { method: 'POST', body: JSON.stringify({ fullName, userName: username, email, password, confirmationPassword, roles: ['user'] }) }) }
      const result = await request<{ userId: string; name: string; token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ userName: username, password }) }); onSuccess(result)
    } catch (error) { onError(error instanceof Error ? error.message : 'Không thể hoàn tất yêu cầu.') } finally { setBusy(false) }
  }
  return <div className="auth-layout"><div className="auth-decoration"><a className="brand auth-brand" href="#home"><span className="brand-mark"><span/><span/><span/><span/></span><span className="brand-word">abstraction<span className="brand-period">.</span><small>CREATIVE MARKETPLACE</small></span></a><div className="auth-deco-copy"><span className="section-kicker">MỘT KHÔNG GIAN, VÔ VÀN Ý TƯỞNG</span><h2>Make room<br/>for <em>possibility.</em></h2><span className="auth-deco-sticker">EST.<br/><b>2025</b></span><span className="auth-deco-orb"/></div><small>THINK DIFFERENT. MAKE SOMETHING.</small></div><form className="auth-form" onSubmit={submit}><div className="auth-form-head"><span className="section-kicker">{mode === 'login' ? 'CHÀO MỪNG TRỞ LẠI' : 'BẮT ĐẦU HÀNH TRÌNH'}</span><h2>{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</h2><p>{mode === 'login' ? 'Tiếp tục hành trình sáng tạo của bạn.' : 'Tham gia cộng đồng những người tạo nên khác biệt.'}</p></div><div className="auth-fields">{mode === 'register' && <><Field label="Tên hiển thị" name="fullName" placeholder="Nguyễn Minh Anh" required/><Field label="Email" name="email" type="email" placeholder="ban@email.com" required/></>}<Field label="Tên đăng nhập" name="userName" placeholder="ten-dang-nhap" required autoComplete="username"/><Field label="Mật khẩu" name="password" type="password" placeholder="••••••••" minLength={6} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/>{mode === 'register' && <Field label="Xác nhận mật khẩu" name="confirmationPassword" type="password" placeholder="Nhập lại mật khẩu" minLength={6} required/>}</div>{mode === 'login' && <button type="button" className="forgot-link" onClick={() => onError('Vui lòng liên hệ quản trị viên để đặt lại mật khẩu.')}>Quên mật khẩu?</button>}<button className="button button-dark auth-submit" disabled={busy}>{busy ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'} <Icon name="arrow" size={16}/></button><div className="auth-switch">{mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'} <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}</button></div><div className="auth-terms">Bằng cách tiếp tục, bạn đồng ý với <a href="#terms" onClick={(event) => event.preventDefault()}>Điều khoản</a> và <a href="#privacy" onClick={(event) => event.preventDefault()}>Chính sách bảo mật</a>.</div></form></div>
}
function Field({ label, name, type = 'text', placeholder, required = false, minLength, autoComplete, defaultValue }: { label: string; name: string; type?: string; placeholder?: string; required?: boolean; minLength?: number; autoComplete?: string; defaultValue?: string | number }) { return <label className="form-field"><span>{label}</span><input name={name} type={type} placeholder={placeholder} required={required} minLength={minLength} autoComplete={autoComplete} defaultValue={defaultValue}/></label> }

function CategoryManager({ categories, token, onChange, onClose, onError }: { categories: Category[]; token: string; onChange: (categories: Category[]) => void; onClose: () => void; onError: (message: string) => void }) {
  const [editing, setEditing] = useState<Category | null>(null)
  const [busy, setBusy] = useState(false)
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true)
    const name = String(new FormData(form).get('name')).trim()
    try {
      const saved = await request<Category>(editing ? `/categories/${editing.id}` : '/categories', { method: editing ? 'PUT' : 'POST', body: JSON.stringify({ name }) }, token)
      onChange(editing ? categories.map((item) => item.id === saved.id ? saved : item) : [...categories, saved]); setEditing(null); form.reset()
    } catch (error) { onError(error instanceof Error ? error.message : 'Không thể lưu danh mục.') } finally { setBusy(false) }
  }
  async function remove(item: Category) {
    if (!window.confirm(`Xóa danh mục “${item.name}”?`)) return
    setBusy(true)
    try { await request<void>(`/categories/${item.id}`, { method: 'DELETE' }, token); onChange(categories.filter((entry) => entry.id !== item.id)); if (editing?.id === item.id) setEditing(null) }
    catch (error) { onError(error instanceof Error ? error.message : 'Không thể xóa danh mục.') } finally { setBusy(false) }
  }
  return <section className="seller-form"><div className="form-heading"><span className="section-kicker">QUẢN LÝ CỬA HÀNG</span><h2>Danh mục sản phẩm</h2><p>Tạo và cập nhật danh mục để sắp xếp sản phẩm.</p></div><form className="category-manager-form" onSubmit={save}><Field label="Tên danh mục" name="name" placeholder="Ví dụ: Đồ họa" defaultValue={editing?.name || ''} required/><div className="modal-actions"><button type="button" className="button button-quiet" onClick={editing ? () => setEditing(null) : onClose}>{editing ? 'Hủy sửa' : 'Đóng'}</button><button className="button button-dark" disabled={busy}>{busy ? 'Đang lưu...' : editing ? 'Lưu danh mục' : 'Thêm danh mục'}</button></div></form><div className="category-manager-list">{categories.length ? categories.map((item) => <div className="category-manager-row" key={item.id}><strong>{item.name}</strong><div><button type="button" disabled={busy} onClick={() => setEditing(item)}>Sửa</button><button type="button" disabled={busy} onClick={() => void remove(item)}>Xóa</button></div></div>) : <p className="profile-muted">Chưa có danh mục nào.</p>}</div></section>
}
function ProductForm({ token, product, categories, onCancel, onSuccess, onError }: { token: string; product?: Product; categories: Category[]; onCancel: () => void; onSuccess: (product: Product) => void; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false)
  const editing = Boolean(product)
  const variant = product ? primaryVariant(product) : undefined

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    const data = new FormData(event.currentTarget)
    const payload = {
      name: String(data.get('name')).trim(),
      description: String(data.get('description')),
      categoryId: String(data.get('categoryId')),
      variants: [{ sku: String(data.get('sku')).trim(), price: Number(data.get('price')), stock: Number(data.get('stock')), attributes: variant?.attributes || {} }, ...(product?.variants.slice(1).map(({ sku, price, stock, attributes }) => ({ sku, price, stock, attributes: attributes || {} })) || [])],
    }

    try {
      const path = editing ? `/products/${product?.id}` : '/products'
      const result = await request<Product>(path, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }, token)
      onSuccess(result)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Không thể lưu sản phẩm.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="seller-form" onSubmit={submit}>
    <div className="form-heading"><span className="section-kicker">{editing ? 'CẬP NHẬT GIAN HÀNG' : 'CHIA SẺ ĐIỀU BẠN TẠO RA'}</span><h2>{editing ? 'Chỉnh sửa sản phẩm' : 'Đăng sản phẩm'}</h2><p>{editing ? 'Cập nhật thông tin sản phẩm đang bán.' : 'Đưa tác phẩm tiếp theo của bạn đến gần cộng đồng.'}</p></div>
    <label className="upload-zone"><span className="upload-icon"><Icon name="image" size={22}/></span><strong>Thêm ảnh sản phẩm</strong><span>Ảnh xem trước chưa được hỗ trợ bởi API.<br/>(Bạn có thể cập nhật tên, mô tả, giá và số lượng.)</span><input type="file" accept="image/*" disabled/><span className="upload-button"><Icon name="upload" size={15}/> Chọn ảnh</span></label>
    <div className="form-fields-grid">
      <Field label="Tên sản phẩm" name="name" placeholder="Ví dụ: The Minimal Portfolio" defaultValue={product?.name} required/>
      <label className="form-field"><span>Danh mục</span><select name="categoryId" defaultValue={product?.categoryId || categories[0]?.id || ''} required disabled={!categories.length}>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="form-field field-full"><span>Mô tả</span><textarea name="description" placeholder="Điều gì làm sản phẩm này đặc biệt?" rows={3} defaultValue={product?.description || ''}/></label>
      <Field label="SKU" name="sku" placeholder="VD: POSTER-001" defaultValue={variant?.sku} required/>
      <Field label="Giá bán (VND)" name="price" type="number" placeholder="120000" defaultValue={variant?.price} required/>
      <Field label="Số lượng" name="stock" type="number" placeholder="10" defaultValue={variant?.stock} required/>
    </div>
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onCancel}>Hủy</button><button className="button button-dark" disabled={busy}>{busy ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Đăng sản phẩm'} <Icon name={editing ? 'check' : 'arrow'} size={15}/></button></div>
  </form>
}
function ProfileForm({ user, profile, onCancel, onSuccess, onError }: { user: User; profile: Profile; onCancel: () => void; onSuccess: (profile: Profile) => void; onError: (message: string) => void }) { const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); const data = new FormData(event.currentTarget); const next: Profile = { ...profile, fullName: String(data.get('fullName')), bio: String(data.get('bio')), headline: String(data.get('headline')), location: String(data.get('location')), avatarUrl: String(data.get('avatarUrl')), coverImageUrl: String(data.get('coverImageUrl')), websiteUrl: String(data.get('websiteUrl')), pronouns: String(data.get('pronouns')), interests: String(data.get('interests')).split(',').map((item) => item.trim()).filter(Boolean), skills: String(data.get('skills')).split(',').map((item) => item.trim()).filter(Boolean) }
    try { const saved = await request<Profile>(`/users/${user.userId}/profile`, { method: 'PUT', body: JSON.stringify(next) }, user.token); onSuccess(saved) } catch (error) { onError(error instanceof Error ? error.message : 'Không thể cập nhật hồ sơ.') } finally { setBusy(false) }
  }
  return <form className="seller-form" onSubmit={submit}><div className="form-heading"><span className="section-kicker">KHÔNG GIAN CỦA RIÊNG BẠN</span><h2>Chỉnh sửa hồ sơ</h2><p>Giới thiệu một chút về con người sáng tạo phía sau sản phẩm.</p></div><div className="profile-preview"><Avatar name={profile.fullName || user.name} url={profile.avatarUrl}/><div><strong>{profile.fullName || user.name}</strong><span>{profile.headline || 'Nhà sáng tạo trên Abstraction'}</span></div></div><div className="form-fields-grid"><Field label="Tên hiển thị" name="fullName" placeholder={user.name} required/><Field label="Danh xưng" name="pronouns" placeholder="Ví dụ: bạn ấy"/><Field label="Tiêu đề" name="headline" placeholder="Nhà thiết kế độc lập"/><Field label="Địa điểm" name="location" placeholder="Hà Nội, Việt Nam"/><label className="form-field field-full"><span>Giới thiệu</span><textarea name="bio" rows={3} placeholder="Chia sẻ câu chuyện của bạn..." defaultValue={profile.bio}/></label><Field label="Ảnh đại diện (URL)" name="avatarUrl" placeholder="https://..."/><Field label="Ảnh bìa (URL)" name="coverImageUrl" placeholder="https://..."/><Field label="Website" name="websiteUrl" placeholder="https://yourwebsite.com"/><Field label="Sở thích, cách nhau bằng dấu phẩy" name="interests" placeholder="Typography, ảnh film"/><label className="form-field field-full"><span>Kỹ năng, cách nhau bằng dấu phẩy</span><input name="skills" placeholder="Branding, Illustration, UI" defaultValue={profile.skills?.join(', ')}/></label></div><div className="modal-actions"><button type="button" className="button button-quiet" onClick={onCancel}>Hủy</button><button className="button button-dark" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu thay đổi'} <Icon name="check" size={15}/></button></div></form>
}

function ProductDetail({ product, onClose, onEdit, onDelete }: { product: Product; onClose: () => void; onEdit?: () => void; onDelete?: () => void }) { const variant = primaryVariant(product); return <div className="detail-view"><button className="detail-back" onClick={onClose}><Icon name="arrow" size={15}/> Quay lại marketplace</button><div className="detail-art"><ProductArt index={product.name.length % 4} name={product.name}/></div><div className="detail-content"><span className="section-kicker">{product.categoryName || 'CREATIVE'}</span><h2>{product.name}</h2><p>{product.description || 'Một tác phẩm sáng tạo dành cho những ai trân trọng những điều được làm ra với chủ đích.'}</p><div className="detail-price">{money(variant.price)}<span>VND</span></div><div className="detail-stock"><span className="live-dot"/> Còn {variant.stock} sản phẩm · SKU {variant.sku}</div>{product.variants.length > 1 && <div className="variant-list"><strong>Các phiên bản</strong>{product.variants.map((item) => <div key={item.id}><span>{item.sku}</span><span>{item.stock} có sẵn</span><b>{money(item.price)}</b></div>)}</div>}{onEdit && <button className="button button-outline detail-buy" onClick={onEdit}><Icon name="edit" size={15}/> Chỉnh sửa sản phẩm</button>}{onDelete && <button className="button button-quiet detail-delete" onClick={onDelete}><Icon name="trash" size={15}/> Xóa sản phẩm</button>}<div className="detail-divider"/><div className="detail-trust"><Icon name="box" size={17}/><span>Thông tin sản phẩm<br/><small>Danh mục: {product.categoryName} · SKU: {variant.sku}</small></span></div><div className="detail-trust"><Icon name="clock" size={17}/><span>Sản phẩm có sẵn<br/><small>Số lượng hiện tại: {variant.stock}</small></span></div></div></div> }

export default App

import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FiArrowLeft, FiArrowUpRight, FiCheck, FiEdit2, FiImage, FiMessageCircle, FiPlus, FiTrash2 } from 'react-icons/fi'
import { Button } from '@/components/ui/button'
import './Marketplace.css'

type Session = { userId: string; token: string }
type Category = { id: string; name: string }
type Variant = { id: string; sku: string; price: number; stock: number; attributes: Record<string, unknown> }
type Product = { id: string; name: string; description: string; categoryId: string; categoryName: string; createdDate: string; ownerId?: string | null; ownerName?: string | null; ownerUserName?: string | null; variants: Variant[] }
const PRODUCT_KEY = ['marketplace', 'products']
const CATEGORY_KEY = ['marketplace', 'categories']

async function api<T>(baseUrl: string, path: string, token: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || result?.title || result?.detail || result?.error || `Yêu cầu thất bại (${response.status}).`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function attribute(variant: Variant | undefined, name: string) {
  const value = variant?.attributes?.[name]
  return typeof value === 'string' ? value : ''
}

function money(value: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value)
}

export function Marketplace({ session, apiBaseUrl }: { session: Session; apiBaseUrl: string }) {
  const [params, setParams] = useSearchParams()
  const search = (params.get('q') || '').trim().toLocaleLowerCase('vi')
  const categoryId = params.get('category') || ''
  const products = useQuery({ queryKey: [...PRODUCT_KEY, session.userId], queryFn: () => api<Product[]>(apiBaseUrl, '/products', session.token), staleTime: 30_000 })
  const categories = useQuery({ queryKey: CATEGORY_KEY, queryFn: () => api<Category[]>(apiBaseUrl, '/categories', session.token), staleTime: 300_000 })
  const shown = useMemo(() => (products.data || []).filter((product) => {
    const variant = product.variants?.[0]
    const content = `${product.name} ${product.description} ${product.categoryName} ${variant?.sku || ''} ${attribute(variant, 'location')}`.toLocaleLowerCase('vi')
    return (!categoryId || product.categoryId === categoryId) && (!search || content.includes(search))
  }), [products.data, categoryId, search])
  const setCategory = (value: string) => setParams((current) => {
    const next = new URLSearchParams(current)
    if (value) next.set('category', value)
    else next.delete('category')
    return next
  }, { replace: true })

  return <section className="marketplace-page">
    <div className="marketplace-section-heading"><div><span className="section-label">CHỢ RAO VẶT</span><h2>{search ? `Kết quả cho “${params.get('q')}”` : 'Khám phá món đồ mới'}</h2></div>{products.data && <span className="marketplace-result-count">{shown.length} sản phẩm</span>}</div>
    <div className="marketplace-categories"><button className={!categoryId ? 'selected' : ''} onClick={() => setCategory('')}>Tất cả</button>{(categories.data || []).map((category) => <button key={category.id} className={categoryId === category.id ? 'selected' : ''} onClick={() => setCategory(category.id)}>{category.name}</button>)}</div>
    {products.isPending && <div className="marketplace-state"><span className="loading-ring"/><p>Đang tải sản phẩm...</p></div>}
    {products.isError && <div className="marketplace-error"><h2>Không tải được danh sách sản phẩm</h2><p>{products.error.message}</p><Button variant="outline" onClick={() => void products.refetch()}>Thử lại</Button></div>}
    {!products.isPending && !products.isError && shown.length > 0 && <div className="product-grid product-masonry">{shown.map((product, index) => <ProductCard key={product.id} product={product} index={index}/>)}</div>}
    {!products.isPending && !products.isError && shown.length === 0 && <div className="marketplace-empty"><FiImage/><h2>{search || categoryId ? 'Không tìm thấy sản phẩm phù hợp' : 'Chưa có sản phẩm được đăng'}</h2><p>{search || categoryId ? 'Thử từ khóa hoặc danh mục khác.' : 'Hãy là người đầu tiên đăng bán trong khu chợ.'}</p><Link className="primary-link" to="/products/new"><FiPlus/> Đăng sản phẩm</Link></div>}
  </section>
}

function ProductCard({ product, index }: { product: Product; index: number }) {
  const variant = product.variants?.[0]
  const image = attribute(variant, 'imageUrl')
  return <Link to={`/products/${product.id}`} className="product-card" style={{ animationDelay: `${Math.min(index * 25, 200)}ms` }}>
    <div className={`product-image product-image-${index % 5}`}>{image ? <img src={image} alt={product.name} loading={index > 5 ? 'lazy' : 'eager'}/> : <span className="product-placeholder-mark"><FiImage/></span>}<span className="product-category-tag">{product.categoryName || 'Sản phẩm'}</span>{attribute(variant, 'condition') && <span className="product-condition">{attribute(variant, 'condition')}</span>}</div>
    <div className="product-card-body"><div className="product-card-top"><h3>{product.name}</h3><span className="product-arrow"><FiArrowUpRight/></span></div><p>{product.description || 'Người bán chưa thêm mô tả.'}</p><div className="product-card-meta"><strong>{variant ? money(variant.price) : 'Liên hệ người bán'}</strong><span>{variant?.stock ? `Còn ${variant.stock}` : 'Hết hàng'}</span></div><div className="product-card-footer"><span>{product.ownerName || product.ownerUserName || 'Người đăng'}</span><span>{attribute(variant, 'location') || 'Chưa có vị trí'}</span></div></div>
  </Link>
}

export function CreateProduct({ session, apiBaseUrl }: { session: Session; apiBaseUrl: string }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [error, setError] = useState('')
  const categories = useQuery({ queryKey: CATEGORY_KEY, queryFn: () => api<Category[]>(apiBaseUrl, '/categories', session.token) })
  const create = useMutation({
    mutationFn: (payload: unknown) => api<Product>(apiBaseUrl, '/products', session.token, { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: async (product) => { await client.invalidateQueries({ queryKey: PRODUCT_KEY }); navigate(`/products/${product.id}`) },
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'Không thể đăng sản phẩm.'),
  })
  return <section className="listing-page"><Link to="/" className="back-link"><FiArrowLeft/> Quay lại chợ</Link><div className="listing-heading"><span className="section-label">ĐĂNG BÁN TRONG CỘNG ĐỒNG</span><h1 className="page-title">Đăng món đồ <em>của bạn.</em></h1><p className="route-subtitle">Sản phẩm được lưu bằng hệ thống quản lý sản phẩm của cửa hàng.</p></div>
    <form className="listing-form" onSubmit={(event) => {
      event.preventDefault(); setError('')
      const data = new FormData(event.currentTarget)
      create.mutate({ name: String(data.get('name') || '').trim(), description: String(data.get('description') || '').trim(), categoryId: String(data.get('categoryId') || ''), variants: [{ sku: String(data.get('sku') || '').trim(), price: Number(data.get('price')), stock: Number(data.get('stock')), attributes: { imageUrl: String(data.get('imageUrl') || '').trim(), condition: String(data.get('condition') || ''), location: String(data.get('location') || '').trim() } }] })
    }}>
      <div className="listing-fields"><label className="listing-wide">Ảnh sản phẩm (URL công khai)<input name="imageUrl" type="url" placeholder="https://..."/></label>
        <label>Tên sản phẩm<input name="name" required maxLength={120} placeholder="Ví dụ: Bàn làm việc gỗ sồi"/></label>
        <label>Danh mục<select name="categoryId" required defaultValue="" disabled={categories.isPending}><option value="" disabled>Chọn danh mục</option>{(categories.data || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="listing-wide">Mô tả<textarea name="description" rows={4} maxLength={2000} placeholder="Tình trạng, kích thước và thông tin người mua cần biết"/></label>
        <label>Giá bán (VND)<input name="price" type="number" min="0" step="1000" required placeholder="250000"/></label>
        <label>Số lượng<input name="stock" type="number" min="0" required defaultValue="1"/></label>
        <label>Mã SKU<input name="sku" required maxLength={64} placeholder="BAN-GO-001"/></label>
        <label>Tình trạng<select name="condition" defaultValue="Đã qua sử dụng"><option>Đã qua sử dụng</option><option>Mới</option><option>Như mới</option></select></label>
        <label className="listing-wide">Khu vực<input name="location" maxLength={120} placeholder="Quận, thành phố"/></label>
      </div>
      {categories.isError && <p className="listing-error">Không tải được danh mục: {categories.error.message}</p>}{error && <p className="listing-error" role="alert">{error}</p>}
      <div className="listing-actions"><span>Giá, số lượng, SKU và thông tin rao bán được lưu theo biến thể.</span><Button type="submit" disabled={create.isPending || categories.isPending || !(categories.data?.length)}><FiPlus/>{create.isPending ? 'Đang đăng...' : 'Đăng sản phẩm'}</Button></div>
    </form>
  </section>
}

export function ProductDetails({ session, apiBaseUrl }: { session: Session; apiBaseUrl: string }) {
  const { productId = '' } = useParams()
  const query = useQuery({ queryKey: [...PRODUCT_KEY, productId], queryFn: () => api<Product>(apiBaseUrl, `/products/${encodeURIComponent(productId)}`, session.token) })
  if (query.isPending) return <div className="marketplace-state"><span className="loading-ring"/><p>Đang tải sản phẩm...</p></div>
  if (query.isError) return <div className="marketplace-error"><h2>Không tải được sản phẩm</h2><p>{query.error.message}</p><Link className="primary-link" to="/">Về chợ rao vặt</Link></div>
  const product = query.data
  const variant = product.variants?.[0]
  const image = attribute(variant, 'imageUrl')
  return <section className="product-detail-page"><Link to="/" className="back-link"><FiArrowLeft/> Tất cả sản phẩm</Link><article className="product-detail">
    <div className={`product-detail-image product-image-${product.name.length % 5}`}>{image ? <img src={image} alt={product.name}/> : <span className="product-placeholder-mark"><FiImage/></span>}</div>
    <div className="product-detail-copy"><span className="product-category-tag static">{product.categoryName}</span><h1>{product.name}</h1>{(product.ownerName || product.ownerUserName) && <p className="product-owner">Người đăng: {product.ownerName || `@${product.ownerUserName}`}</p>}<strong className="product-detail-price">{variant ? money(variant.price) : 'Liên hệ người bán'}</strong><p className="product-detail-description">{product.description || 'Người bán chưa thêm mô tả.'}</p>
      <dl className="product-facts"><div><dt>Tình trạng</dt><dd>{attribute(variant, 'condition') || 'Chưa cung cấp'}</dd></div><div><dt>Khu vực</dt><dd>{attribute(variant, 'location') || 'Chưa cung cấp'}</dd></div><div><dt>Số lượng</dt><dd>{variant?.stock ?? 0}</dd></div><div><dt>Mã sản phẩm</dt><dd>{variant?.sku || '—'}</dd></div></dl>
      <div className="product-contact-note"><FiMessageCircle/><span><b>Thông tin rao bán</b><small>Giá bán, tồn kho, tình trạng và khu vực do người đăng cung cấp.</small></span></div>
    </div>
  </article></section>
}

export function MyProducts({ session, apiBaseUrl }: { session: Session; apiBaseUrl: string }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: [...PRODUCT_KEY, 'mine', session.userId], queryFn: () => api<Product[]>(apiBaseUrl, '/products/mine', session.token) })
  const [editing, setEditing] = useState<Product | null>(null)
  const remove = useMutation({
    mutationFn: (id: string) => api<void>(apiBaseUrl, `/products/${encodeURIComponent(id)}`, session.token, { method: 'DELETE' }),
    onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: PRODUCT_KEY }), client.invalidateQueries({ queryKey: [...PRODUCT_KEY, 'mine', session.userId] })]) },
  })
  if (editing) return <section className="my-products"><div className="my-products-heading"><div><span className="section-label">QUẢN LÝ TIN RAO</span><h2>Sửa sản phẩm</h2></div><Button variant="outline" onClick={() => setEditing(null)}>Đóng</Button></div><EditProduct product={editing} session={session} apiBaseUrl={apiBaseUrl} onSaved={() => setEditing(null)}/></section>
  return <section className="my-products"><div className="my-products-heading"><div><span className="section-label">GIAN HÀNG CỦA BẠN</span><h2>Tin rao của tôi</h2></div><Link className="primary-link" to="/products/new"><FiPlus/> Đăng sản phẩm</Link></div>
    {query.isPending && <p className="my-products-state">Đang tải sản phẩm…</p>}
    {query.isError && <div className="my-products-state my-products-error"><p>{query.error.message}</p><Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button></div>}
    {remove.isError && <p className="listing-error" role="alert">{remove.error.message}</p>}
    {!query.isPending && !query.isError && !query.data?.length && <p className="my-products-state">Bạn chưa đăng sản phẩm nào.</p>}
    {!!query.data?.length && <div className="my-products-list">{query.data.map(product => { const variant = product.variants?.[0]; const image = attribute(variant, 'imageUrl'); return <article className="my-product-row" key={product.id}><Link to={`/products/${product.id}`} className="my-product-image">{image ? <img src={image} alt=""/> : <FiImage/>}</Link><div className="my-product-info"><b>{product.name}</b><span>{product.categoryName} · {variant ? money(variant.price) : 'Chưa có giá'} · Còn {variant?.stock ?? 0}</span></div><div className="my-product-actions"><Button variant="outline" onClick={() => setEditing(product)}><FiEdit2/> Sửa</Button><Button variant="outline" disabled={remove.isPending} onClick={() => { if (window.confirm(`Xóa sản phẩm “${product.name}”?`)) remove.mutate(product.id) }}><FiTrash2/> Xóa</Button></div></article> })}</div>}
  </section>
}

function EditProduct({ product, session, apiBaseUrl, onSaved }: { product: Product; session: Session; apiBaseUrl: string; onSaved: () => void }) {
  const client = useQueryClient()
  const [error, setError] = useState('')
  const categories = useQuery({ queryKey: CATEGORY_KEY, queryFn: () => api<Category[]>(apiBaseUrl, '/categories', session.token) })
  const variant = product.variants?.[0]
  const save = useMutation({
    mutationFn: (payload: unknown) => api<Product>(apiBaseUrl, `/products/${encodeURIComponent(product.id)}`, session.token, { method: 'PUT', body: JSON.stringify(payload) }),
    onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: PRODUCT_KEY }), client.invalidateQueries({ queryKey: [...PRODUCT_KEY, 'mine', session.userId] })]); onSaved() },
    onError: cause => setError(cause instanceof Error ? cause.message : 'Không thể lưu sản phẩm.'),
  })
  return <form className="listing-form" onSubmit={event => { event.preventDefault(); setError(''); const data = new FormData(event.currentTarget); save.mutate({ name: String(data.get('name') || '').trim(), description: String(data.get('description') || '').trim(), categoryId: String(data.get('categoryId') || ''), variants: [{ sku: String(data.get('sku') || '').trim(), price: Number(data.get('price')), stock: Number(data.get('stock')), attributes: { imageUrl: String(data.get('imageUrl') || '').trim(), condition: String(data.get('condition') || ''), location: String(data.get('location') || '').trim() } }] }) }}>
    <div className="listing-fields"><label className="listing-wide">Ảnh sản phẩm (URL)<input name="imageUrl" type="url" defaultValue={attribute(variant, 'imageUrl')}/></label><label>Tên sản phẩm<input name="name" required maxLength={120} defaultValue={product.name}/></label><label>Danh mục<select name="categoryId" required defaultValue={product.categoryId}>{(categories.data || []).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="listing-wide">Mô tả<textarea name="description" rows={4} maxLength={2000} defaultValue={product.description}/></label><label>Giá bán (VND)<input name="price" type="number" min="0" required defaultValue={variant?.price ?? 0}/></label><label>Số lượng<input name="stock" type="number" min="0" required defaultValue={variant?.stock ?? 0}/></label><label>Mã SKU<input name="sku" required maxLength={64} defaultValue={variant?.sku || ''}/></label><label>Tình trạng<select name="condition" defaultValue={attribute(variant, 'condition') || 'Đã qua sử dụng'}><option>Đã qua sử dụng</option><option>Mới</option><option>Như mới</option></select></label><label className="listing-wide">Khu vực<input name="location" maxLength={120} defaultValue={attribute(variant, 'location')}/></label></div>
    {(categories.isError || error) && <p className="listing-error" role="alert">{error || categories.error?.message}</p>}<div className="listing-actions"><span>Cập nhật thông tin tin rao của bạn.</span><Button type="submit" disabled={save.isPending || categories.isPending}><FiCheck/>{save.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</Button></div>
  </form>
}

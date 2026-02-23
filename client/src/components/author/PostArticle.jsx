import { useContext, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import axiosInstance from '../../api/axiosInstance'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import { useNavigate } from 'react-router-dom'
import RichTextEditor from '../common/RichTextEditor'
import { resolveMediaUrl } from '../../utils/media'

function normalizeRichHtml(html) {
  const wrapper = document.createElement('div')
  wrapper.innerHTML = html || ''
  wrapper.querySelectorAll('*').forEach((node) => {
    node.removeAttribute('style')
    node.removeAttribute('class')
  })
  return wrapper.innerHTML
}

function formatDateTime(dateObj) {
  return dateObj.toISOString()
}

function createArticleId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function PostArticle() {
  const { register, handleSubmit, watch, setValue } = useForm()
  const { currentUser } = useContext(UserAuthorContextObj)
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [contentHtml, setContentHtml] = useState('')
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [existingCategories, setExistingCategories] = useState([])
  const [categoryInput, setCategoryInput] = useState('')

  const watchedTitle = watch('title') || ''

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await axiosInstance.get('/author-api/articles')
        if (res.data?.message === 'articles') {
          const categories = (res.data.Payload || [])
            .map((article) => String(article.category || '').trim())
            .filter(Boolean)
          setExistingCategories([...new Set(categories)])
        }
      } catch {
        setExistingCategories([])
      }
    }
    loadCategories()
  }, [])

  const categoryOptions = useMemo(() => {
    const defaults = ['Programming', 'AI&ML', 'Database']
    return [...new Set([...defaults, ...existingCategories])]
  }, [existingCategories])

  const categorySuggestions = useMemo(() => {
    const query = categoryInput.trim().toLowerCase()
    if (!query) return []
    return categoryOptions
      .filter((category) => category.toLowerCase().includes(query))
      .slice(0, 6)
  }, [categoryInput, categoryOptions])

  useEffect(() => {
    const loadDraft = async () => {
      if (!currentUser?.email) return
      try {
        const res = await axiosInstance.get(`/user-api/draft/${encodeURIComponent(currentUser.email)}`)
        if (res.data?.message === 'draft' && res.data.payload) {
          const draft = res.data.payload
          setValue('title', draft.title || '')
          setCategoryInput(draft.category || '')
          setContentHtml(draft.content || '')
          setCoverImageUrl(draft.coverImageUrl || '')
          setStatus('Draft restored')
        }
      } catch {
        // ignore draft errors silently
      }
    }
    loadDraft()
  }, [currentUser, setValue])

  useEffect(() => {
    if (!currentUser?.email) return

    const hasDraftableContent = watchedTitle.trim() || categoryInput.trim() || contentHtml.replace(/<[^>]+>/g, '').trim()
    if (!hasDraftableContent) return

    const timer = setTimeout(async () => {
      try {
        await axiosInstance.put('/user-api/draft', {
          title: watchedTitle,
          category: categoryInput,
          content: normalizeRichHtml(contentHtml),
          coverImageUrl
        })
        setStatus('Draft autosaved')
      } catch {
        // avoid noisy draft errors
      }
    }, 1200)

    return () => clearTimeout(timer)
  }, [currentUser, watchedTitle, categoryInput, contentHtml, coverImageUrl])

  async function uploadCoverImage(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('image', file)

    try {
      setIsUploading(true)
      setError('')
      const res = await axiosInstance.post('/author-api/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      if (res.data?.message === 'image uploaded') {
        setCoverImageUrl(res.data.payload.url)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Image upload failed'
      setError(msg)
    } finally {
      setIsUploading(false)
    }
  }

  async function postArticle(articleObj) {
    if (!currentUser?.email || !currentUser?.firstName) {
      setError('Session data missing. Please go back to Home and reselect your role.')
      return
    }

    if (currentUser?.role !== 'author' && currentUser?.role !== 'admin') {
      setError('Only authors/admin can publish articles.')
      return
    }

    const authorData = {
      nameOfAuthor: currentUser.firstName,
      email: currentUser.email,
      profileImageUrl: currentUser.profileImageUrl
    }
    articleObj.authorData = authorData
    articleObj.articleId = createArticleId()
    articleObj.content = normalizeRichHtml(contentHtml)
    articleObj.category = String(categoryInput || '').trim()
    articleObj.coverImageUrl = coverImageUrl

    const currentDate = new Date()
    articleObj.dateOfCreation = formatDateTime(currentDate)
    articleObj.dateOfModification = formatDateTime(currentDate)
    articleObj.comments = []
    articleObj.isArticleActive = true

    if (!articleObj.title?.trim()) {
      setError('Title is required.')
      return
    }
    if (!articleObj.content || articleObj.content.replace(/<[^>]+>/g, '').trim().length === 0) {
      setError('Content is required.')
      return
    }
    if (!articleObj.category) {
      setError('Category is required.')
      return
    }
    if (!String(articleObj.coverImageUrl || '').trim()) {
      setError('Cover image is required.')
      return
    }

    try {
      setError('')
      const res = await axiosInstance.post('/author-api/article', articleObj)
      if (res.status === 201) {
        await axiosInstance.delete(`/user-api/draft/${encodeURIComponent(currentUser.email)}`)
        const targetPath = currentUser?.role === 'admin'
          ? `/admin-profile/${currentUser.email}/articles`
          : `/author-profile/${currentUser.email}/articles`
        navigate(targetPath)
      } else {
        setError(res.data?.message || 'Unable to publish article')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to publish article'
      setError(msg)
    }
  }

  return (
    <div className="container post-shell my-5">
      <div className="row justify-content-center">
        <div className="col-lg-9 col-md-10">
          <div className="card shadow-lg border-0 rounded-4" style={{ background: "var(--surface)" }}>
            <div className="card-header bg-transparent border-bottom-0 pt-5 pb-3 px-4 px-md-5">
              <h2 className="display-6 fw-bolder mb-0">Compose New Signal</h2>
              <p className="text-muted mt-2">Publish your ideas to the network</p>
            </div>
            <div className="card-body px-4 px-md-5 pb-5">
              {error.length !== 0 && <p className='text-danger fw-bold bg-danger bg-opacity-10 p-3 rounded-3'>{error}</p>}
              {status.length !== 0 && <p className='text-success fw-bold bg-success bg-opacity-10 p-3 rounded-3'>{status}</p>}
              <form onSubmit={handleSubmit(postArticle)}>
                <div className="mb-4">
                  <label htmlFor="title" className="form-label fw-bold text-muted small text-uppercase" style={{ letterSpacing: "0.05em" }}>Title</label>
                  <input
                    type="text"
                    className="form-control form-control-lg border-0 rounded-3 shadow-sm px-4 py-3 fw-bold fs-4"
                    style={{ background: "rgba(128,128,128,0.1)" }}
                    id="title"
                    placeholder="Enter an engaging title..."
                    {...register('title')}
                  />
                </div>

                <div className="mb-4">
                  <label htmlFor="category" className="form-label fw-bold text-muted small text-uppercase" style={{ letterSpacing: "0.05em" }}>Category</label>
                  <input
                    type="text"
                    id="category"
                    className="form-control border-0 rounded-3 shadow-sm px-4 py-3"
                    style={{ background: "rgba(128,128,128,0.1)" }}
                    value={categoryInput}
                    onChange={(e) => setCategoryInput(e.target.value)}
                    placeholder="Type or select a category..."
                  />
                  {categorySuggestions.length > 0 && (
                    <div className="d-flex flex-wrap gap-2 mt-3">
                      {categorySuggestions.map((category) => (
                        <button
                          type="button"
                          key={category}
                          className="btn btn-sm btn-outline-primary rounded-pill fw-bold"
                          onClick={() => setCategoryInput(category)}
                        >
                          {category}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mb-4 p-4 rounded-4 shadow-sm position-relative overflow-hidden border" style={{ background: "var(--surface-solid)" }}>
                  <label htmlFor="coverImage" className="form-label fw-bold text-muted small text-uppercase d-block mb-3" style={{ letterSpacing: "0.05em" }}>Cover Image</label>
                  <input
                    id="coverImage"
                    type="file"
                    accept="image/*"
                    className="form-control shadow-sm border-0"
                    onChange={uploadCoverImage}
                  />
                  {!coverImageUrl && <small className="text-danger fw-semibold mt-2 d-inline-block">Cover image is required before publishing.</small>}
                  {isUploading && <small className="text-primary fw-bold mt-2 d-inline-block">Uploading image...</small>}
                  {coverImageUrl && (
                    <div className="mt-4 text-center">
                      <img
                        src={resolveMediaUrl(coverImageUrl)}
                        alt="Cover preview"
                        className="rounded-4 shadow-sm w-100 object-fit-cover"
                        style={{ maxHeight: '300px' }}
                      />
                    </div>
                  )}
                </div>

                <div className="mb-5">
                  <label htmlFor="content" className="form-label fw-bold text-muted small text-uppercase" style={{ letterSpacing: "0.05em" }}>Content Body</label>
                  <div className="rounded-4 overflow-hidden border shadow-sm">
                    <RichTextEditor
                      value={contentHtml}
                      onChange={setContentHtml}
                      placeholder="Write your signal with formatting, #hashtags, and @mentions..."
                    />
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-3 pt-3 border-top border-light mt-4">
                  <button type="button" className="btn btn-light rounded-pill px-4 fw-bold shadow-sm border text-muted" onClick={() => navigate(-1)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary rounded-pill px-5 fw-bold shadow-sm text-white" style={{ background: "linear-gradient(135deg, var(--primary), #8b5cf6)", border: "none" }}>
                    Publish
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PostArticle

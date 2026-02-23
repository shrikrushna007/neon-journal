import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import { FaEdit, FaThumbsDown, FaThumbsUp, FaArrowLeft, FaArrowRight, FaRegBookmark, FaBookmark, FaFlag, FaRegCalendarAlt, FaRegClock, FaShareAlt, FaPlus, FaMinus, FaPrint, FaLink } from 'react-icons/fa'
import { MdDelete, MdRestore } from 'react-icons/md'
import { useForm } from 'react-hook-form'
import axiosInstance from '../../api/axiosInstance'
import { useNavigate } from 'react-router-dom'
import DOMPurify from 'dompurify'
import RichTextEditor from './RichTextEditor'
import { resolveMediaUrl } from '../../utils/media'

function stripHtml(input) {
  return String(input || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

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

function formatDateForDisplay(value) {
  if (!value) return 'N/A'
  const ts = Date.parse(String(value))
  if (!Number.isNaN(ts)) {
    return new Date(ts).toLocaleDateString('en-CA')
  }
  const match = String(value).match(/^(\d{1,2})-(\d{1,2})-(\d{4})/)
  if (!match) return String(value)
  return `${match[3]}-${String(match[2]).padStart(2, '0')}-${String(match[1]).padStart(2, '0')}`
}

function formatRelativeTime(value) {
  const ts = Date.parse(String(value || ''))
  if (Number.isNaN(ts)) return ''
  const now = Date.now()
  const diffMs = now - ts
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

function ArticleByID() {
  const { state } = useLocation()
  const { articleId: articleIdFromUrl } = useParams()
  const { currentUser } = useContext(UserAuthorContextObj)
  const [editArticleStatus, setEditArticleStatus] = useState(false)
  const { register, handleSubmit, reset } = useForm()
  const navigate = useNavigate()
  const [currentArticle, setCurrentArticle] = useState(state || null)
  const [articleList, setArticleList] = useState([])
  const [commentStatus, setCommentStatus] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [editContent, setEditContent] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editCoverImageUrl, setEditCoverImageUrl] = useState('')
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set())
  const [replyByComment, setReplyByComment] = useState({})
  const [replyByReply, setReplyByReply] = useState({})
  const [editingCommentId, setEditingCommentId] = useState('')
  const [editCommentText, setEditCommentText] = useState('')
  const [editingReplyId, setEditingReplyId] = useState('')
  const [editReplyText, setEditReplyText] = useState('')
  const [commentSort, setCommentSort] = useState('recent')
  const [authorStats, setAuthorStats] = useState(null)
  const [fontScale, setFontScale] = useState(1)
  const [readingProgress, setReadingProgress] = useState(0)
  const [isArticleLoading, setIsArticleLoading] = useState(!state && Boolean(articleIdFromUrl))
  const articleReadStartRef = useRef(Date.now())

  const isOwnerAuthor = currentUser?.role === 'author'
    && String(currentUser?.email || '').toLowerCase() === String(currentArticle?.authorData?.email || '').toLowerCase()
  const canModifyArticle = currentUser?.role === 'admin' || isOwnerAuthor
  const canComment = currentUser?.role === 'user' || currentUser?.role === 'author' || currentUser?.role === 'admin'
  const isBookmarked = currentArticle ? bookmarkedIds.has(String(currentArticle.articleId)) : false

  useEffect(() => {
    if (state) {
      setCurrentArticle(state)
      setEditContent(state.content || '')
      setEditCategory(state.category || '')
      setEditCoverImageUrl(state.coverImageUrl || '')
      setIsArticleLoading(false)
    }
  }, [state])

  useEffect(() => {
    const fetchArticlesForNavigation = async () => {
      const targetArticleId = articleIdFromUrl || state?.articleId || currentArticle?.articleId
      if (!targetArticleId) {
        setIsArticleLoading(false)
        return
      }

      setIsArticleLoading(true)
      try {
        const res = await axiosInstance.get('/author-api/articles')
        if (res.data?.message === 'articles') {
          const list = res.data.Payload || []
          setArticleList(list)

          const matched = list.find((article) => String(article.articleId) === String(targetArticleId))
          if (matched) {
            // Always hydrate from server so replies/threads are up to date.
            setCurrentArticle(matched)
            setEditContent(matched.content || '')
            setEditCategory(matched.category || '')
            setEditCoverImageUrl(matched.coverImageUrl || '')
          }
        }
      } catch {
        // Keep reader functional even if neighbor list cannot be fetched.
      } finally {
        setIsArticleLoading(false)
      }
    }

    fetchArticlesForNavigation()
  }, [state, articleIdFromUrl, currentArticle?.articleId])

  useEffect(() => {
    const getBookmarks = async () => {
      if (!currentUser?.email) return
      try {
        const res = await axiosInstance.get(`/user-api/bookmarks/${encodeURIComponent(currentUser.email)}`)
        if (res.data?.message === 'bookmarks') {
          const ids = new Set((res.data.payload || []).map((article) => String(article.articleId)))
          setBookmarkedIds(ids)
        }
      } catch {
        setBookmarkedIds(new Set())
      }
    }

    getBookmarks()
  }, [currentUser])

  useEffect(() => {
    const getAuthorStats = async () => {
      if (!currentArticle?.authorData?.email || !currentUser?.email) {
        setAuthorStats(null)
        return
      }
      try {
        const res = await axiosInstance.get(
          `/user-api/author-stats/${encodeURIComponent(currentArticle.authorData.email)}`
        )
        if (res.data?.message === 'author-stats') {
          setAuthorStats(res.data.payload)
        }
      } catch {
        setAuthorStats(null)
      }
    }
    getAuthorStats()
  }, [currentArticle?.authorData?.email, currentUser?.email])

  useEffect(() => {
    articleReadStartRef.current = Date.now()
    return () => {
      const seconds = Math.floor((Date.now() - articleReadStartRef.current) / 1000)
      if (!currentArticle?.articleId || !currentUser?.email || seconds <= 0) return
      axiosInstance.post(`/user-api/article-reading/${currentArticle.articleId}`, { seconds }).catch(() => { })
    }
  }, [currentArticle?.articleId, currentUser?.email])

  useEffect(() => {
    if (editArticleStatus) {
      setReadingProgress(0)
      return
    }

    const onScroll = () => {
      const doc = document.documentElement
      const maxScrollable = doc.scrollHeight - doc.clientHeight
      if (maxScrollable <= 0) {
        setReadingProgress(0)
        return
      }
      const progress = Math.min(100, Math.max(0, (doc.scrollTop / maxScrollable) * 100))
      setReadingProgress(Number(progress.toFixed(1)))
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [editArticleStatus, currentArticle?.articleId])

  useEffect(() => {
    if (!currentArticle) return
    document.title = `${currentArticle.title} | Neon Journal`
    const description = stripHtml(currentArticle.content || '').slice(0, 150)
    const upsertMeta = (key, value, by = 'name') => {
      let node = document.querySelector(`meta[${by}="${key}"]`)
      if (!node) {
        node = document.createElement('meta')
        node.setAttribute(by, key)
        document.head.appendChild(node)
      }
      node.setAttribute('content', value)
    }
    upsertMeta('description', description, 'name')
    upsertMeta('og:title', currentArticle.title, 'property')
    upsertMeta('og:description', description, 'property')
  }, [currentArticle])

  useEffect(() => {
    if (!currentArticle?.articleId) return
    try {
      const key = 'recentlyViewedArticles'
      const existing = JSON.parse(localStorage.getItem(key) || '[]')
      const nextItem = {
        articleId: currentArticle.articleId,
        title: currentArticle.title,
        category: currentArticle.category,
        coverImageUrl: currentArticle.coverImageUrl,
        dateOfCreation: currentArticle.dateOfCreation,
        likes: currentArticle.likes || [],
        comments: currentArticle.comments || [],
        authorData: currentArticle.authorData || {}
      }
      const withoutDup = Array.isArray(existing)
        ? existing.filter((item) => String(item?.articleId) !== String(currentArticle.articleId))
        : []
      const merged = [nextItem, ...withoutDup].slice(0, 8)
      localStorage.setItem(key, JSON.stringify(merged))
    } catch {
      // no-op: keep article screen resilient if localStorage is unavailable
    }
  }, [currentArticle?.articleId, currentArticle?.title, currentArticle?.category, currentArticle?.coverImageUrl, currentArticle?.dateOfCreation, currentArticle?.authorData, currentArticle?.likes, currentArticle?.comments])

  const currentIndex = useMemo(() => {
    const activeId = currentArticle?.articleId || articleIdFromUrl
    if (!activeId || articleList.length === 0) return -1
    return articleList.findIndex((article) => String(article.articleId) === String(activeId))
  }, [articleList, currentArticle, articleIdFromUrl])

  const previousArticle = currentIndex > 0 ? articleList[currentIndex - 1] : null
  const nextArticle = currentIndex >= 0 && currentIndex < articleList.length - 1 ? articleList[currentIndex + 1] : null
  const categoryOptions = useMemo(() => {
    const defaults = ['Programming', 'AI&ML', 'Database']
    const fromArticles = articleList
      .map((article) => String(article.category || '').trim())
      .filter(Boolean)
    return [...new Set([...defaults, ...fromArticles])]
  }, [articleList])

  const estimatedReadMinutes = useMemo(() => {
    const words = stripHtml(currentArticle?.content || '').split(/\s+/).filter(Boolean).length
    return Math.max(1, Math.ceil(words / 200))
  }, [currentArticle?.content])

  const articleInsights = useMemo(() => {
    const likes = currentArticle?.likes?.length || 0
    const dislikes = currentArticle?.dislikes?.length || 0
    const comments = currentArticle?.comments?.length || 0
    const views = currentArticle?.views || 0
    return {
      likes,
      dislikes,
      comments,
      views,
      score: likes - dislikes + comments
    }
  }, [currentArticle])

  const tocItems = useMemo(() => {
    const html = currentArticle?.content || ''
    const matches = [...html.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)]
    return matches.map((m, idx) => ({ id: `toc-${idx}`, title: stripHtml(m[1]) })).filter((item) => item.title)
  }, [currentArticle?.content])

  const visibleComments = useMemo(() => {
    const comments = currentArticle?.comments || []
    return currentUser?.role === 'admin'
      ? comments
      : comments.filter((comment) => !comment.isHidden)
  }, [currentArticle?.comments, currentUser?.role])

  const sortedComments = useMemo(() => {
    const items = [...visibleComments]
    if (commentSort === 'liked') {
      return items.sort((a, b) => {
        const likeDiff = (b.likes?.length || 0) - (a.likes?.length || 0)
        if (likeDiff !== 0) return likeDiff
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      })
    }
    return items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
  }, [visibleComments, commentSort])

  const renderedArticleHtml = useMemo(() => {
    let counter = 0
    const contentWithTocIds = String(currentArticle?.content || '').replace(/<h([1-3])([^>]*)>(.*?)<\/h[1-3]>/gi, (full, level, attrs, inner) => {
      const id = `toc-${counter++}`
      return `<h${level}${attrs} id="${id}">${inner}</h${level}>`
    })
    return DOMPurify.sanitize(contentWithTocIds)
  }, [currentArticle?.content])

  const baseArticlePath = useMemo(() => {
    if (!currentUser?.email) return ''
    if (currentUser.role === 'author') return `/author-profile/${currentUser.email}/articles`
    if (currentUser.role === 'admin') return `/admin-profile/${currentUser.email}/articles`
    return `/user-profile/${currentUser.email}/articles`
  }, [currentUser])
  const currentUserEmail = String(currentUser?.email || '').toLowerCase()
  const currentUserName = String(currentUser?.firstName || '').trim().toLowerCase()

  function canManageComment(commentObj) {
    if (!commentObj) return false
    return (
      String(commentObj.commenterEmail || '').toLowerCase() === currentUserEmail
      || (!commentObj.commenterEmail && String(commentObj.nameOfUser || '').trim().toLowerCase() === currentUserName)
      || currentUser?.role === 'admin'
    )
  }

  function canManageReply(replyObj) {
    if (!replyObj) return false
    return (
      String(replyObj.replierEmail || '').toLowerCase() === currentUserEmail
      || (!replyObj.replierEmail && String(replyObj.nameOfUser || '').trim().toLowerCase() === currentUserName)
      || currentUser?.role === 'admin'
    )
  }

  function goToAdjacentArticle(targetArticle) {
    if (!targetArticle || !baseArticlePath) return
    navigate(`${baseArticlePath}/${targetArticle.articleId}`, { state: targetArticle })
  }

  function enableEdit() {
    setEditArticleStatus(true)
    setEditContent(currentArticle?.content || '')
    setEditCategory(currentArticle?.category || '')
    setEditCoverImageUrl(currentArticle?.coverImageUrl || '')
  }

  const editCategorySuggestions = useMemo(() => {
    const query = editCategory.trim().toLowerCase()
    if (!query) return []
    return categoryOptions
      .filter((category) => category.toLowerCase().includes(query))
      .slice(0, 6)
  }, [editCategory, categoryOptions])

  async function uploadEditCoverImage(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('image', file)

    try {
      setIsUploadingCover(true)
      setError('')
      const res = await axiosInstance.post('/author-api/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      if (res.data?.message === 'image uploaded') {
        setEditCoverImageUrl(res.data.payload.url || '')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Image upload failed'
      setError(msg)
    } finally {
      setIsUploadingCover(false)
    }
  }

  async function onSave(modifiedArticle) {
    const contentToSave = normalizeRichHtml(editContent)
    if (!stripHtml(contentToSave)) {
      setError('Content is required')
      return
    }

    const articleAfterChanges = { ...currentArticle, ...modifiedArticle, content: contentToSave }
    articleAfterChanges.category = String(editCategory || '').trim()
    articleAfterChanges.coverImageUrl = editCoverImageUrl
    delete articleAfterChanges._id
    delete articleAfterChanges.__v
    delete articleAfterChanges.rankingScore
    delete articleAfterChanges.totalReadTimeSeconds
    delete articleAfterChanges.views
    if (articleAfterChanges.authorData?._id) {
      const { _id, ...authorDataWithoutId } = articleAfterChanges.authorData
      articleAfterChanges.authorData = authorDataWithoutId
    }
    delete articleAfterChanges.comment
    const currentDate = new Date()
    articleAfterChanges.dateOfModification = formatDateTime(currentDate)
    if (!articleAfterChanges.category) {
      setError('Category is required')
      return
    }

    try {
      setIsSaving(true)
      setError('')
      const res = await axiosInstance.put(`/author-api/article/${articleAfterChanges.articleId}`, articleAfterChanges)

      if (res.status === 200 && res.data?.Payload) {
        setEditArticleStatus(false)
        setCurrentArticle(res.data.Payload)
        setEditContent(res.data.Payload.content || '')
        setEditCoverImageUrl(res.data.Payload.coverImageUrl || '')
        const basePath = currentUser?.role === 'admin'
          ? `/admin-profile/${currentUser.email}/articles/${articleAfterChanges.articleId}`
          : `/author-profile/${currentUser.email}/articles/${articleAfterChanges.articleId}`
        navigate(basePath, { state: res.data.Payload, replace: true })
      } else {
        setError(res.data?.message || 'Unable to save article')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to save article'
      setError(msg)
    } finally {
      setIsSaving(false)
    }
  }

  async function addComment(commentObj) {
    const text = String(commentObj.comment || '').trim()
    if (!text) {
      setError('Comment cannot be empty')
      return
    }

    commentObj.nameOfUser = currentUser.firstName
    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/comment/${currentArticle.articleId}`, commentObj)
      if (res.data.message?.toLowerCase() === 'comment added') {
        setCommentStatus('Comment added')
        setCurrentArticle(res.data.payload)
        reset({ comment: '' })
      } else {
        setError(res.data.message || 'Unable to add comment')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to add comment'
      setError(msg)
    }
  }

  async function addReply(commentId) {
    const replyText = String(replyByComment[commentId] || '').trim()
    if (!replyText) {
      setError('Reply cannot be empty')
      return
    }

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/reply/${currentArticle.articleId}/${commentId}`, {
        nameOfUser: currentUser?.firstName || 'User',
        reply: replyText
      })
      if (res.data?.message === 'Reply added') {
        setCurrentArticle(res.data.payload)
        setReplyByComment((prev) => ({ ...prev, [commentId]: '' }))
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to add reply'
      setError(msg)
    }
  }

  async function deleteComment(commentId) {
    const ok = window.confirm('Are you sure you want to delete this comment? This action cannot be undone.')
    if (!ok) return

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/comment/${currentArticle.articleId}/${commentId}/delete`)
      if (res.data?.message === 'Comment deleted') {
        setCurrentArticle(res.data.payload)
        setCommentStatus('Comment deleted')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to delete comment'
      setError(msg)
    }
  }

  function startEditComment(commentObj) {
    setEditingCommentId(String(commentObj?._id || ''))
    setEditCommentText(String(commentObj?.comment || ''))
    setError('')
  }

  function cancelEditComment() {
    setEditingCommentId('')
    setEditCommentText('')
  }

  async function saveEditedComment(commentId) {
    const updatedComment = String(editCommentText || '').trim()
    if (!updatedComment) {
      setError('Comment cannot be empty')
      return
    }

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/comment/${currentArticle.articleId}/${commentId}/edit`, {
        comment: updatedComment
      })
      if (res.data?.payload) {
        setCurrentArticle(res.data.payload)
        setCommentStatus('Comment updated')
        cancelEditComment()
      } else {
        setError(res.data?.message || 'Unable to edit comment')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to edit comment'
      setError(msg)
    }
  }

  async function addReplyToReply(commentId, replyId) {
    const replyText = String(replyByReply[replyId] || '').trim()
    if (!replyText) {
      setError('Reply cannot be empty')
      return
    }

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/reply-to-reply/${currentArticle.articleId}/${commentId}/${replyId}`, {
        nameOfUser: currentUser?.firstName || 'User',
        reply: replyText
      })
      if (res.data?.message === 'Reply added') {
        setCurrentArticle(res.data.payload)
        setReplyByReply((prev) => ({ ...prev, [replyId]: '' }))
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to add reply'
      setError(msg)
    }
  }

  async function deleteReply(commentId, replyId) {
    const ok = window.confirm('Are you sure you want to delete this reply? This action cannot be undone.')
    if (!ok) return

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/reply/${currentArticle.articleId}/${commentId}/${replyId}/delete`)
      if (res.data?.message === 'Reply deleted') {
        setCurrentArticle(res.data.payload)
        setCommentStatus('Reply deleted')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to delete reply'
      setError(msg)
    }
  }

  function startEditReply(replyObj) {
    setEditingReplyId(String(replyObj?._id || ''))
    setEditReplyText(String(replyObj?.reply || ''))
    setError('')
  }

  function cancelEditReply() {
    setEditingReplyId('')
    setEditReplyText('')
  }

  async function saveEditedReply(commentId, replyId) {
    const updatedReply = String(editReplyText || '').trim()
    if (!updatedReply) {
      setError('Reply cannot be empty')
      return
    }

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/reply/${currentArticle.articleId}/${commentId}/${replyId}/edit`, {
        reply: updatedReply
      })
      if (res.data?.payload) {
        setCurrentArticle(res.data.payload)
        setCommentStatus('Reply updated')
        cancelEditReply()
      } else {
        setError(res.data?.message || 'Unable to edit reply')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to edit reply'
      setError(msg)
    }
  }

  async function deleteArticle() {
    const modifiedArticle = { ...currentArticle, isArticleActive: false }
    try {
      setError('')
      const res = await axiosInstance.put(`/author-api/articles/${currentArticle.articleId}`, modifiedArticle)
      if (res.data.message === 'article deleted or restored') {
        setCurrentArticle(res.data.Payload)
      } else {
        setError(res.data.message || 'Unable to update article status')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update article status'
      setError(msg)
    }
  }

  async function restoreArticle() {
    const modifiedArticle = { ...currentArticle, isArticleActive: true }
    try {
      setError('')
      const res = await axiosInstance.put(`/author-api/articles/${currentArticle.articleId}`, modifiedArticle)
      if (res.data.message === 'article deleted or restored') {
        setCurrentArticle(res.data.Payload)
      } else {
        setError(res.data.message || 'Unable to update article status')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update article status'
      setError(msg)
    }
  }

  async function reactToArticle(action) {
    const userEmail = currentUser?.email
    if (!userEmail) {
      setError('Please sign in again to react to articles')
      return
    }
    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/article-reaction/${currentArticle.articleId}`, {
        email: userEmail,
        action
      })
      if (res.data?.payload) {
        setCurrentArticle(res.data.payload)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update reaction'
      setError(msg)
    }
  }

  async function reactToComment(commentId, action) {
    const userEmail = currentUser?.email
    if (!userEmail) {
      setError('Please sign in again to react to comments')
      return
    }
    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/comment-reaction/${currentArticle.articleId}/${commentId}`, {
        email: userEmail,
        action
      })
      if (res.data?.payload) {
        setCurrentArticle(res.data.payload)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update reaction'
      setError(msg)
    }
  }

  async function reactToReply(commentId, replyId, action) {
    const userEmail = currentUser?.email
    if (!userEmail) {
      setError('Please sign in again to react to replies')
      return
    }
    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/reply-reaction/${currentArticle.articleId}/${commentId}/${replyId}`, {
        email: userEmail,
        action
      })
      if (res.data?.payload) {
        setCurrentArticle(res.data.payload)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update reaction'
      setError(msg)
    }
  }

  async function toggleBookmark() {
    if (!currentUser?.email) {
      setError('Please sign in to bookmark')
      return
    }

    try {
      setError('')
      const res = await axiosInstance.put(`/user-api/bookmark/${currentArticle.articleId}`)
      if (res.data?.message === 'Bookmark updated') {
        const ids = new Set((res.data.payload || []).map((id) => String(id)))
        setBookmarkedIds(ids)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update bookmark'
      setError(msg)
    }
  }

  async function reportContent(type, commentId = '') {
    const reason = window.prompt(`Report ${type}. Enter reason:`)
    if (!reason || !reason.trim()) return

    try {
      setError('')
      const res = await axiosInstance.post('/user-api/report', {
        type,
        articleId: currentArticle.articleId,
        commentId,
        reason: reason.trim()
      })
      if (res.data?.message === 'Report submitted') {
        setCommentStatus('Report submitted for admin review')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to submit report'
      setError(msg)
    }
  }

  async function toggleFollowAuthor() {
    if (!currentArticle?.authorData?.email) return
    try {
      setError('')
      const res = await axiosInstance.put(
        `/user-api/follow/${encodeURIComponent(currentArticle.authorData.email)}`
      )
      if (res.data?.message === 'follow updated') {
        setAuthorStats((prev) => ({
          ...(prev || {}),
          followersCount: res.data.payload.followersCount,
          isFollowing: res.data.payload.isFollowing
        }))
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update follow status'
      setError(msg)
    }
  }

  async function toggleCommentVisibility(commentObj) {
    try {
      setError('')
      const res = await axiosInstance.put(
        `/admin-api/comments/${currentArticle.articleId}/${commentObj._id}/hide`,
        { hidden: !commentObj.isHidden }
      )
      if (res.data?.message === 'comment moderation updated') {
        setCurrentArticle(res.data.payload)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to moderate comment'
      setError(msg)
    }
  }

  async function shareArticle() {
    const url = window.location.href
    const title = currentArticle?.title || 'Article'
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
      } else {
        await navigator.clipboard.writeText(url)
        setCommentStatus('Article link copied to clipboard')
      }
    } catch {
      // ignore cancel
    }
  }

  function increaseFontSize() {
    setFontScale((prev) => Math.min(1.35, Number((prev + 0.05).toFixed(2))))
  }

  function decreaseFontSize() {
    setFontScale((prev) => Math.max(0.9, Number((prev - 0.05).toFixed(2))))
  }

  function resetFontSize() {
    setFontScale(1)
  }

  function printArticle() {
    window.print()
  }

  async function copyArticleLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCommentStatus('Article link copied')
      setError('')
    } catch {
      setError('Unable to copy link')
    }
  }

  function renderReplies(commentId, replies = [], depth = 0) {
    if (!Array.isArray(replies) || replies.length === 0) return null
    return (
      <div className="reply-shell mt-3" style={{ marginLeft: `${Math.min(depth * 16, 48)}px` }}>
        {replies.map((replyItem) => (
          <div className="reply-item mb-3 bg-light rounded-3 p-3 shadow-sm border border-light" key={replyItem._id || `${replyItem.nameOfUser}-${replyItem.createdAt}`}>
            <div className="d-flex align-items-center mb-2">
              <div className="rounded-circle bg-secondary bg-opacity-10 d-flex justify-content-center align-items-center text-secondary fw-bold me-2" style={{ width: '28px', height: '28px', fontSize: '0.8rem' }}>
                {String(replyItem?.nameOfUser || 'U').charAt(0).toUpperCase()}
              </div>
              <span className="fw-bold small">{replyItem.nameOfUser}</span>
              <small className="text-muted ms-2">
                {formatRelativeTime(replyItem.createdAt)}
                {replyItem.editedAt ? ' (edited)' : ''}
              </small>
            </div>
            {editingReplyId === String(replyItem._id || '') ? (
              <div className="d-flex gap-2 flex-wrap mb-2">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={editReplyText}
                  onChange={(e) => setEditReplyText(e.target.value)}
                  placeholder="Edit reply"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-pill fw-bold"
                  onClick={() => saveEditedReply(commentId, replyItem._id)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-pill fw-bold"
                  onClick={cancelEditReply}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <p className="mb-2 small text-body">{replyItem.reply}</p>
            )}
            {!replyItem.isDeleted && (
              <div className="d-flex gap-2 flex-wrap mb-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-pill d-flex align-items-center gap-2 fw-bold"
                  onClick={() => reactToReply(commentId, replyItem._id, 'like')}
                >
                  <FaThumbsUp className={replyItem.likes?.includes(currentUser?.email) ? "text-primary" : ""} /> {replyItem.likes?.length || 0}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-pill d-flex align-items-center gap-2 fw-bold"
                  onClick={() => reactToReply(commentId, replyItem._id, 'dislike')}
                >
                  <FaThumbsDown className={replyItem.dislikes?.includes(currentUser?.email) ? "text-danger" : ""} /> {replyItem.dislikes?.length || 0}
                </button>
                {canManageReply(replyItem) && (
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm rounded-pill fw-bold"
                    onClick={() => startEditReply(replyItem)}
                  >
                    Edit Reply
                  </button>
                )}
                {canManageReply(replyItem) && (
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm rounded-pill fw-bold"
                    onClick={() => deleteReply(commentId, replyItem._id)}
                  >
                    Delete Reply
                  </button>
                )}
              </div>
            )}
            {canComment && !replyItem.isDeleted && (
              <div className="reply-form mt-2 d-flex gap-2 align-items-start">
                <input
                  type="text"
                  className="form-control form-control-sm rounded-pill bg-light border-0 px-3 shadow-sm py-2"
                  placeholder="Reply to this reply..."
                  value={replyByReply[replyItem._id] || ''}
                  onChange={(e) => setReplyByReply((prev) => ({ ...prev, [replyItem._id]: e.target.value }))}
                />
                <button type="button" className="btn btn-primary btn-sm rounded-pill fw-bold px-3 py-2 shadow-sm" onClick={() => addReplyToReply(commentId, replyItem._id)}>
                  Reply
                </button>
              </div>
            )}
            {renderReplies(commentId, replyItem.replies || [], depth + 1)}
          </div>
        ))}
      </div>
    )
  }

  if (isArticleLoading && !currentArticle) {
    return (
      <div className='container'>
        <p className='fs-5'>Loading article...</p>
      </div>
    )
  }

  if (!currentArticle) {
    return (
      <div className='container'>
        <p className='text-danger fs-4'>Article data is unavailable. Go back to the articles list and open it again.</p>
      </div>
    )
  }

  return (
    <div className='container article-view-shell'>
      {editArticleStatus === false ? (
        <>
          <div className="reading-progress-track" aria-hidden="true">
            <div className="reading-progress-value" style={{ width: `${readingProgress}%` }} />
          </div>
          <div className="article-nav-wrap">
            <button
              type="button"
              className="article-nav-btn"
              onClick={() => goToAdjacentArticle(previousArticle)}
              disabled={!previousArticle}
              aria-label="Previous article"
            >
              <FaArrowLeft />
            </button>
            <button
              type="button"
              className="article-nav-btn"
              onClick={() => goToAdjacentArticle(nextArticle)}
              disabled={!nextArticle}
              aria-label="Next article"
            >
              <FaArrowRight />
            </button>
          </div>
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
            <div className="w-100 p-5 rounded-4 border-0 shadow-sm position-relative overflow-hidden" style={{ background: "var(--surface)", backdropFilter: "blur(10px)" }}>
              <div className="d-flex flex-column mb-4">
                <span className="badge bg-primary bg-opacity-10 text-primary mb-3 align-self-start fw-bold rounded-pill px-3 py-2 text-uppercase" style={{ letterSpacing: "0.1em" }}>{currentArticle.category || 'General'}</span>
                <h1 className="display-4 fw-bolder mb-3" style={{ lineHeight: "1.2" }}>{currentArticle.title}</h1>
                <div className="d-flex align-items-center gap-4 text-muted small fw-semibold">
                  <span><FaRegCalendarAlt className="me-2" /> {formatDateForDisplay(currentArticle.dateOfCreation)}</span>
                  <span><FaRegClock className="me-2" /> {estimatedReadMinutes} min read</span>
                </div>
              </div>
              <hr className="text-muted opacity-25" />
              <div className="article-insight-row">
                <div className="article-insight-chip">
                  <span>Views</span>
                  <strong>{articleInsights.views}</strong>
                </div>
                <div className="article-insight-chip">
                  <span>Comments</span>
                  <strong>{articleInsights.comments}</strong>
                </div>
                <div className="article-insight-chip">
                  <span>Score</span>
                  <strong>{articleInsights.score}</strong>
                </div>
              </div>
              <div className="d-flex justify-content-between align-items-center flex-wrap pt-2">
                <div className="d-flex align-items-center gap-3">
                  <img src={resolveMediaUrl(currentArticle.authorData.profileImageUrl)} width='50px' height='50px' className='rounded-circle object-fit-cover shadow-sm border' alt="" />
                  <div className="d-flex flex-column">
                    <span className="fw-bold fs-5">{currentArticle.authorData.nameOfAuthor}</span>
                    {authorStats && (
                      <span className="text-muted small">{authorStats.followersCount} followers</span>
                    )}
                  </div>
                  {currentUser?.email?.toLowerCase() !== currentArticle.authorData?.email?.toLowerCase() && (
                    <button type="button" className="btn btn-outline-primary btn-sm rounded-pill px-3 ms-3 fw-bold" onClick={toggleFollowAuthor}>
                      {authorStats?.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
                {canModifyArticle && (
                  <div className="d-flex article-actions gap-2 mt-3 mt-md-0">
                    <button className="btn btn-light rounded-pill shadow-sm border px-4 fw-bold" onClick={enableEdit}>
                      <FaEdit className="me-2" /> Edit
                    </button>
                    {currentArticle.isArticleActive === true ? (
                      <button className="btn btn-danger rounded-pill shadow-sm px-4 fw-bold" onClick={deleteArticle}>
                        <MdDelete className="me-2" /> Disable
                      </button>
                    ) : (
                      <button className="btn btn-warning rounded-pill shadow-sm px-4 fw-bold" onClick={restoreArticle}>
                        <MdRestore className="me-2" /> Restore
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="d-flex flex-wrap gap-3 mb-5 py-3 border-top border-bottom border-light align-items-center">
            <button type="button" className="btn btn-light rounded-pill px-4 fw-bold d-flex align-items-center shadow-sm border" onClick={() => reactToArticle('like')}>
              <FaThumbsUp className={`me-2 ${currentArticle.likes?.includes(currentUser?.email) ? 'text-primary' : 'text-muted'}`} /> {currentArticle.likes?.length || 0}
            </button>
            <button type="button" className="btn btn-light rounded-pill px-4 fw-bold d-flex align-items-center shadow-sm border" onClick={() => reactToArticle('dislike')}>
              <FaThumbsDown className={`me-2 ${currentArticle.dislikes?.includes(currentUser?.email) ? 'text-danger' : 'text-muted'}`} /> {currentArticle.dislikes?.length || 0}
            </button>
            <div className="vr mx-2 opacity-25"></div>
            <button type="button" className="btn btn-light rounded-pill px-4 fw-bold d-flex align-items-center shadow-sm border" onClick={toggleBookmark}>
              {isBookmarked ? <FaBookmark className="text-warning me-2" /> : <FaRegBookmark className="text-muted me-2" />} {isBookmarked ? 'Saved' : 'Save'}
            </button>
            <button type="button" className="btn btn-light rounded-pill px-4 fw-bold d-flex align-items-center shadow-sm border ms-auto" onClick={shareArticle}>
              <FaShareAlt className="text-muted me-2" /> Share
            </button>
            <button type="button" className="btn btn-light rounded-pill px-4 fw-bold d-flex align-items-center shadow-sm border" onClick={() => reportContent('article')}>
              <FaFlag className="text-danger me-2" /> Report
            </button>
          </div>

          <div className="reader-tools">
            <button type="button" className="reader-tool-btn" onClick={decreaseFontSize} aria-label="Decrease font size">
              <FaMinus />
            </button>
            <button type="button" className="reader-tool-btn" onClick={increaseFontSize} aria-label="Increase font size">
              <FaPlus />
            </button>
            <button type="button" className="reader-tool-btn" onClick={resetFontSize}>
              A
            </button>
            <button type="button" className="reader-tool-btn" onClick={copyArticleLink} aria-label="Copy article link">
              <FaLink />
            </button>
            <button type="button" className="reader-tool-btn" onClick={printArticle} aria-label="Print article">
              <FaPrint />
            </button>
          </div>

          <div className="d-flex flex-wrap gap-3 mb-3 align-items-start">
            <p className="meta-text mb-0">Estimated read: {estimatedReadMinutes} min</p>
            {(currentArticle.tags || []).slice(0, 6).map((tag) => (
              <Link key={tag} className="status-chip" to={`/tags/${encodeURIComponent(tag)}`}>#{tag}</Link>
            ))}
            {tocItems.length > 0 && (
              <div className="toc-box">
                <p className="mb-1"><strong>Table of contents</strong></p>
                {tocItems.map((item) => (
                  <button key={item.id} type="button" className="toc-link" onClick={() => {
                    const target = document.getElementById(item.id)
                    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}>
                    {item.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentArticle.coverImageUrl && (
            <img src={resolveMediaUrl(currentArticle.coverImageUrl)} className="article-cover mb-3" alt="Article cover" />
          )}
          <article
            className="lead mt-3 article-content rich-content"
            style={{ fontSize: `${fontScale}em` }}
            dangerouslySetInnerHTML={{ __html: renderedArticleHtml }}
          />

          <div>
            <div className="comments my-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <h4 className="mb-0">Community responses</h4>
                <div className="d-flex align-items-center gap-2">
                  <label htmlFor="comment-sort" className="small text-muted fw-semibold mb-0">Sort</label>
                  <select
                    id="comment-sort"
                    className="form-select form-select-sm"
                    value={commentSort}
                    onChange={(e) => setCommentSort(e.target.value)}
                    style={{ minWidth: '170px' }}
                  >
                    <option value="recent">Most recent</option>
                    <option value="liked">Most liked</option>
                  </select>
                </div>
              </div>
              {sortedComments.length === 0 ? <p className='display-6'>No comments yet..</p> : sortedComments.map((commentObj) => {
                    return (
                      <div key={commentObj._id} className="comment-block p-4 mb-4 rounded-4 shadow-sm border position-relative" style={{ background: "var(--surface)" }}>
                        <div className="d-flex align-items-center mb-3">
                          <div className="rounded-circle bg-primary bg-opacity-10 d-flex justify-content-center align-items-center text-primary fw-bold me-3 shadow-sm" style={{ width: '40px', height: '40px', fontSize: '1rem' }}>
                            {String(commentObj?.nameOfUser || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="d-flex flex-column">
                            <span className="fw-bold">{commentObj?.nameOfUser}</span>
                            <small className="text-muted">
                              Comment {formatRelativeTime(commentObj?.createdAt)}
                              {commentObj?.editedAt ? ' (edited)' : ''}
                            </small>
                          </div>
                        </div>

                        {editingCommentId === String(commentObj._id || '') ? (
                          <div className="d-flex gap-2 flex-wrap mb-3">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              value={editCommentText}
                              onChange={(e) => setEditCommentText(e.target.value)}
                              placeholder="Edit comment"
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm rounded-pill fw-bold"
                              onClick={() => saveEditedComment(commentObj._id)}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill fw-bold"
                              onClick={cancelEditComment}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <p className="comment-text text-body lh-base mb-3" style={{ fontSize: "0.95rem" }}>{commentObj?.comment}</p>
                        )}
                        {commentObj.isHidden && <p className="text-warning mb-3 fw-bold bg-warning bg-opacity-10 p-2 rounded-2 d-inline-block"><small>Hidden by admin</small></p>}

                        {!commentObj.isDeleted && (
                          <div className="d-flex gap-2 flex-wrap mb-2">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill d-flex align-items-center gap-2 fw-bold"
                              onClick={() => reactToComment(commentObj._id, 'like')}
                            >
                              <FaThumbsUp className={commentObj.likes?.includes(currentUser?.email) ? "text-primary" : ""} /> {commentObj.likes?.length || 0}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill d-flex align-items-center gap-2 fw-bold"
                              onClick={() => reactToComment(commentObj._id, 'dislike')}
                            >
                              <FaThumbsDown className={commentObj.dislikes?.includes(currentUser?.email) ? "text-danger" : ""} /> {commentObj.dislikes?.length || 0}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill d-flex align-items-center gap-2 fw-bold"
                              onClick={() => reportContent('comment', commentObj._id)}
                            >
                              <FaFlag className="text-danger" /> Report
                            </button>
                            {canManageComment(commentObj) && (
                              <button
                                type="button"
                                className="btn btn-outline-primary btn-sm rounded-pill fw-bold"
                                onClick={() => startEditComment(commentObj)}
                              >
                                Edit Comment
                              </button>
                            )}
                            {canManageComment(commentObj) && (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm rounded-pill fw-bold"
                                onClick={() => deleteComment(commentObj._id)}
                              >
                                Delete Comment
                              </button>
                            )}
                            {currentUser?.role === 'admin' && (
                              <button
                                type="button"
                                className="btn btn-outline-warning btn-sm rounded-pill fw-bold ms-auto"
                                onClick={() => toggleCommentVisibility(commentObj)}
                              >
                                {commentObj.isHidden ? 'Unhide' : 'Hide'} Comment
                              </button>
                            )}
                          </div>
                        )}

                        {renderReplies(commentObj._id, commentObj.replies || [], 0)}

                        {canComment && !commentObj.isDeleted && (
                          <div className="reply-form mt-3 d-flex gap-2 align-items-start">
                            <input
                              type="text"
                              className="form-control form-control-sm rounded-pill bg-light border-0 px-3 shadow-sm py-2"
                              placeholder="Write a reply..."
                              value={replyByComment[commentObj._id] || ''}
                              onChange={(e) => setReplyByComment((prev) => ({ ...prev, [commentObj._id]: e.target.value }))}
                            />
                            <button type="button" className="btn btn-primary btn-sm rounded-pill fw-bold px-3 py-2 shadow-sm" onClick={() => addReply(commentObj._id)}>
                              Reply
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
            </div>
          </div>
          {error.length !== 0 && <p className='text-danger fs-5'>{error}</p>}
          <h6 className="text-success">{commentStatus}</h6>
          {canComment && (
            <form onSubmit={handleSubmit(addComment)} className="comment-form" >
              <input type="text"  {...register('comment')} className="form-control mb-4 rounded-pill py-3 px-4 shadow-sm" placeholder="Write your response..." />
              <button className="btn btn-primary rounded-pill px-4 py-2 fw-bold shadow-sm">Add a comment</button>
            </form>
          )}
        </>
      ) : (
        <form onSubmit={handleSubmit(onSave)} className="editor-shell">
          {error.length !== 0 && <p className='text-danger fs-5 mb-3'>{error}</p>}
          <div className="mb-4">
            <label htmlFor="title" className="form-label">Title</label>
            <input
              type="text"
              className="form-control"
              id="title"
              defaultValue={currentArticle.title}
              {...register('title')}
            />
          </div>

          <div className="mb-4">
            <label htmlFor="category" className="form-label">Category</label>
            <input
              type="text"
              id="category"
              className="form-control"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              placeholder="Type or select category"
            />
            {editCategorySuggestions.length > 0 && (
              <div className="category-suggestions mt-2">
                {editCategorySuggestions.map((category) => (
                  <button
                    type="button"
                    key={category}
                    className="category-suggestion-item"
                    onClick={() => setEditCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mb-4">
            <label htmlFor="content" className="form-label">Content</label>
            <RichTextEditor
              value={editContent}
              onChange={setEditContent}
              placeholder="Update your article..."
            />
          </div>

          <div className="mb-4">
            <label htmlFor="editCoverImage" className="form-label">Cover image</label>
            <input
              id="editCoverImage"
              type="file"
              accept="image/*"
              className="form-control"
              onChange={uploadEditCoverImage}
            />
            {isUploadingCover && <small className="text-muted">Uploading...</small>}
            {editCoverImageUrl && (
              <>
                <p className="mt-2 mb-0"><small>Uploaded: {editCoverImageUrl}</small></p>
                <img
                  src={resolveMediaUrl(editCoverImageUrl)}
                  alt="Cover preview"
                  className="mt-3 rounded"
                  style={{ maxHeight: '220px', objectFit: 'cover', width: '100%' }}
                />
              </>
            )}
          </div>

          <div className="text-end">
            <button type="submit" className="btn btn-success add-article-btn" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export default ArticleByID

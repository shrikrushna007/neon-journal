import { useState, useEffect, useCallback, useMemo, useContext } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FaRegBookmark, FaBookmark, FaThumbsDown, FaThumbsUp } from 'react-icons/fa'
import axiosInstance from '../../api/axiosInstance'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import { resolveMediaUrl } from '../../utils/media'

function stripHtml(input) {
  return String(input || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function getAuthorInitial(articleObj) {
  const name = String(articleObj?.authorData?.nameOfAuthor || 'A').trim()
  return name.charAt(0).toUpperCase()
}

function Articles() {
  const [allArticles, setAllArticles] = useState([])
  const [articles, setArticles] = useState([])
  const [allFollowingArticles, setAllFollowingArticles] = useState([])
  const [followingArticles, setFollowingArticles] = useState([])
  const [error, setError] = useState('')
  const [sortField, setSortField] = useState('default')
  const [sortDirection, setSortDirection] = useState('desc')
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set())
  const [activeFeed, setActiveFeed] = useState('all')
  const navigate = useNavigate()
  const { currentUser } = useContext(UserAuthorContextObj)

  const getPersonalizedFeed = useCallback(async () => {
    if (!currentUser?.email) return
    try {
      const res = await axiosInstance.get(`/user-api/feed/${encodeURIComponent(currentUser.email)}`)
      if (res.data?.message === 'personalized-feed') {
        const payload = res.data.payload || []
        setAllArticles(payload)
        setArticles(payload)
        setError('')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to fetch feed'
      setError(msg)
    }
  }, [currentUser])

  const getFollowingFeed = useCallback(async () => {
    if (!currentUser?.email) {
      setFollowingArticles([])
      return
    }

    try {
      const res = await axiosInstance.get(`/user-api/following-feed/${encodeURIComponent(currentUser.email)}`)
      if (res.data?.message === 'following-feed') {
        const payload = res.data.payload || []
        setAllFollowingArticles(payload)
        setFollowingArticles(payload)
      } else {
        setError(res.data?.message || 'Unable to load following feed')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load following feed'
      setError(msg)
      setFollowingArticles([])
    }
  }, [currentUser])

  const getBookmarks = useCallback(async () => {
    if (!currentUser?.email || !currentUser?.role) {
      setBookmarkedIds(new Set())
      return
    }

    try {
      const res = await axiosInstance.get(`/user-api/bookmarks/${encodeURIComponent(currentUser.email)}`)
      if (res.data?.message === 'bookmarks') {
        const ids = new Set((res.data.payload || []).map((article) => String(article.articleId)))
        setBookmarkedIds(ids)
      }
    } catch {
      setBookmarkedIds(new Set())
    }
  }, [currentUser])

  const searchArticles = useCallback(async () => {
    if (!currentUser?.email) return
    if (!searchTerm.trim() && !categoryFilter && !fromDate && !toDate) {
      await getPersonalizedFeed()
      return
    }

    try {
      const params = new URLSearchParams()
      if (searchTerm.trim()) params.set('q', searchTerm.trim())
      if (categoryFilter.trim()) params.set('category', categoryFilter.trim())
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)

      const res = await axiosInstance.get(`/user-api/search?${params.toString()}`)
      if (res.data?.message === 'search-results') {
        setArticles(res.data.payload || [])
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Search failed'
      setError(msg)
    }
  }, [currentUser, searchTerm, categoryFilter, fromDate, toDate, getPersonalizedFeed])

  function gotoArticleById(articleObj) {
    navigate(`${articleObj.articleId}`, { state: articleObj })
  }

  async function reactToArticle(articleId, action) {
    const userEmail = currentUser?.email
    if (!userEmail) {
      setError('Please sign in again to react to articles')
      return
    }
    try {
      const res = await axiosInstance.put(`/user-api/article-reaction/${articleId}`, {
        email: userEmail,
        action
      })
      const updatedArticle = res.data?.payload
      if (updatedArticle) {
        setAllArticles((prev) => prev.map((article) => (article.articleId === articleId ? updatedArticle : article)))
        setArticles((prev) => prev.map((article) => (article.articleId === articleId ? updatedArticle : article)))
        setAllFollowingArticles((prev) => prev.map((article) => (article.articleId === articleId ? updatedArticle : article)))
        setFollowingArticles((prev) => prev.map((article) => (article.articleId === articleId ? updatedArticle : article)))
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update reaction'
      setError(msg)
    }
  }

  async function toggleBookmark(articleId) {
    if (!currentUser?.email) {
      setError('Please sign in again to use bookmarks')
      return
    }

    try {
      const res = await axiosInstance.put(`/user-api/bookmark/${articleId}`)
      if (res.data?.message === 'Bookmark updated') {
        const updated = new Set((res.data.payload || []).map((id) => String(id)))
        setBookmarkedIds(updated)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update bookmark'
      setError(msg)
    }
  }

  function resetFilters() {
    setSearchTerm('')
    setCategoryFilter('')
    setFromDate('')
    setToDate('')
    setSortField('default')
    setSortDirection('desc')
    setError('')
  }

  useEffect(() => {
    getPersonalizedFeed()
    getFollowingFeed()
    getBookmarks()
  }, [getPersonalizedFeed, getFollowingFeed, getBookmarks])

  useEffect(() => {
    const timer = setTimeout(() => {
      searchArticles()
    }, 350)
    return () => clearTimeout(timer)
  }, [searchArticles])

  const categories = useMemo(() => {
    const all = [...allArticles, ...allFollowingArticles]
      .map((a) => String(a.category || '').trim())
      .filter(Boolean)
    return [...new Set(all)].sort((a, b) => a.localeCompare(b))
  }, [allArticles, allFollowingArticles])

  const parseArticleDate = (value) => {
    if (!value) return 0

    const nativeTs = Date.parse(value)
    if (!Number.isNaN(nativeTs)) return nativeTs

    const match = String(value).match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(.*))?$/)
    if (!match) return 0

    const day = Number(match[1])
    const month = Number(match[2]) - 1
    const year = Number(match[3])
    const timePart = match[4] || '00:00:00'
    const normalized = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')} ${timePart}`
    const normalizedTs = Date.parse(normalized)
    return Number.isNaN(normalizedTs) ? 0 : normalizedTs
  }

  const sortClient = useCallback((list) => {
    const result = [...list]
    const isAsc = sortDirection === 'asc'
    const numericCompare = (a, b) => (isAsc ? a - b : b - a)
    const textCompare = (a, b) => (isAsc ? a.localeCompare(b) : b.localeCompare(a))

    switch (sortField) {
      case 'title':
        return result.sort((a, b) => textCompare(String(a.title || ''), String(b.title || '')))
      case 'author':
        return result.sort((a, b) => textCompare(String(a.authorData?.nameOfAuthor || ''), String(b.authorData?.nameOfAuthor || '')))
      case 'likes':
        return result.sort((a, b) => numericCompare((a.likes?.length || 0), (b.likes?.length || 0)))
      case 'comments':
        return result.sort((a, b) => numericCompare((a.comments?.length || 0), (b.comments?.length || 0)))
      case 'created':
        return result.sort((a, b) => numericCompare(parseArticleDate(a.dateOfCreation), parseArticleDate(b.dateOfCreation)))
      case 'updated':
        return result.sort((a, b) => numericCompare(parseArticleDate(a.dateOfModification), parseArticleDate(b.dateOfModification)))
      default:
        return result
    }
  }, [sortField, sortDirection])

  const sortedArticles = useMemo(() => sortClient(articles), [articles, sortClient])
  const sortedFollowingArticles = useMemo(() => sortClient(followingArticles), [followingArticles, sortClient])
  const activeList = activeFeed === 'all' ? sortedArticles : sortedFollowingArticles

  function renderTags(tags) {
    const safeTags = (tags || []).slice(0, 3)
    if (safeTags.length === 0) return null
    return (
      <div className="d-flex flex-wrap gap-2 mb-3">
        {safeTags.map((tag) => (
          <Link
            key={tag}
            className="status-chip"
            to={`/tags/${encodeURIComponent(tag)}`}
            onClick={(e) => e.stopPropagation()}
          >
            #{tag}
          </Link>
        ))}
      </div>
    )
  }

  function renderArticleCard(articleObj) {
    const isBookmarked = bookmarkedIds.has(String(articleObj.articleId))
    const authorImage = resolveMediaUrl(articleObj?.authorData?.profileImageUrl || '')
    const authorName = articleObj?.authorData?.nameOfAuthor || 'Author'
    const authorEmail = articleObj?.authorData?.email || ''
    return (
      <div className='col' key={articleObj.articleId}>
        <div
          className="card h-100 article-card"
          onClick={() => gotoArticleById(articleObj)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              gotoArticleById(articleObj)
            }
          }}
          role="button"
          tabIndex={0}
          aria-label={`Open article ${articleObj.title}`}
        >
          {articleObj.coverImageUrl && (
            <div className="article-card-media">
              <img
                src={resolveMediaUrl(articleObj.coverImageUrl)}
                className="card-img-top"
                alt={articleObj.title}
              />
            </div>
          )}
          <div className="card-body">
            <div className="article-author-row">
              <div className="article-author-main">
                {authorImage ? (
                  <img src={authorImage} width='42px' className='rounded-circle article-author-avatar' alt={authorName} />
                ) : (
                  <div className="article-author-fallback">
                    {getAuthorInitial(articleObj)}
                  </div>
                )}
                <div className="article-author-text">
                  <p className="article-author-name mb-0">{authorName}</p>
                  <small className="article-author-email">{authorEmail}</small>
                </div>
              </div>
              <span className="status-chip article-category-chip">
                {articleObj.category || 'General'}
              </span>
            </div>
            <div className="article-main-content">
              <h5 className='card-title mb-3 article-title-clamp'>{articleObj.title}</h5>
              <p className='card-text mb-3 article-excerpt-clamp'>
                {stripHtml(articleObj.content).slice(0, 150)}...
              </p>
            </div>
            {renderTags(articleObj.tags)}
            <div className="d-flex flex-wrap gap-2 mt-auto mb-1 article-actions-row">
              <button
                type="button"
                className="custom-btn article-action-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  reactToArticle(articleObj.articleId, 'like')
                }}
              >
                <FaThumbsUp /> {articleObj.likes?.length || 0}
              </button>
              <button
                type="button"
                className="custom-btn article-action-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  reactToArticle(articleObj.articleId, 'dislike')
                }}
              >
                <FaThumbsDown /> {articleObj.dislikes?.length || 0}
              </button>
              <button
                type="button"
                className="custom-btn article-action-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  toggleBookmark(articleObj.articleId)
                }}
                title={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
              >
                {isBookmarked ? <FaBookmark /> : <FaRegBookmark />} {isBookmarked ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>
          <div className="card-footer">
            <small className="text-body-secondary article-footer-text">
              Last updated on {articleObj.dateOfModification}
            </small>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='container'>
      <section className="articles-shell">
        {error.length !== 0 && <p className='display-6 text-center mt-4 text-danger'>{error}</p>}

        <div className="section-head">
          <p className="section-kicker">ARTICLE DISCOVERY</p>
          <h2 className="section-title">Personalized feed + Following feed</h2>
          <div className="articles-stats-row mt-2">
            <span className="status-chip">Personalized: {sortedArticles.length}</span>
            <span className="status-chip">Following: {sortedFollowingArticles.length}</span>
            <span className="status-chip">Categories: {categories.length}</span>
          </div>
          <div className="feed-toggle mt-3">
            <button
              type="button"
              className={`custom-btn ${activeFeed === 'all' ? 'feed-toggle-active' : ''}`}
              onClick={() => setActiveFeed('all')}
            >
              Personalized Feed
            </button>
            <button
              type="button"
              className={`custom-btn ${activeFeed === 'following' ? 'feed-toggle-active' : ''}`}
              onClick={() => setActiveFeed('following')}
            >
              Following Feed
            </button>
          </div>
          <div className="search-sort-row mt-3 article-filters-panel">
            <input
              type="search"
              className="form-control search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title/content/author..."
            />
            <select
              id="sortField"
              className="form-select sort-select"
              value={sortField}
              onChange={(e) => setSortField(e.target.value)}
            >
              <option value="default">Sort Criteria</option>
              <option value="title">Title</option>
              <option value="author">Author</option>
              <option value="likes">Likes</option>
              <option value="comments">Comments</option>
              <option value="created">Created Date</option>
              <option value="updated">Updated Date</option>
            </select>
            <select
              id="sortDirection"
              className="form-select sort-select"
              value={sortDirection}
              onChange={(e) => setSortDirection(e.target.value)}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
          <div className="search-sort-row mt-2 article-filters-panel">
            <select className="form-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <div className="d-flex gap-2">
              <input type="date" className="form-control" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              <input type="date" className="form-control" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              <button type="button" className="custom-btn" onClick={resetFilters}>
                Reset Filters
              </button>
            </div>
          </div>
        </div>

        {activeFeed === 'all' ? (
          <div className="feed-section mb-4">
            <h3 className="feed-section-title">Personalized feed</h3>
            <div className='row row-cols-1 row-cols-sm-2 row-cols-md-3 g-4 articles-grid'>
              {sortedArticles.map((articleObj) => renderArticleCard(articleObj))}
              {sortedArticles.length === 0 && (
                <div className="col-12">
                  <p className="text-center mt-4">No articles found for your current filters.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="feed-section">
            <h3 className="feed-section-title">From authors you follow</h3>
            <div className='row row-cols-1 row-cols-sm-2 row-cols-md-3 g-4 articles-grid'>
              {sortedFollowingArticles.map((articleObj) => renderArticleCard(articleObj))}
              {sortedFollowingArticles.length === 0 && (
                <div className="col-12">
                  <p className="text-center mt-4">No articles from followed authors yet. Follow authors to personalize this feed.</p>
                </div>
              )}
            </div>
          </div>
        )}
        {activeList.length > 0 && (
          <p className="meta-text mt-3 mb-0">Showing {activeList.length} article(s) in the current view.</p>
        )}
      </section>
    </div>
  )
}

export default Articles

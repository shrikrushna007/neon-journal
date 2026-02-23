import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axiosInstance from '../../api/axiosInstance'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'

function stripHtml(input) {
  return String(input || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function TagArticles() {
  const { tag } = useParams()
  const { currentUser } = useContext(UserAuthorContextObj)
  const [articles, setArticles] = useState([])
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const basePath = useMemo(() => {
    if (!currentUser?.email) return ''
    if (currentUser.role === 'author') return `/author-profile/${currentUser.email}/articles`
    if (currentUser.role === 'admin') return `/admin-profile/${currentUser.email}/articles`
    return `/user-profile/${currentUser.email}/articles`
  }, [currentUser])

  const loadTagArticles = useCallback(async () => {
    if (!currentUser?.email || !tag) return
    try {
      const res = await axiosInstance.get(`/user-api/tags/${encodeURIComponent(tag)}`)
      if (res.data?.message === 'tag-articles') {
        setArticles(res.data.payload || [])
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load tag articles'
      setError(msg)
    }
  }, [currentUser, tag])

  useEffect(() => {
    loadTagArticles()
  }, [loadTagArticles])

  return (
    <div className="container mt-4">
      <div className="section-head">
        <p className="section-kicker">TAG</p>
        <h2 className="section-title">#{tag}</h2>
      </div>
      {error && <p className="text-danger">{error}</p>}

      <div className='row row-cols-1 row-cols-sm-2 row-cols-md-3 g-4 articles-grid'>
        {articles.map((articleObj) => (
          <div className='col' key={articleObj.articleId}>
            <div className="card h-100">
              <div className="card-body">
                <h5 className='card-title mb-3'>{articleObj.title}</h5>
                <p className='card-text mb-3'>{stripHtml(articleObj.content).slice(0, 120)}...</p>
                <button className='custom-btn' onClick={() => navigate(`${basePath}/${articleObj.articleId}`, { state: articleObj })}>
                  Read more
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default TagArticles

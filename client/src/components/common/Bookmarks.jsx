import { useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import axiosInstance from '../../api/axiosInstance'
import { resolveMediaUrl } from '../../utils/media'

function stripHtml(input) {
  return String(input || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function Bookmarks() {
  const { currentUser } = useContext(UserAuthorContextObj)
  const [articles, setArticles] = useState([])
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const fetchBookmarks = useCallback(async () => {
    if (!currentUser?.email) return
    try {
      setError('')
      const res = await axiosInstance.get(`/user-api/bookmarks/${encodeURIComponent(currentUser.email)}`)
      if (res.data?.message === 'bookmarks') {
        setArticles(res.data.payload || [])
      } else {
        setError(res.data?.message || 'Unable to load bookmarks')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load bookmarks'
      setError(msg)
    }
  }, [currentUser])

  useEffect(() => {
    fetchBookmarks()
  }, [fetchBookmarks])

  function gotoArticleById(articleObj) {
    navigate(`../articles/${articleObj.articleId}`, { state: articleObj })
  }

  return (
    <div className="articles-shell">
      <div className="section-head">
        <p className="section-kicker">SAVED ITEMS</p>
        <h2 className="section-title">Your Bookmarked Articles</h2>
      </div>
      {error && <p className="text-danger">{error}</p>}

      <div className='row row-cols-1 row-cols-sm-2 row-cols-md-3 g-4 articles-grid'>
        {articles.map((articleObj) => (
          <div className='col' key={articleObj.articleId}>
            <div className="card h-100">
              {articleObj.coverImageUrl && (
                <img
                  src={resolveMediaUrl(articleObj.coverImageUrl)}
                  className="card-img-top"
                  alt={articleObj.title}
                />
              )}
              <div className="card-body">
                <h5 className='card-title mb-3'>{articleObj.title}</h5>
                <p className='card-text mb-4'>{stripHtml(articleObj.content).slice(0, 120)}...</p>
                <button className='custom-btn' onClick={() => gotoArticleById(articleObj)}>Read more</button>
              </div>
            </div>
          </div>
        ))}
        {!error && articles.length === 0 && (
          <div className="col-12">
            <p className="text-center">No bookmarks yet.</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default Bookmarks

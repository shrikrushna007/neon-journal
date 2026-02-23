import { useCallback, useContext, useEffect, useState } from 'react'
import axiosInstance from '../../api/axiosInstance'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import { useNavigate } from 'react-router-dom'

function AuthorAnalytics() {
  const { currentUser } = useContext(UserAuthorContextObj)
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  const loadStats = useCallback(async () => {
    if (!currentUser?.email) return
    try {
      const res = await axiosInstance.get(`/user-api/author-stats/${encodeURIComponent(currentUser.email)}`)
      if (res.data?.message === 'author-stats') {
        setStats(res.data.payload)
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load analytics'
      setError(msg)
    }
  }, [currentUser])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  function openTopPost(articleId) {
    if (!articleId || !currentUser?.email) return
    navigate(`/author-profile/${currentUser.email}/articles/${articleId}`)
  }

  return (
    <div className="container mt-4">
      <div className="section-head">
        <p className="section-kicker">ANALYTICS</p>
        <h2 className="section-title">Author Performance</h2>
      </div>
      {error && <p className="text-danger">{error}</p>}
      {!stats ? <p>Loading...</p> : (
        <>
          <div className="profile-stats-grid mb-3">
            <div className="profile-stat-card"><p className="profile-stat-label">Total Views</p><p className="profile-stat-value">{stats.analytics?.totalViews || 0}</p></div>
            <div className="profile-stat-card"><p className="profile-stat-label">Avg Read Minutes</p><p className="profile-stat-value">{stats.analytics?.averageReadMinutes || 0}</p></div>
            <div className="profile-stat-card"><p className="profile-stat-label">Engagement Rate</p><p className="profile-stat-value">{stats.analytics?.engagementRate || 0}</p></div>
            <div className="profile-stat-card"><p className="profile-stat-label">Follower Growth</p><p className="profile-stat-value">{stats.analytics?.followerGrowth || 0}</p></div>
          </div>

          <div className="profile-panel">
            <h3>Top Posts</h3>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr><th>Title</th><th>Score</th><th>Views</th></tr>
                </thead>
                <tbody>
                  {(stats.analytics?.topPosts || []).map((post) => (
                    <tr
                      key={post.articleId}
                      role="button"
                      tabIndex={0}
                      style={{ cursor: 'pointer' }}
                      onClick={() => openTopPost(post.articleId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          openTopPost(post.articleId)
                        }
                      }}
                    >
                      <td>{post.title}</td>
                      <td>{post.score}</td>
                      <td>{post.views}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default AuthorAnalytics

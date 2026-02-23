import { useCallback, useEffect, useState } from 'react'
import axiosInstance from '../../api/axiosInstance'

function AdminModeration() {
  const [reports, setReports] = useState([])
  const [recycleBin, setRecycleBin] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [userEmail, setUserEmail] = useState('')
  const [warningReason, setWarningReason] = useState('Policy violation')
  const [error, setError] = useState('')

  const loadAll = useCallback(async () => {
    try {
      setError('')
      const [reportsRes, recycleRes, auditRes] = await Promise.all([
        axiosInstance.get('/admin-api/reports'),
        axiosInstance.get('/admin-api/recycle-bin'),
        axiosInstance.get('/admin-api/audit-logs')
      ])

      if (reportsRes.data?.message === 'reports') {
        setReports(reportsRes.data.payload || [])
      }
      if (recycleRes.data?.message === 'recycle-bin') {
        setRecycleBin(recycleRes.data.payload || [])
      }
      if (auditRes.data?.message === 'audit-logs') {
        setAuditLogs(auditRes.data.payload || [])
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load moderation data'
      setError(msg)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function resolveReport(reportId) {
    try {
      const res = await axiosInstance.put(`/admin-api/reports/${reportId}/resolve`)
      if (res.data?.message === 'report resolved') {
        setReports((prev) => prev.filter((item) => item._id !== reportId))
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to resolve report'
      setError(msg)
    }
  }

  async function restoreArticle(articleId) {
    try {
      const res = await axiosInstance.put(`/admin-api/recycle-bin/${articleId}/restore`)
      if (res.data?.message === 'article restored') {
        setRecycleBin((prev) => prev.filter((item) => item.articleId !== articleId))
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to restore article'
      setError(msg)
    }
  }

  async function shadowBan(shadowBanned) {
    if (!userEmail.trim()) return
    try {
      await axiosInstance.put(`/admin-api/shadow-ban/${encodeURIComponent(userEmail.trim())}`, { shadowBanned })
      setUserEmail('')
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to update shadow-ban status')
    }
  }

  async function warnUser() {
    if (!userEmail.trim()) return
    try {
      await axiosInstance.put(`/admin-api/warn/${encodeURIComponent(userEmail.trim())}`, { reason: warningReason })
      setUserEmail('')
      await loadAll()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to warn user')
    }
  }

  return (
    <div className="container mt-4">
      <div className="hero-shell">
        <p className="hero-kicker">ADMIN MODERATION</p>
        <h2 className="section-title mb-2">Reports Queue and Recycle Bin</h2>
        <p className="hero-description mb-0">Resolve reports, restore articles, warn users, shadow-ban abusive accounts.</p>
      </div>

      {error && <p className="text-danger mt-3">{error}</p>}

      <div className="profile-panel mt-4">
        <h3>Quick Actions</h3>
        <div className="d-flex flex-wrap gap-2">
          <input
            type="email"
            className="form-control"
            style={{ maxWidth: '320px' }}
            placeholder="user email"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
          />
          <button className="add-article-btn" onClick={() => shadowBan(true)}>Shadow Ban</button>
          <button className="add-article-btn" onClick={() => shadowBan(false)}>Remove Shadow Ban</button>
        </div>
        <div className="d-flex flex-wrap gap-2 mt-2">
          <input
            type="text"
            className="form-control"
            style={{ maxWidth: '320px' }}
            value={warningReason}
            onChange={(e) => setWarningReason(e.target.value)}
          />
          <button className="add-article-btn" onClick={warnUser}>Send Warning</button>
        </div>
      </div>

      <div className="admin-panels mt-4">
        <section className="admin-panel">
          <h3>Open Reports</h3>
          {reports.length === 0 ? (
            <p className="mb-0">No open reports.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Article ID</th>
                    <th>Comment ID</th>
                    <th>Reason</th>
                    <th>Reporter</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report._id}>
                      <td>{report.type}</td>
                      <td>{report.articleId}</td>
                      <td>{report.commentId || '-'}</td>
                      <td>{report.reason}</td>
                      <td>{report.reporterEmail}</td>
                      <td>
                        <button className="add-article-btn" onClick={() => resolveReport(report._id)}>
                          Resolve
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <h3>Recycle Bin</h3>
          {recycleBin.length === 0 ? (
            <p className="mb-0">No deleted articles.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Author</th>
                    <th>Article ID</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recycleBin.map((article) => (
                    <tr key={article._id}>
                      <td>{article.title}</td>
                      <td>{article.authorData?.nameOfAuthor}</td>
                      <td>{article.articleId}</td>
                      <td>
                        <button className="add-article-btn" onClick={() => restoreArticle(article.articleId)}>
                          Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <h3>Audit Logs</h3>
          <div className="table-responsive">
            <table className="table table-bordered">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Admin</th>
                  <th>Action</th>
                  <th>Target</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td>{new Date(log.createdAt).toLocaleString()}</td>
                    <td>{log.actorEmail}</td>
                    <td>{log.action}</td>
                    <td>{log.targetType}:{log.targetId}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr><td colSpan="4" className="text-center">No logs</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}

export default AdminModeration

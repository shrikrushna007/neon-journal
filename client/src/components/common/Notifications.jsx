import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import axiosInstance from '../../api/axiosInstance'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'

function Notifications() {
  const { currentUser } = useContext(UserAuthorContextObj)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')

  const unreadCount = useMemo(() => items.filter((n) => !n.isRead).length, [items])

  const loadNotifications = useCallback(async () => {
    if (!currentUser?.email) return
    try {
      const res = await axiosInstance.get(`/user-api/notifications/${encodeURIComponent(currentUser.email)}`)
      if (res.data?.message === 'notifications') {
        setItems(res.data.payload || [])
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load notifications'
      setError(msg)
    }
  }, [currentUser])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  async function markRead(id) {
    try {
      await axiosInstance.put(`/user-api/notifications/${id}/read`)
      setItems((prev) => prev.map((item) => (item._id === id ? { ...item, isRead: true } : item)))
      window.dispatchEvent(new Event('notifications-updated'))
    } catch {
      // ignore
    }
  }

  async function markAllRead() {
    if (!currentUser?.email || unreadCount === 0) return
    try {
      await axiosInstance.put(`/user-api/notifications/${encodeURIComponent(currentUser.email)}/read-all`)
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })))
      window.dispatchEvent(new Event('notifications-updated'))
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to mark all as read'
      setError(msg)
    }
  }

  return (
    <div className="container mt-4">
      <div className="section-head">
        <p className="section-kicker">UPDATES</p>
        <h2 className="section-title">Notifications ({unreadCount} unread)</h2>
        <button
          type="button"
          className="custom-btn mt-2"
          onClick={markAllRead}
          disabled={unreadCount === 0}
        >
          Mark all as read
        </button>
      </div>
      {error && <p className="text-danger">{error}</p>}

      <div className="profile-panel">
        {items.length === 0 ? (
          <p className="mb-0">No notifications yet.</p>
        ) : (
          <div className="d-flex flex-column gap-2">
            {items.map((item) => (
              <div key={item._id} className={`notification-item ${item.isRead ? 'notification-read' : ''}`}>
                <p className="mb-1"><strong>{item.type.replaceAll('_', ' ')}</strong></p>
                <p className="mb-1">{item.message}</p>
                <small className="text-muted d-block mb-2">{new Date(item.createdAt).toLocaleString()}</small>
                {!item.isRead && (
                  <button className="custom-btn" onClick={() => markRead(item._id)}>
                    Mark as read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default Notifications

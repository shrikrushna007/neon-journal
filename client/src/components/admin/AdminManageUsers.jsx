import { useCallback, useEffect, useState } from 'react'
import axiosInstance from '../../api/axiosInstance'

function AdminManageUsers() {
  const [list, setList] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const fetchUsersAuthors = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const res = await axiosInstance.get('/admin-api/users-authors')
      if (res.data?.message === 'users-authors') {
        setList(res.data.payload || [])
      } else {
        setError(res.data?.message || 'Unable to load users/authors')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load users/authors'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  async function toggleStatus(userObj) {
    try {
      setError('')
      const res = await axiosInstance.put(`/admin-api/block-unblock/${userObj.email}`, {
        isActive: !userObj.isActive
      })

      if (res.data?.message === 'status updated') {
        setList((prev) =>
          prev.map((item) => (item.email === userObj.email ? res.data.payload : item))
        )
      } else {
        setError(res.data?.message || 'Unable to update status')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update status'
      setError(msg)
    }
  }

  useEffect(() => {
    fetchUsersAuthors()
  }, [fetchUsersAuthors])

  return (
    <div className="container mt-4">
      <div className="hero-shell">
        <p className="hero-kicker">ADMIN CONTROL</p>
        <h2 className="section-title mb-2">Manage Users and Authors</h2>
        <p className="hero-description mb-0">Block or unblock accounts for moderation and access control.</p>
      </div>

      {error && <p className="text-danger fs-5 mt-3">{error}</p>}
      {loading && <p className="mt-3">Loading...</p>}

      <div className="table-responsive mt-4">
        <table className="table table-bordered">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {list.map((item) => (
              <tr key={item._id}>
                <td>{item.firstName} {item.lastName}</td>
                <td>{item.email}</td>
                <td>{item.role}</td>
                <td>{item.isActive ? 'Active' : 'Blocked'}</td>
                <td>
                  <button
                    type="button"
                    className="add-article-btn"
                    onClick={() => toggleStatus(item)}
                  >
                    {item.isActive ? 'Block' : 'Unblock'}
                  </button>
                </td>
              </tr>
            ))}
            {!loading && list.length === 0 && (
              <tr>
                <td colSpan="5" className="text-center">No users/authors found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AdminManageUsers

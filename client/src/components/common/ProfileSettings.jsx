import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import axiosInstance from '../../api/axiosInstance'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import { resolveMediaUrl } from '../../utils/media'

function ProfileSettings() {
  const { email } = useParams()
  const { currentUser } = useContext(UserAuthorContextObj)
  const targetEmail = email || currentUser?.email || ''

  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({
    bio: '',
    linkedin: '',
    github: '',
    website: ''
  })
  const [isEditing, setIsEditing] = useState(false)
  const [authorStats, setAuthorStats] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const initials = useMemo(() => {
    const first = profile?.firstName?.[0] || currentUser?.firstName?.[0] || ''
    const last = profile?.lastName?.[0] || currentUser?.lastName?.[0] || ''
    return (first + last).toUpperCase() || 'U'
  }, [profile, currentUser])

  const loadProfile = useCallback(async () => {
    if (!targetEmail || !currentUser?.email) return
    try {
      setError('')
      const res = await axiosInstance.get(`/user-api/profile/${encodeURIComponent(targetEmail)}`)
      if (res.data?.message === 'profile') {
        const payload = res.data.payload
        setProfile(payload)
        setForm({
          bio: payload?.bio || '',
          linkedin: payload?.socialLinks?.linkedin || '',
          github: payload?.socialLinks?.github || '',
          website: payload?.socialLinks?.website || ''
        })

        if (payload?.role === 'author') {
          const statsRes = await axiosInstance.get(`/user-api/author-stats/${encodeURIComponent(targetEmail)}`)
          if (statsRes.data?.message === 'author-stats') {
            setAuthorStats(statsRes.data.payload)
          }
        } else {
          setAuthorStats(null)
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to load profile'
      setError(msg)
    }
  }, [targetEmail, currentUser])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  async function saveProfile(e) {
    e.preventDefault()
    if (!targetEmail) {
      setError('Please sign in to manage profile')
      return
    }

    try {
      setError('')
      setStatus('')
      const res = await axiosInstance.put(`/user-api/profile/${encodeURIComponent(targetEmail)}`, {
        bio: form.bio,
        socialLinks: {
          linkedin: form.linkedin,
          github: form.github,
          website: form.website
        }
      })

      if (res.data?.message === 'Profile updated') {
        setStatus('Profile updated successfully')
        setProfile(res.data.payload)
        if (res.data.payload?.role === 'author') {
          const statsRes = await axiosInstance.get(`/user-api/author-stats/${encodeURIComponent(targetEmail)}`)
          if (statsRes.data?.message === 'author-stats') {
            setAuthorStats(statsRes.data.payload)
          }
        } else {
          setAuthorStats(null)
        }
        setIsEditing(false)
      } else {
        setError(res.data?.message || 'Unable to update profile')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to update profile'
      setError(msg)
    }
  }

  if (!targetEmail) {
    return (
      <div className="container profile-page-shell">
        <p className="text-danger">Please sign in to view your profile.</p>
      </div>
    )
  }

  return (
    <div className="container profile-page-shell">
      <section className="profile-hero-card">
        <div className="profile-cover" />
        <div className="profile-main">
          <div className="profile-avatar-wrap">
            {profile?.profileImageUrl ? (
              <img src={resolveMediaUrl(profile.profileImageUrl)} alt="Profile" className="profile-avatar" />
            ) : (
              <div className="profile-avatar-fallback">{initials}</div>
            )}
          </div>

          <div className="profile-identity">
            <p className="section-kicker mb-1">PROFILE</p>
            <h2 className="profile-name mb-1">{profile ? `${profile.firstName} ${profile.lastName}` : 'Loading...'}</h2>
            <p className="profile-meta mb-1">{profile?.email || targetEmail}</p>
            <p className="profile-role-chip">{profile?.role || currentUser?.role || 'user'}</p>
          </div>

          <div className="profile-actions">
            {!isEditing ? (
              <button type="button" className="add-article-btn" onClick={() => { setIsEditing(true); setStatus('') }}>
                Edit Profile
              </button>
            ) : (
              <button type="button" className="signout-btn" onClick={() => { setIsEditing(false); setStatus('') }}>
                Cancel
              </button>
            )}
          </div>
        </div>
      </section>

      {error && <p className="text-danger mt-3">{error}</p>}
      {status && <p className="text-success mt-3">{status}</p>}

      <section className="profile-content-grid mt-4">
        {profile?.role === 'author' && authorStats && (
          <article className="profile-panel">
            <h3>Author Stats</h3>
            <div className="profile-stats-grid">
              <div className="profile-stat-card">
                <p className="profile-stat-label">Followers</p>
                <p className="profile-stat-value">{authorStats.followersCount}</p>
              </div>
              <div className="profile-stat-card">
                <p className="profile-stat-label">Posts</p>
                <p className="profile-stat-value">{authorStats.postCount}</p>
              </div>
              <div className="profile-stat-card">
                <p className="profile-stat-label">Comments</p>
                <p className="profile-stat-value">{authorStats.commentCount}</p>
              </div>
              <div className="profile-stat-card">
                <p className="profile-stat-label">Karma</p>
                <p className="profile-stat-value">{authorStats.karma}</p>
              </div>
            </div>
            <p className="mb-0 mt-2 profile-karma-note">
              Karma = (article likes - article dislikes) + (comment/reply likes - dislikes)
            </p>
          </article>
        )}

        <article className="profile-panel">
          <h3>About</h3>
          <p className="mb-0">{profile?.bio?.trim() || 'No bio added yet.'}</p>
        </article>

        <article className="profile-panel">
          <h3>Social Links</h3>
          <div className="profile-links">
            {profile?.socialLinks?.linkedin ? <a href={profile.socialLinks.linkedin} target="_blank" rel="noreferrer">LinkedIn</a> : <span>LinkedIn not added</span>}
            {profile?.socialLinks?.github ? <a href={profile.socialLinks.github} target="_blank" rel="noreferrer">GitHub</a> : <span>GitHub not added</span>}
            {profile?.socialLinks?.website ? <a href={profile.socialLinks.website} target="_blank" rel="noreferrer">Website</a> : <span>Website not added</span>}
          </div>
        </article>
      </section>

      {isEditing && (
        <section className="profile-edit-panel mt-4">
          <h3 className="mb-3">Edit Profile Details</h3>
          <form className="editor-shell" onSubmit={saveProfile}>
            <div className="mb-3">
              <label className="form-label" htmlFor="bio">Bio</label>
              <textarea
                id="bio"
                className="form-control"
                rows="5"
                value={form.bio}
                onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
              />
            </div>

            <div className="mb-3">
              <label className="form-label" htmlFor="linkedin">LinkedIn URL</label>
              <input
                id="linkedin"
                type="url"
                className="form-control"
                value={form.linkedin}
                onChange={(e) => setForm((prev) => ({ ...prev, linkedin: e.target.value }))}
              />
            </div>

            <div className="mb-3">
              <label className="form-label" htmlFor="github">GitHub URL</label>
              <input
                id="github"
                type="url"
                className="form-control"
                value={form.github}
                onChange={(e) => setForm((prev) => ({ ...prev, github: e.target.value }))}
              />
            </div>

            <div className="mb-3">
              <label className="form-label" htmlFor="website">Website URL</label>
              <input
                id="website"
                type="url"
                className="form-control"
                value={form.website}
                onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
              />
            </div>

            <button type="submit" className="add-article-btn">Save Changes</button>
          </form>
        </section>
      )}
    </div>
  )
}

export default ProfileSettings

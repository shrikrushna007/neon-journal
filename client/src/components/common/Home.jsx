import { useContext, useEffect, useMemo, useState } from 'react'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import { useUser } from '@clerk/clerk-react'
import axiosInstance from '../../api/axiosInstance'
import { useLocation, useNavigate } from 'react-router-dom'
import { FaHeart, FaCommentDots, FaRegClock, FaFire } from 'react-icons/fa'
import { resolveMediaUrl } from '../../utils/media'

function stripHtml(input) {
  return String(input || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function getStoredRole() {
  try {
    return JSON.parse(localStorage.getItem('currentuser') || 'null')?.role || ''
  } catch {
    return ''
  }
}

function Home() {
  const { currentUser, setCurrentUser } = useContext(UserAuthorContextObj)

  const { isSignedIn, user, isLoaded } = useUser()
  const [error, setError] = useState("");
  const navigate = useNavigate()
  const location = useLocation()
  const isRolePage = location.pathname === '/role'
  const [isBlockedAccount, setIsBlockedAccount] = useState(false)
  const [roleSelection, setRoleSelection] = useState('')
  const roleSelected = Boolean(currentUser?.role || getStoredRole())
  const [isDarkTheme, setIsDarkTheme] = useState(localStorage.getItem('theme') === 'dark')
  const [previewArticles, setPreviewArticles] = useState([])
  const [topAuthors, setTopAuthors] = useState([])
  const [recentlyViewed, setRecentlyViewed] = useState([])
  const heroImage = isDarkTheme
    ? 'https://images.unsplash.com/photo-1518773553398-650c184e0bb3?auto=format&fit=crop&w=1400&q=80'
    : 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1400&q=80'
  const panelImageOne = isDarkTheme
    ? 'https://images.unsplash.com/photo-1517180102446-f3ece451e9d8?auto=format&fit=crop&w=1200&q=80'
    : 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=80'
  const panelImageTwo = isDarkTheme
    ? 'https://images.unsplash.com/photo-1516387938699-a93567ec168e?auto=format&fit=crop&w=1200&q=80'
    : 'https://images.unsplash.com/photo-1542435503-956c469947f6?auto=format&fit=crop&w=1200&q=80'

  const fallbackPreview = useMemo(() => ([
    {
      articleId: 'preview-1',
      title: 'How modern teams scale editorial publishing',
      content: 'A practical playbook for balancing quality, cadence, and audience growth in a global content operation.',
      category: 'Editorial',
      likes: Array(1280).fill('x'),
      comments: Array(84).fill('x'),
      authorData: { nameOfAuthor: 'Neon Desk', email: 'editorial@neonjournal.com' },
      coverImageUrl: panelImageOne
    },
    {
      articleId: 'preview-2',
      title: 'Building an audience with high-signal writing loops',
      content: 'From idea discovery to long-term retention, design a workflow that converts readers into a community.',
      category: 'Growth',
      likes: Array(820).fill('x'),
      comments: Array(43).fill('x'),
      authorData: { nameOfAuthor: 'Signal Ops', email: 'signal@neonjournal.com' },
      coverImageUrl: panelImageTwo
    },
    {
      articleId: 'preview-3',
      title: 'JWT security patterns every blog platform should adopt',
      content: 'Production-grade authentication flows and moderation safeguards for role-based content ecosystems.',
      category: 'Security',
      likes: Array(610).fill('x'),
      comments: Array(29).fill('x'),
      authorData: { nameOfAuthor: 'Secure Stack', email: 'security@neonjournal.com' },
      coverImageUrl: heroImage
    }
  ]), [heroImage, panelImageOne, panelImageTwo])

  function getProfileBasePath() {
    if (!currentUser?.email || !currentUser?.role) return ''
    if (currentUser.role === 'author') return `/author-profile/${currentUser.email}`
    if (currentUser.role === 'admin') return `/admin-profile/${currentUser.email}`
    return `/user-profile/${currentUser.email}`
  }

  function handleStartWriting() {
    if (isSignedIn !== true) {
      navigate('/signin')
      return
    }
    if (!currentUser?.role) {
      navigate('/role')
      return
    }
    if (currentUser.role === 'author') {
      navigate(`/author-profile/${currentUser.email}/article`)
      return
    }
    if (currentUser.role === 'admin') {
      navigate(`/admin-profile/${currentUser.email}/article`)
      return
    }
    navigate(`${getProfileBasePath()}/articles`)
  }

  function handleJoinCommunity() {
    if (!isLoaded) {
      navigate('/signin')
      return
    }
    if (isSignedIn !== true) {
      navigate('/signin')
      return
    }
    if (!currentUser?.role && !getStoredRole()) {
      navigate('/role')
      return
    }
    navigate(`${getProfileBasePath()}/articles`)
  }

  function handleOpenArticle(articleObj) {
    if (isSignedIn !== true || !currentUser?.role) {
      navigate('/signin')
      return
    }
    const basePath = getProfileBasePath()
    navigate(`${basePath}/articles/${articleObj.articleId}`, { state: articleObj })
  }

  async function submitRoleSelection(selectedRole, adminPassword = '') {
    const userWithRole = {
      ...currentUser,
      role: selectedRole,
      firstName: (currentUser.firstName || user?.firstName || 'User').trim(),
      lastName: (currentUser.lastName || user?.lastName || currentUser.firstName || user?.firstName || 'User').trim(),
      email: currentUser.email || user?.emailAddresses?.[0]?.emailAddress || ''
    };

    if (!userWithRole.email) {
      setError('Unable to read email from Clerk session. Please sign in again.');
      return;
    }

    let res = null;
    if (selectedRole === 'author') {
      res = await axiosInstance.post('/author-api/author', userWithRole)
      let { message, payload, token } = res.data;
      if (message === 'author') {
        setCurrentUser({ ...userWithRole, ...payload })
        localStorage.setItem("currentuser", JSON.stringify(payload))
        localStorage.setItem("token", token)
        localStorage.setItem("canSwitchToAuthor", "true")
        navigate('/home')
      } else {
        setError(message);
      }
    }

    if (selectedRole === 'user') {
      res = await axiosInstance.post('/user-api/user', userWithRole)
      let { message, payload, token } = res.data;
      if (message === 'user') {
        setCurrentUser({ ...userWithRole, ...payload })
        localStorage.setItem("currentuser", JSON.stringify(payload))
        localStorage.setItem("token", token)
        localStorage.setItem("canSwitchToAuthor", payload?.role === 'author' ? "true" : "false")
        navigate('/home')
      } else {
        setError(message);
      }
    }

    if (selectedRole === 'admin') {
      res = await axiosInstance.post('/admin-api/admin', { ...userWithRole, adminPassword })
      let { message, payload, token } = res.data;
      if (message === 'admin') {
        setCurrentUser({ ...userWithRole, ...payload })
        localStorage.setItem("currentuser", JSON.stringify(payload))
        localStorage.setItem("token", token)
        localStorage.setItem("canSwitchToAuthor", "false")
        navigate('/home')
      } else {
        setError(message);
      }
    }
  }

  async function onSelectRole(e) {
    //clear error property
    setError('')
    if (isBlockedAccount) {
      setError("You're blocked by admin. Please contact admin to get unblocked.")
      return
    }
    const selectedRole = e.target.value;
    setRoleSelection(selectedRole)
    try {
      if (selectedRole === 'admin') {
        const adminPassword = window.prompt('Enter admin password');
        if (!adminPassword) {
          setError('Admin password is required');
          setRoleSelection('')
          return;
        }
        await submitRoleSelection(selectedRole, adminPassword);
      } else {
        await submitRoleSelection(selectedRole);
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Role selection failed'
      if (msg.toLowerCase().includes('blocked')) {
        navigate('/blocked')
        return
      }
      setRoleSelection('')
      setError(msg);
    }
  }


  useEffect(() => {
    if (!isLoaded || isSignedIn !== true || !user) return

    const clerkEmail = user.emailAddresses[0].emailAddress
    const normalizedUser = {
      firstName: user.firstName || 'User',
      lastName: user.lastName || user.firstName || 'User',
      email: clerkEmail,
      profileImageUrl: user.imageUrl,
      role: ''
    }

    let storedUser = null
    try {
      storedUser = JSON.parse(localStorage.getItem('currentuser') || 'null')
    } catch {
      storedUser = null
    }

    const sameAccount = storedUser?.email === clerkEmail
    const storedRole = storedUser?.role || ''

    if (!sameAccount) {
      localStorage.removeItem('token')
      localStorage.removeItem('currentuser')
      localStorage.removeItem('canSwitchToAuthor')
      localStorage.removeItem('hasExploredBlog')
    }

    setCurrentUser((prev) => {
      const nextUser = {
        ...prev,
        ...normalizedUser,
        role: sameAccount ? (prev?.role || storedRole || '') : ''
      }

      if (
        prev?.firstName === nextUser.firstName
        && prev?.lastName === nextUser.lastName
        && prev?.email === nextUser.email
        && prev?.profileImageUrl === nextUser.profileImageUrl
        && prev?.role === nextUser.role
      ) {
        return prev
      }

      return nextUser
    })
  }, [isLoaded, isSignedIn, user, setCurrentUser])

  useEffect(() => {
    if (!isLoaded || isSignedIn !== true || !user || isBlockedAccount) return

    let storedUser = null
    try {
      storedUser = JSON.parse(localStorage.getItem('currentuser') || 'null')
    } catch {
      storedUser = null
    }

    const role = currentUser?.role || storedUser?.role || ''
    if (!role && location.pathname !== '/role') {
      navigate('/role', { replace: true })
      return
    }

    if (role && location.pathname === '/role') {
      navigate('/home', { replace: true })
    }
  }, [isLoaded, isSignedIn, user, isBlockedAccount, currentUser?.role, location.pathname, navigate])

  useEffect(() => {
    if (currentUser?.role) {
      setRoleSelection(currentUser.role)
    } else if (!roleSelected) {
      setRoleSelection('')
    }
  }, [currentUser?.role, roleSelected])

  useEffect(() => {
    if (isSignedIn !== true || !user) {
      setIsBlockedAccount(false)
      return
    }

    const clerkEmail = user.emailAddresses[0].emailAddress
    const checkStatus = async () => {
      try {
        const res = await axiosInstance.get(`/user-api/account-status/${encodeURIComponent(clerkEmail)}`)
        if (res.data?.message === 'blocked') {
          setIsBlockedAccount(true)
          setError("You're blocked by admin. Please contact admin to get unblocked.")
          localStorage.removeItem('token')
          localStorage.removeItem('currentuser')
          localStorage.removeItem('canSwitchToAuthor')
          if (isRolePage) {
            navigate('/home')
          }
        } else {
          setIsBlockedAccount(false)
        }
      } catch {
        setIsBlockedAccount(false)
      }
    }
    checkStatus()
  }, [isSignedIn, user, isRolePage, navigate])

  useEffect(() => {
    const loadPreviewArticles = async () => {
      if (!roleSelected || !localStorage.getItem('token')) {
        setPreviewArticles(fallbackPreview)
        return
      }
      try {
        const res = await axiosInstance.get('/author-api/articles')
        if (res.data?.message === 'articles' && (res.data.Payload || []).length > 0) {
          const sorted = [...res.data.Payload].sort((a, b) => ((b.likes?.length || 0) + (b.comments?.length || 0)) - ((a.likes?.length || 0) + (a.comments?.length || 0)))
          setPreviewArticles(sorted.slice(0, 6))
        } else {
          setPreviewArticles(fallbackPreview)
        }
      } catch {
        setPreviewArticles(fallbackPreview)
      }
    }
    loadPreviewArticles()
  }, [isSignedIn, currentUser?.email, roleSelected, fallbackPreview])

  useEffect(() => {
    const loadTopAuthors = async () => {
      try {
        const res = await axiosInstance.get('/user-api/top-authors-public?limit=5')
        if (res.data?.message === 'top-authors') {
          setTopAuthors(res.data.payload || [])
          return
        }
        setTopAuthors([])
      } catch {
        setTopAuthors([])
      }
    }

    loadTopAuthors()
  }, [currentUser?.email, isSignedIn])

  const mostLikedArticles = useMemo(() => {
    return [...previewArticles]
      .sort((a, b) => {
        const likeDiff = (b.likes?.length || 0) - (a.likes?.length || 0)
        if (likeDiff !== 0) return likeDiff
        return (b.comments?.length || 0) - (a.comments?.length || 0)
      })
      .slice(0, 5)
  }, [previewArticles])

  useEffect(() => {
    try {
      const recent = JSON.parse(localStorage.getItem('recentlyViewedArticles') || '[]')
      if (!Array.isArray(recent)) {
        setRecentlyViewed([])
        return
      }
      setRecentlyViewed(recent.slice(0, 5))
    } catch {
      setRecentlyViewed([])
    }
  }, [currentUser?.email, isSignedIn])

  useEffect(() => {
    const syncTheme = () => {
      setIsDarkTheme(localStorage.getItem('theme') === 'dark')
    }
    window.addEventListener('themechange', syncTheme)
    return () => window.removeEventListener('themechange', syncTheme)
  }, [])

  function formatFollowers(count) {
    const value = Number(count || 0)
    if (value >= 1000) return `${(value / 1000).toFixed(1).replace('.0', '')}k`
    return String(value)
  }

  function getAuthorDisplayName(authorObj) {
    const first = String(authorObj?.firstName || '').trim()
    const last = String(authorObj?.lastName || '').trim()
    return `${first} ${last}`.trim() || authorObj?.email || 'Author'
  }

  function getAuthorInitial(authorObj) {
    return getAuthorDisplayName(authorObj).charAt(0).toUpperCase()
  }



  return (
    <div className='container home-container'>
      {
        (!isRolePage || isSignedIn === false || isBlockedAccount) && (
          isSignedIn === true && isBlockedAccount ? (
            <div className="hero-shell">
              <p className="hero-kicker">ACCESS RESTRICTED</p>
              <h1 className="hero-title">You are blocked by admin</h1>
              <p className="hero-description">
                Your account is currently blocked. Please contact the admin to get unblocked.
              </p>
            </div>
          ) : (
            <div className="landing-shell mt-4">
              <section className="home-hero-grid mb-5">
                <div className="hero-shell hero-shell-pro d-flex flex-column justify-content-center p-5 rounded-4 border-0 shadow-lg" style={{ background: "linear-gradient(135deg, var(--surface-solid) 0%, var(--primary-soft) 100%)", backdropFilter: "blur(20px)" }}>
                  <span className="badge bg-primary bg-opacity-10 text-primary mb-3 py-2 px-3 align-self-start fw-bold rounded-pill" style={{ letterSpacing: "0.1em" }}>NEON JOURNAL PLATFORM</span>
                  <h1 className="hero-title display-4 fw-bolder mb-4" style={{ lineHeight: "1.2" }}>
                    Create a blog <br /> worth reading and <br /> sharing globally.
                  </h1>
                  <p className="hero-description lead mb-4 pe-md-5" style={{ color: "var(--text-soft)" }}>
                    Publish like an editorial team, engage like a community network, and scale with role-secured workflows.
                  </p>
                  <div className="hero-cta-actions d-flex gap-3 mb-4">
                    {currentUser?.role !== 'user' && (
                      <button className="btn btn-primary btn-lg rounded-pill px-4 fw-bold shadow-sm text-white" type="button" onClick={handleStartWriting} style={{ background: "linear-gradient(135deg, var(--primary), #8b5cf6)", border: "none" }}>
                        Start Writing
                      </button>
                    )}
                    <button className="btn btn-lg rounded-pill px-4 fw-bold shadow-sm border" type="button" onClick={handleJoinCommunity} style={{ background: "var(--surface)", color: "var(--text)" }}>
                      Explore Content
                    </button>
                  </div>
                  <div className="hero-cta-row d-flex flex-wrap gap-2 mt-2">
                    <span className="badge border py-2 px-3 rounded-pill fw-semibold" style={{ background: "transparent", color: "var(--text)" }}>? Personalized feed</span>
                    <span className="badge border py-2 px-3 rounded-pill fw-semibold" style={{ background: "transparent", color: "var(--text)" }}>? Realtime discussions</span>
                    <span className="badge border py-2 px-3 rounded-pill fw-semibold" style={{ background: "transparent", color: "var(--text)" }}>? Role-secured</span>
                  </div>
                </div>
                <div className="hero-visual-card featured-article-card rounded-4 shadow-lg overflow-hidden border-0 position-relative" onClick={() => previewArticles[0] && handleOpenArticle(previewArticles[0])}>
                  <img src={resolveMediaUrl(previewArticles[0]?.coverImageUrl) || heroImage} alt="Featured article" className="w-100 h-100 object-fit-cover" />
                  <div className="hero-visual-overlay position-absolute bottom-0 start-0 end-0 p-4" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent)", borderBottomLeftRadius: "16px", borderBottomRightRadius: "16px" }}>
                    <span className="badge bg-primary mb-2 text-uppercase fw-bold rounded-pill">Featured story</span>
                    <h3 className="text-white fw-bold mb-2">{previewArticles[0]?.title || 'Draft, edit, post, discuss'}</h3>
                    <small className="text-white-50 d-flex align-items-center gap-2 mt-1">
                      <FaRegClock /> 6 min read
                    </small>
                  </div>
                </div>
              </section>

              <section className="home-community-layout mt-5">
                <div className="home-feed-column pe-md-4">
                  <div className="feed-header-row mb-4 border-bottom pb-3">
                    <h5 className="fw-bold mb-0 text-uppercase text-primary" style={{ letterSpacing: "0.08em" }}>Live Feed</h5>
                    <small className="text-muted fw-semibold">Updated continuously</small>
                  </div>
                  {(previewArticles.slice(0, 4)).map((article) => (
                    <article key={article.articleId} className="feed-story-card d-flex flex-column flex-md-row gap-4 p-4 rounded-4 shadow-sm mb-4 border position-relative overflow-hidden cursor-pointer" onClick={() => handleOpenArticle(article)} style={{ cursor: "pointer", background: "var(--surface)" }}>
                      <img src={resolveMediaUrl(article.coverImageUrl) || panelImageOne} alt={article.title} className="rounded-3 object-fit-cover shadow-sm" style={{ width: "200px", height: "150px" }} />
                      <div className="feed-story-content d-flex flex-column justify-content-center flex-grow-1">
                        <span className="badge bg-primary bg-opacity-10 text-primary mb-2 align-self-start fw-bold rounded-pill text-uppercase" style={{ fontSize: "0.75rem", letterSpacing: "0.05em" }}>{article.category || 'General'}</span>
                        <h4 className="fw-bold mb-2" style={{ color: "var(--text)" }}>{article.title}</h4>
                        <p className="small mb-3" style={{ color: "var(--text-soft)" }}>{stripHtml(article.content).slice(0, 120)}...</p>
                        <div className="feed-story-meta d-flex align-items-center gap-3 mt-auto">
                          <span className="small fw-semibold d-flex align-items-center gap-1" style={{ color: "var(--text-soft)" }}><FaHeart className="text-danger" /> {article.likes?.length || 0}</span>
                          <span className="small fw-semibold d-flex align-items-center gap-1" style={{ color: "var(--text-soft)" }}><FaCommentDots className="text-primary" /> {article.comments?.length || 0}</span>
                          <button type="button" className="btn btn-outline-primary btn-sm rounded-pill fw-bold ms-auto px-3" onClick={(e) => { e.stopPropagation(); /* follow logic */ }}>Follow {article.authorData?.nameOfAuthor?.split(' ')[0] || 'Author'}</button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <aside className="home-sidebar-column">
                  <div className="sidebar-block">
                    <p className="section-kicker mb-1">TRENDING TOPICS</p>
                    <div className="sidebar-chip-list">
                      <span className="status-chip">#ai</span>
                      <span className="status-chip">#webdev</span>
                      <span className="status-chip">#productivity</span>
                      <span className="status-chip">#security</span>
                    </div>
                  </div>

                  <div className="sidebar-block">
                    <p className="section-kicker mb-1">TOP AUTHORS</p>
                    {topAuthors.length === 0 ? (
                      <p className="mb-0 meta-text">No ranked authors available yet.</p>
                    ) : topAuthors.map((authorObj, index) => (
                      <div className="top-author-item" key={authorObj.email || `${authorObj.firstName}-${index}`}>
                        {authorObj.profileImageUrl ? (
                          <img src={resolveMediaUrl(authorObj.profileImageUrl)} alt={getAuthorDisplayName(authorObj)} />
                        ) : (
                          <div className="top-author-fallback">{getAuthorInitial(authorObj)}</div>
                        )}
                        <div>
                          <strong>{index + 1}. {getAuthorDisplayName(authorObj)}</strong>
                          <small>{formatFollowers(authorObj.followersCount)} followers</small>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="sidebar-block sidebar-block-highlight">
                    <p className="section-kicker mb-1">MOST LIKED ARTICLES</p>
                    {mostLikedArticles.length === 0 ? (
                      <p className="mb-0 meta-text">No articles available yet.</p>
                    ) : (
                      <div className="most-liked-list">
                        {mostLikedArticles.map((article, index) => (
                          <button
                            key={article.articleId || `${article.title}-${index}`}
                            type="button"
                            className="most-liked-item"
                            onClick={() => handleOpenArticle(article)}
                          >
                            <span className="most-liked-rank">#{index + 1}</span>
                            <div className="most-liked-content">
                              <strong>{article.title}</strong>
                              <small>
                                <FaFire className="text-danger" /> {article.likes?.length || 0} likes
                                <span className="mx-1">|</span>
                                <FaCommentDots className="text-primary" /> {article.comments?.length || 0} comments
                              </small>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="sidebar-block">
                    <p className="section-kicker mb-1">RECENTLY VIEWED</p>
                    {recentlyViewed.length === 0 ? (
                      <p className="mb-0 meta-text">Open articles to build your reading history.</p>
                    ) : (
                      <div className="most-liked-list">
                        {recentlyViewed.map((article, index) => (
                          <button
                            key={article.articleId || `${article.title}-${index}`}
                            type="button"
                            className="most-liked-item"
                            onClick={() => handleOpenArticle(article)}
                          >
                            <span className="most-liked-rank">#{index + 1}</span>
                            <div className="most-liked-content">
                              <strong>{article.title}</strong>
                              <small>
                                <FaRegClock className="text-primary" /> {article.category || 'General'}
                              </small>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </aside>
              </section>
            </div>
          )
        )
      }

      {
        isRolePage && isSignedIn === true && !isBlockedAccount &&
        <div className="home-auth-shell">
          {isLoaded === false ? (
            <p className="lead mb-0">Loading your account...</p>
          ) : (
            <div className='user-intro d-flex justify-content-evenly align-items-center p-3'>
              <img
                src={user?.imageUrl || currentUser?.profileImageUrl}
                width="100px"
                className='rounded-circle'
                alt=""
              />
              <p className="display-6">{user?.firstName || currentUser?.firstName || 'User'}</p>
              <p className="lead">{user?.emailAddresses?.[0]?.emailAddress || currentUser?.email || ''}</p>
            </div>
          )}
          {error.length !== 0 && (
            <p className="text-danger fs-5">
              {error}
            </p>
          )}
          {!roleSelected && isLoaded ? (
            <>
              <p className="lead role-text">Select your role</p>
              <div className='d-flex role-radio py-3 justify-content-center'>
                <div className="form-check me-4">
                  <input type="radio" name="role" id="author" value="author" className="form-check-input" onChange={onSelectRole} checked={roleSelection === 'author'} />
                  <label htmlFor="author" className="form-check-label">Author</label>
                </div>
                <div className="form-check">
                  <input type="radio" name="role" id="user" value="user" className="form-check-input" onChange={onSelectRole} checked={roleSelection === 'user'} />
                  <label htmlFor="user" className="form-check-label">User</label>
                </div>
                <div className="form-check ms-4">
                  <input type="radio" name="role" id="admin" value="admin" className="form-check-input" onChange={onSelectRole} checked={roleSelection === 'admin'} />
                  <label htmlFor="admin" className="form-check-label">Admin</label>
                </div>
              </div>
            </>
          ) : isLoaded ? (
            <div className="mt-3">
              <p className="lead mb-1">Role selected: <strong>{currentUser.role}</strong></p>
              <p className="text-muted mb-0">Role already selected. Return to <strong>/home</strong> and use <strong>Enter</strong> in header.</p>
            </div>
          ) : null}
        </div>



      }
    </div>
  )
}

export default Home



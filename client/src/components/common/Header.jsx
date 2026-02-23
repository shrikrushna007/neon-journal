import { useContext, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import logo from "../../assets/logo.png";
import { useClerk, useUser } from '@clerk/clerk-react'
import { UserAuthorContextObj } from '../../context/userAuthorContextObj'
import axiosInstance from '../../api/axiosInstance'

const EMPTY_USER = {
  firstName: '',
  lastName: '',
  email: '',
  profileImageUrl: '',
  role: ''
}

const Header = () => {
  //const { userId } = useAuth();
  const { signOut } = useClerk();
  const { currentUser, setCurrentUser } = useContext(UserAuthorContextObj);
  const [switchError, setSwitchError] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)
  const [isDarkTheme, setIsDarkTheme] = useState(localStorage.getItem('theme') === 'dark')
  const canSwitchToAuthor = localStorage.getItem('canSwitchToAuthor') === 'true'
  const hasAccess = Boolean(localStorage.getItem('token') && currentUser?.role && currentUser?.email)
  const navigate = useNavigate()
  const location = useLocation()
  const isHomePage = location.pathname === '/home'
  // Add these lines
  const { isSignedIn, user, isLoaded } = useUser();
  useEffect(() => {
    const themeFromStorage = localStorage.getItem('theme')
    if (themeFromStorage === 'dark') {
      setIsDarkTheme(true)
      document.body.classList.add('dark-theme')
    } else {
      setIsDarkTheme(false)
      document.body.classList.remove('dark-theme')
    }
  }, [])

  const handleSignOut = async () => {
    try {
      await signOut();
      // Clear local storage after successful sign out
      setCurrentUser(EMPTY_USER)
      localStorage.clear();
      navigate('/home')
    } catch (err) {
      console.error("Error signing out:", err);
    }
  };

  const handleGoHome = (e) => {
    e.preventDefault()
    setSwitchError('')
    navigate('/home')
  }

  const handleEnter = () => {
    if (!hasAccess) return
    if (currentUser.role === 'user') {
      navigate(`/user-profile/${currentUser.email}`)
      return
    }
    if (currentUser.role === 'author') {
      navigate(`/author-profile/${currentUser.email}`)
      return
    }
    if (currentUser.role === 'admin') {
      navigate(`/admin-profile/${currentUser.email}/users-authors`)
    }
  }

  const handleOpenProfile = () => {
    navigate('/profile')
  }

  const handleSwitchToAuthor = async () => {
    try {
      setSwitchError('')
      const rolePayload = {
        ...currentUser,
        role: 'author',
        firstName: currentUser?.firstName || user?.firstName || 'User',
        lastName: currentUser?.lastName || user?.lastName || currentUser?.firstName || user?.firstName || 'User',
        email: currentUser?.email || user?.emailAddresses?.[0]?.emailAddress || '',
        profileImageUrl: currentUser?.profileImageUrl || user?.imageUrl || ''
      }

      if (!rolePayload.email) {
        setSwitchError('Unable to switch role: missing user email')
        return
      }

      const res = await axiosInstance.post('/author-api/author', rolePayload)
      const { message, payload, token } = res.data
      if (message === 'author' && token) {
        setCurrentUser({ ...payload, role: 'author' })
        localStorage.setItem('currentuser', JSON.stringify({ ...payload, role: 'author' }))
        localStorage.setItem('token', token)
        localStorage.setItem('canSwitchToAuthor', 'true')
        if (currentUser?.role === 'admin') {
          navigate(`/admin-profile/${payload.email}/articles`)
        } else {
          navigate(`/author-profile/${payload.email}`)
        }
      } else {
        setSwitchError(message || 'Unable to switch role')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Unable to switch role'
      setSwitchError(msg)
    }
  }

  useEffect(() => {
    if (isDarkTheme) {
      document.body.classList.add('dark-theme')
      localStorage.setItem('theme', 'dark')
    } else {
      document.body.classList.remove('dark-theme')
      localStorage.setItem('theme', 'light')
    }
    window.dispatchEvent(new Event('themechange'))
  }, [isDarkTheme])

  const toggleTheme = () => {
    setIsDarkTheme((prev) => !prev)
  }

  useEffect(() => {
    const loadNotifications = async () => {
      if (!isLoaded || !isSignedIn || !hasAccess) {
        setUnreadCount(0)
        return
      }
      try {
        const res = await axiosInstance.get(`/user-api/notifications/${encodeURIComponent(currentUser.email)}`)
        if (res.data?.message === 'notifications') {
          const unread = (res.data.payload || []).filter((item) => item.isRead === false).length
          setUnreadCount(unread)
        }
      } catch {
        setUnreadCount(0)
      }
    }
    loadNotifications()
    window.addEventListener('notifications-updated', loadNotifications)
    return () => window.removeEventListener('notifications-updated', loadNotifications)
  }, [currentUser?.email, isSignedIn, isLoaded, hasAccess, location.pathname])

  return (
    <header className="header-wrap">
      <nav className="header d-flex justify-content-between align-items-center">
        <div className="d-flex justify-content-center align-items-center">
          <Link to="/home" className="brand-link" onClick={handleGoHome}>
            <img src={logo} alt="Blog logo" width="54" className="brand-logo" />
            <span className="brand-text">Neon Journal</span>
          </Link>
        </div>
        <ul className="d-flex justify-content-center align-items-center list-unstyled m-0">
          {!isLoaded ? (
            <li className="link me-2">Loading...</li>
          ) : !isSignedIn ? (
            <>
              <li>
                <button type="button" className="custom-btn me-2" onClick={toggleTheme}>
                  {isDarkTheme ? 'Light' : 'Dark'}
                </button>
              </li>
              <li>
                <Link to="/signin" className="link me-3">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/signup" className="link me-2">
                  Sign Up
                </Link>
              </li>
            </>
          ) : (
            <div className="d-flex justify-content-around align-items-center">
              <div className="user-button">
                <div className="user-avatar-wrap">
                  <button type="button" className="avatar-open-btn" onClick={handleOpenProfile}>
                    <img
                      src={user.imageUrl}
                      width="42"
                      className="rounded-circle"
                      alt=""
                    />
                  </button>
                  <p className="role">{currentUser.role}</p>
                </div>
                <p className="mb-0 user-name">{user.firstName}</p>
              </div>
              {/* Removed Switch to User button as authors can comment directly */}
              {currentUser?.role === 'user' && canSwitchToAuthor && (
                <button onClick={handleSwitchToAuthor} className="signout-btn me-2" type="button">
                  Switch to Author
                </button>
              )}
              {hasAccess && isHomePage && (
                <button onClick={handleEnter} className="add-article-btn me-2" type="button">
                  Explore Blog
                </button>
              )}
              <button type="button" className="custom-btn me-2" onClick={toggleTheme}>
                {isDarkTheme ? 'Light' : 'Dark'}
              </button>
              {hasAccess && (
                <button onClick={() => navigate('/notifications')} className="custom-btn me-2" type="button">
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                </button>
              )}
              <button onClick={handleSignOut} className="signout-btn">
                Sign Out
              </button>
            </div>
          )}
        </ul>
      </nav>
      {switchError && <p className="text-danger mt-2 mb-0 text-center">{switchError}</p>}
    </header>
  );
};

export default Header

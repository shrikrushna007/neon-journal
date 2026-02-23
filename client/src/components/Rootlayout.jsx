import React from 'react'
import Header from '../components/common/Header'
import Footer from '../components/common/Footer'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
// Import your Publishable Key
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Add your Clerk Publishable Key to the .env file')
}


function Rootlayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const isInsideDashboard = location.pathname.startsWith('/author-profile/')
    || location.pathname.startsWith('/user-profile/')
    || location.pathname.startsWith('/admin-profile/')

  const handleBack = () => {
    const authorArticleDetails = location.pathname.match(/^\/author-profile\/([^/]+)\/articles\/[^/]+$/)
    if (authorArticleDetails) {
      navigate(`/author-profile/${authorArticleDetails[1]}/articles`)
      return
    }

    const userArticleDetails = location.pathname.match(/^\/user-profile\/([^/]+)\/articles\/[^/]+$/)
    if (userArticleDetails) {
      navigate(`/user-profile/${userArticleDetails[1]}/articles`)
      return
    }

    const adminArticleDetails = location.pathname.match(/^\/admin-profile\/([^/]+)\/articles\/[^/]+$/)
    if (adminArticleDetails) {
      navigate(`/admin-profile/${adminArticleDetails[1]}/articles`)
      return
    }

    if (isInsideDashboard) {
      navigate('/home')
    } else if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/home')
    }
  }

  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
      <div className="app-shell">
        <Header />
        <main className="main-shell">
          <div className="container">
            {location.pathname !== '/home' && (
              <div className="mb-4">
                <button
                  type="button"
                  className="btn btn-sm btn-light border shadow-sm px-3 rounded-pill"
                  style={{ background: "var(--surface)", color: "var(--text-soft)", fontWeight: 600 }}
                  onClick={handleBack}
                  disabled={location.pathname === '/'}
                >
                  ← Back
                </button>
              </div>
            )}
          </div>
          <Outlet />
        </main>
        <Footer />
      </div>
    </ClerkProvider>
  )
}

export default Rootlayout

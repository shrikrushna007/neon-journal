import React from 'react'
import { SignIn } from '@clerk/clerk-react'

function Signin() {
  return (
    <div className='d-flex justify-content-center align-items-center' style={{ minHeight: "80vh" }}>
      <div className="card border-0 shadow-lg rounded-4 overflow-hidden" style={{ maxWidth: "1000px", width: "100%", background: "var(--surface)" }}>
        <div className="row g-0">
          <div className="col-md-6 d-none d-md-flex align-items-center justify-content-center bg-primary" style={{ background: "linear-gradient(135deg, var(--primary-soft) 0%, var(--primary) 100%)", position: "relative" }}>
            <div className="p-5 text-white text-center position-relative" style={{ zIndex: 1 }}>
              <h2 className="display-5 fw-bold mb-4" style={{ fontFamily: "Outfit, sans-serif" }}>Welcome Back.</h2>
              <p className="lead mb-0" style={{ letterSpacing: "0.05em" }}>Log in to access your personalized feed, resume your drafts, and continue the conversation.</p>
            </div>
            <div className="position-absolute w-100 h-100 top-0 start-0" style={{ background: "url('https://images.unsplash.com/photo-1550439062-609e1531270e?auto=format&fit=crop&w=1000&q=80') center/cover", opacity: 0.2 }}></div>
          </div>
          <div className="col-md-6 d-flex justify-content-center align-items-center p-5">
            <SignIn forceRedirectUrl="/role" fallbackRedirectUrl="/role" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Signin

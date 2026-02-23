import React from 'react'

function Blocked() {
  return (
    <div className="container mt-4">
      <div className="hero-shell">
        <p className="hero-kicker">ACCESS RESTRICTED</p>
        <h1 className="hero-title">You are blocked by admin</h1>
        <p className="hero-description">
          Your account is currently blocked. Please contact the admin to get unblocked.
        </p>
      </div>
    </div>
  )
}

export default Blocked

import React from 'react'
import { NavLink, Outlet } from 'react-router-dom';

function AuthorProfile() {
  return (
    <div className="author-profile container">
      <ul className="d-flex justify-content-center gap-3 list-unstyled fs-5 profile-tabs">
        <li className="nav-item">
          <NavLink to='articles' className="nav-link">Articles</NavLink>
        </li>
        <li className="nav-item">
          <NavLink to='article' className="nav-link">Create Article</NavLink>
        </li>
        <li className="nav-item">
          <NavLink to='bookmarks' className="nav-link">Bookmarks</NavLink>
        </li>
        <li className="nav-item">
          <NavLink to='analytics' className="nav-link">Analytics</NavLink>
        </li>
      </ul>
      <div className="mt-4">
        <Outlet />
      </div>
    </div>
  );
}

export default AuthorProfile

import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';

function UserProfile() {
  return (
    <div className="container">
      <div className="author-profile">
        <ul className="d-flex justify-content-center gap-3 list-unstyled fs-5 profile-tabs">
          <li className="nav-item">
            <NavLink to='articles' className="nav-link">Explore Articles</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to='bookmarks' className="nav-link">Bookmarks</NavLink>
          </li>
        </ul>
        <div className="mt-4">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default UserProfile;

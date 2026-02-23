import { StrictMode } from 'react'
import 'bootstrap/dist/css/bootstrap.css';
import { createRoot } from 'react-dom/client'
import './index.css'
import './premium-theme.css'
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom"
import Rootlayout from './components/Rootlayout.jsx'
import Home from './components/common/Home.jsx'
import Blocked from './components/common/Blocked.jsx'
import Signin from './components/common/Signin.jsx'
import Signup from './components/common/Signup.jsx'
import UserProfile from './components/user/UserProfile.jsx'
import AuthorProfile from './components/author/AuthorProfile.jsx'
import AdminProfile from './components/admin/AdminProfile.jsx'
import AdminManageUsers from './components/admin/AdminManageUsers.jsx'
import AdminModeration from './components/admin/AdminModeration.jsx'
import Articles from './components/common/Articles.jsx'
import ArticleByID from './components/common/ArticleByID.jsx'
import PostArticle from './components/author/PostArticle.jsx'
import UserAuthorContext from './context/UserAuthorContext.jsx'
import ProfileSettings from './components/common/ProfileSettings.jsx'
import Bookmarks from './components/common/Bookmarks.jsx'
import RouteError from './components/common/RouteError.jsx'
import Notifications from './components/common/Notifications.jsx'
import AuthorAnalytics from './components/author/AuthorAnalytics.jsx'
import TagArticles from './components/common/TagArticles.jsx'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => { })
      return
    }

    // Prevent stale cached UI while developing locally.
    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(registrations.map((registration) => registration.unregister()))
    const cacheKeys = await caches.keys()
    await Promise.all(cacheKeys.map((key) => caches.delete(key)))
  })
}

const browserRouterObj = createBrowserRouter([
  {
    path: "/",
    element: <Rootlayout />,
    errorElement: <RouteError />,
    children: [
      {
        path: "/",
        element: <Navigate to="/home" />
      },
      {
        path: "/home",
        element: <Home />
      },
      {
        path: "/role",
        element: <Home />
      },
      {
        path: "/blocked",
        element: <Blocked />
      },
      {
        path: "/signin",
        element: <Signin />
      },
      {
        path: "/signup",
        element: <Signup />
      },
      {
        path: "/profile",
        element: <ProfileSettings />
      },
      {
        path: "/notifications",
        element: <Notifications />
      },
      {
        path: "/tags/:tag",
        element: <TagArticles />
      },
      {
        path: "/user-profile/:email",
        element: <UserProfile />,
        children: [
          {
            path: "articles",
            element: <Articles />
          },
          {
            path: "bookmarks",
            element: <Bookmarks />
          },
          {
            path: "articles/:articleId",
            element: <ArticleByID />,
          },
          {
            path: "",
            element: <Navigate to="articles" />
          }
        ]
      },
      {
        path: "/author-profile/:email",
        element: <AuthorProfile />,
        children: [
          {
            path: "articles",
            element: <Articles />
          },
          {
            path: "bookmarks",
            element: <Bookmarks />
          },
          {
            path: "analytics",
            element: <AuthorAnalytics />
          },
          {
            path: "articles/:articleId",
            element: <ArticleByID />,
          },
          {
            path: 'article',
            element: <PostArticle />
          },
          {
            path: "",
            element: <Navigate to="articles" />
          }
        ]
      },
      {
        path: "/admin-profile/:email",
        element: <AdminProfile />,
        children: [
          {
            path: "users-authors",
            element: <AdminManageUsers />
          },
          {
            path: "moderation",
            element: <AdminModeration />
          },
          {
            path: "articles",
            element: <Articles />
          },
          {
            path: "bookmarks",
            element: <Bookmarks />
          },
          {
            path: "articles/:articleId",
            element: <ArticleByID />
          },
          {
            path: 'article',
            element: <PostArticle />
          },
          {
            path: "",
            element: <Navigate to="users-authors" />
          }
        ]
      },
      {
        path: "*",
        element: <RouteError notFound />
      }
    ]
  }
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <UserAuthorContext>
      <RouterProvider router={browserRouterObj} future={{ v7_startTransition: true }} />
    </UserAuthorContext>
  </StrictMode>,
)

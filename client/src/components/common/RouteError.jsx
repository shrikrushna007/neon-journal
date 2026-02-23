import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom'

function RouteError({ notFound = false }) {
  const routeError = useRouteError()
  const is404 = notFound || (routeError && isRouteErrorResponse(routeError) && routeError.status === 404)

  return (
    <div className="container mt-4">
      <div className="hero-shell text-center">
        <p className="hero-kicker">{is404 ? 'PAGE NOT FOUND' : 'SOMETHING WENT WRONG'}</p>
        <h1 className="hero-title">{is404 ? '404 - This page does not exist' : 'Unexpected application error'}</h1>
        <p className="hero-description">
          {is404
            ? 'The page URL is invalid or no longer available.'
            : 'An unexpected error occurred while loading this page. Please try again.'}
        </p>
        <Link to="/home" className="add-article-btn">Go to Home</Link>
      </div>
    </div>
  )
}

export default RouteError

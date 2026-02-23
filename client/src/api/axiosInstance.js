import axios from 'axios'

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'
})

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  config.__hadAuthToken = Boolean(token)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const message = String(error.response?.data?.message || '').toLowerCase()
    const hadAuthToken = Boolean(error.config?.__hadAuthToken)

    if (!hadAuthToken) {
      return Promise.reject(error)
    }

    if (status === 403 && message.includes('blocked')) {
      localStorage.removeItem('token')
      localStorage.removeItem('currentuser')
      window.location.href = '/blocked'
      return Promise.reject(error)
    }
    if (status === 401 || status === 403) {
      localStorage.removeItem('token')
      localStorage.removeItem('currentuser')
      window.location.href = '/home'
    }
    return Promise.reject(error)
  }
)

export default axiosInstance

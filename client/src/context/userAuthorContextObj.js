import { createContext } from 'react'

export const UserAuthorContextObj = createContext({
  currentUser: null,
  setCurrentUser: () => {}
})

import {useState} from 'react'
import { UserAuthorContextObj } from './userAuthorContextObj'

const EMPTY_USER = {
    firstName:"",
    lastName:"",
    email:"",
    profileImageUrl:"",
    role:""
}

function getInitialUser() {
    try {
        const savedUser = localStorage.getItem('currentuser');
        return savedUser ? JSON.parse(savedUser) : EMPTY_USER;
    } catch {
        return EMPTY_USER;
    }
}

function UserAuthorContext({ children }) {
    let [currentUser, setCurrentUser] = useState(getInitialUser)


  return (
    <UserAuthorContextObj.Provider value={{currentUser, setCurrentUser}}>
        {children}
    </UserAuthorContextObj.Provider>
  )
}

export default UserAuthorContext

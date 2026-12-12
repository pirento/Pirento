// Who is signed in, for every component: {user, ready, signIn, signOut, setUser}, and a staffer's read-only view of a
// customer's account (startView / endView; `viewing` holds the staffer's own session meanwhile).
import {createContext, useContext, useEffect, useState} from 'react';
import {accessTokenNow, flag, hasFlag, refresh, setAccessToken, setViewing} from './client';

const SessionContext = createContext(null);

export function SessionProvider({children}) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!hasFlag());
  const [viewing, setView] = useState(null); // {user, token} of the staffer while they view a customer

  useEffect(() => {
    if (!hasFlag()) return;
    refresh()
      .then(setUser, () => flag(false))
      .finally(() => setReady(true));
  }, []);

  const signIn = (token, nextUser) => {
    setAccessToken(token);
    flag(true);
    setUser(nextUser);
  };
  const signOut = () => {
    fetch('/api/auth/logout', {method: 'POST'}).catch(() => {});
    setAccessToken(null);
    flag(false);
    setUser(null);
  };

  const startView = (token, customer) => {
    setView({user, token: accessTokenNow()});
    setAccessToken(token);
    setViewing(true);
    setUser(customer);
  };
  const endView = () => {
    setAccessToken(viewing.token);
    setViewing(false);
    setUser(viewing.user);
    setView(null);
  };

  return (
    <SessionContext.Provider value={{user, ready, signIn, signOut, setUser, viewing, startView, endView}}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);

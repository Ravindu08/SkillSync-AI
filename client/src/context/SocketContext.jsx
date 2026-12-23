import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { getApiToken } from '../api/client';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, activeOrgId } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setConnected(false);
      }
      return;
    }

    const token = getApiToken();
    const s = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });

    s.on('connect', () => {
      setConnected(true);
      if (activeOrgId) {
        s.emit('org:join', { organizationId: activeOrgId });
      }
    });

    s.on('disconnect', () => setConnected(false));

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [user]);

  useEffect(() => {
    if (socket && connected && activeOrgId) {
      socket.emit('org:join', { organizationId: activeOrgId });
    }
  }, [socket, connected, activeOrgId]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);

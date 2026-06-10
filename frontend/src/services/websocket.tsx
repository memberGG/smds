import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import type { WebSocketEvents } from '../types';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5001';

interface WebSocketContextType {
  socket: Socket | null;
  connected: boolean;
  on: <K extends keyof WebSocketEvents>(
    event: K,
    callback: (data: WebSocketEvents[K]) => void
  ) => void;
  off: (event: string, callback?: Function) => void;
  emit: (event: string, data?: any) => void;
}

const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  connected: false,
  on: () => {},
  off: () => {},
  emit: () => {},
});

export const useWebSocket = () => useContext(WebSocketContext);

interface WebSocketProviderProps {
  children: ReactNode;
}

export const WebSocketProvider: React.FC<WebSocketProviderProps> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Create Socket.IO connection
    const newSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    newSocket.on('connect', () => {
      console.log('✅ WebSocket connected');
      setConnected(true);
      
      // Auto-join control room on connect
      newSocket.emit('join_control_room');
      console.log('📡 Sent join_control_room request');
    });

    newSocket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      setConnected(false);
    });

    newSocket.on('connection_response', (data: any) => {
      console.log('Connection response:', data);
    });

    newSocket.on('joined_room', (data: any) => {
      console.log('Joined room:', data.room);
    });

    // Debug: log all incoming events
    newSocket.onAny((event, ...args) => {
      console.log(`[WebSocket] Event: ${event}`, args);
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  // Memoize on/off/emit so their references only change when socket changes,
  // not on every render. This prevents consumers' useEffect from constantly
  // re-registering event handlers.
  const on = useCallback(<K extends keyof WebSocketEvents>(
    event: K,
    callback: (data: WebSocketEvents[K]) => void
  ) => {
    if (socket) {
      socket.on(event as string, callback);
    }
  }, [socket]);

  const off = useCallback((event: string, callback?: Function) => {
    if (socket) {
      if (callback) {
        socket.off(event, callback as any);
      } else {
        socket.off(event);
      }
    }
  }, [socket]);

  const emit = useCallback((event: string, data?: any) => {
    if (socket && connected) {
      socket.emit(event, data);
    }
  }, [socket, connected]);

  // Memoize context value so consumers don't re-render when unrelated state changes
  const contextValue = useMemo(
    () => ({ socket, connected, on, off, emit }),
    [socket, connected, on, off, emit]
  );

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  );
};

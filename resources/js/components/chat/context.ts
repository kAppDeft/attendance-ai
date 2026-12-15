import { createContext, useContext } from 'react';

/** Lets any signed-in screen open the chat with a question. */
export const ChatContext = createContext<{ ask: (message: string) => void }>({ ask: () => undefined });

export const useAsk = () => useContext(ChatContext).ask;

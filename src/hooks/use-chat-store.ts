import { create } from 'zustand';

interface Message {
  sender: 'user' | 'Eryx';
  text: string;
  timestamp: number;
}

type UserChats = Record<string, { messages: Record<string, Message> }>;

interface ChatState {
  chats: UserChats | null;
  setChats: (chats: UserChats | null) => void;
  selectedUserKey: string | null;
  setSelectedUserKey: (userKey: string | null) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  chats: null,
  setChats: (chats) => set({ chats }),
  selectedUserKey: null,
  setSelectedUserKey: (userKey) => set({ selectedUserKey: userKey }),
}));

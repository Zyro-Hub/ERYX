"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { database } from '@/lib/firebase';
import { ref, onValue, push, serverTimestamp, set } from 'firebase/database';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { SendHorizontal } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface Message {
  sender: 'user' | 'Eryx';
  text: string;
  timestamp: number;
}

const encodeEmail = (email: string) => {
  try {
    return btoa(email);
  } catch (e) {
    console.error("Failed to encode email: ", e);
    return email;
  }
};

export default function ChatPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  const scrollAreaViewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMounted(true);
    const storedEmail = localStorage.getItem('eryx-user-email');
    if (!storedEmail) {
      router.replace('/');
    } else {
      setEmail(storedEmail);
    }
  }, [router]);

  useEffect(() => {
    if (!email || !isMounted) return;

    const emailKey = encodeEmail(email);
    const chatRef = ref(database, `chats/${emailKey}/messages`);
    
    const unsubscribe = onValue(chatRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const messageList = Object.values(data) as Message[];
        messageList.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messageList);
      } else {
        const welcomeMessage: Message = {
          sender: 'Eryx',
          text: 'The Operator is listening...',
          timestamp: Date.now()
        };
        const messagesRef = ref(database, `chats/${emailKey}/messages`);
        const newMessageRef = push(messagesRef);
        set(newMessageRef, welcomeMessage);
      }
    });

    return () => unsubscribe();
  }, [email, isMounted]);
  
  useEffect(() => {
    if (scrollAreaViewportRef.current) {
      scrollAreaViewportRef.current.scrollTo({ top: scrollAreaViewportRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);


  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim() === '' || !email || !isMounted) return;

    const emailKey = encodeEmail(email);
    const messagesRef = ref(database, `chats/${emailKey}/messages`);
    const newMessageRef = push(messagesRef);

    set(newMessageRef, {
      sender: 'user',
      text: newMessage,
      timestamp: serverTimestamp(),
    });

    setNewMessage('');
  };
  
  if (!isMounted || !email) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-8 h-8 border-4 border-dashed rounded-full animate-spin border-accent"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      <header className="flex items-center justify-between p-4 border-b shrink-0">
        <h1 className="text-xl font-headline font-bold text-accent">Eryx Interface</h1>
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-accent" target="_blank">Admin</Link>
      </header>
      <ScrollArea className="flex-1" viewportRef={scrollAreaViewportRef}>
        <div className="p-4 space-y-6 max-w-4xl mx-auto">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={cn(
                'flex items-end gap-3',
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              {msg.sender === 'Eryx' && (
                <Avatar className="w-8 h-8">
                  <AvatarFallback className="bg-secondary text-secondary-foreground text-sm">E</AvatarFallback>
                </Avatar>
              )}
              <div
                className={cn(
                  'p-3 rounded-lg max-w-sm md:max-w-md lg:max-w-lg shadow-md',
                  msg.sender === 'user'
                    ? 'bg-primary text-primary-foreground rounded-br-none'
                    : 'bg-secondary text-secondary-foreground rounded-bl-none'
                )}
              >
                <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
              </div>
              {msg.sender === 'user' && (
                <Avatar className="w-8 h-8">
                  <AvatarFallback className="bg-accent text-accent-foreground text-sm">U</AvatarFallback>
                </Avatar>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>
      <footer className="p-4 border-t shrink-0">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2 max-w-4xl mx-auto">
          <Textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Enter your query..."
            className="flex-1 min-h-[40px] max-h-40 resize-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage(e);
              }
            }}
          />
          <Button type="submit" size="icon" disabled={!newMessage.trim()} aria-label="Send Message">
            <SendHorizontal />
          </Button>
        </form>
      </footer>
    </div>
  );
}

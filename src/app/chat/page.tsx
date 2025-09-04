"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { database } from '@/lib/firebase';
import { ref, onValue, push, serverTimestamp, set, update } from 'firebase/database';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { SendHorizontal, Check, CheckCheck, Copy } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface Message {
  id: string;
  sender: 'user' | 'Eryx';
  text: string;
  timestamp: number;
  readByAdmin: boolean;
  readByUser: boolean;
}

interface AdminStatus {
    status: 'active' | 'away' | 'busy' | 'offline';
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
  const { toast } = useToast();
  const [email, setEmail] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminStatus['status']>('offline');
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const scrollAreaViewportRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setIsMounted(true);
    const storedEmail = localStorage.getItem('eryx-user-email');
    if (!storedEmail) {
      router.replace('/');
    } else {
      setEmail(storedEmail);
    }
  }, [router]);
  
  const markEryxMessagesAsRead = (emailKey: string, currentMessages: Message[]) => {
      const updates: { [key: string]: boolean } = {};
      currentMessages.forEach(message => {
          if (message.sender === 'Eryx' && !message.readByUser) {
              updates[`chats/${emailKey}/messages/${message.id}/readByUser`] = true;
          }
      });

      if (Object.keys(updates).length > 0) {
          update(ref(database), updates);
      }
  };


  useEffect(() => {
    if (!email || !isMounted) return;

    const emailKey = encodeEmail(email);
    const chatRef = ref(database, `chats/${emailKey}/messages`);
    
    const unsubscribeChat = onValue(chatRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const messageList: Message[] = Object.entries(data).map(([id, msg]) => ({ ...(msg as Omit<Message, 'id'>), id }));
        messageList.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messageList);
        
        if (document.hasFocus()) {
          markEryxMessagesAsRead(emailKey, messageList);
        }
      } else {
        const welcomeMessage = {
          sender: 'Eryx',
          text: 'The Operator is listening...',
          timestamp: Date.now(),
          readByAdmin: true,
          readByUser: false
        };
        const messagesRef = ref(database, `chats/${emailKey}/messages`);
        const newMessageRef = push(messagesRef);
        set(newMessageRef, welcomeMessage);
      }
    });

    const adminStatusRef = ref(database, 'admin/status');
    const unsubscribeStatus = onValue(adminStatusRef, (snapshot) => {
        const data = snapshot.val();
        setAdminStatus(data?.status || 'offline');
    });

    const handleFocus = () => {
        setMessages(currentMessages => {
            if (emailKey && currentMessages.length > 0) {
                markEryxMessagesAsRead(emailKey, currentMessages);
            }
            return currentMessages;
        });
    };
    window.addEventListener('focus', handleFocus);

    return () => {
        unsubscribeChat();
        unsubscribeStatus();
        window.removeEventListener('focus', handleFocus);
    };
  }, [email, isMounted]);
  
  useEffect(() => {
    if (scrollAreaViewportRef.current) {
      scrollAreaViewportRef.current.scrollTo({ top: scrollAreaViewportRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      const maxHeight = 160; // Corresponds to max-h-40
      textareaRef.current.style.height = `${Math.min(scrollHeight, maxHeight)}px`;
    }
  }, [newMessage]);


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
      readByAdmin: false,
      readByUser: false,
    });

    setNewMessage('');
  };

  const handleCopyMessage = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Message copied to clipboard." });
    setSelectedMessageId(null);
  };

  const statusConfig = {
    active: { text: 'Online', color: 'text-green-400', glow: 'shadow-[0_0_10px_theme(colors.green.400)]' },
    away: { text: 'Away', color: 'text-yellow-400', glow: 'shadow-[0_0_10px_theme(colors.yellow.400)]' },
    busy: { text: 'Busy', color: 'text-red-400', glow: 'shadow-[0_0_10px_theme(colors.red.400)]' },
    offline: { text: 'Offline', color: 'text-gray-500', glow: 'shadow-none' },
  }
  
  if (!isMounted || !email) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background glowing-grid">
        <div className="w-8 h-8 border-4 border-dashed rounded-full animate-spin border-accent"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background text-foreground glowing-grid">
      <header className="flex items-center justify-between p-4 border-b shrink-0 border-accent/20 bg-background/50 backdrop-blur-sm z-10">
        <h1 className="text-xl font-headline font-bold text-accent tracking-widest">ERYX - Admin</h1>
        <div className="flex items-center gap-2 text-sm font-code">
            <span className={cn('text-muted-foreground')}>Operator:</span> 
            <span className={cn(statusConfig[adminStatus].color)}>{statusConfig[adminStatus].text}</span>
            <div className={cn('w-2 h-2 rounded-full', statusConfig[adminStatus].color.replace('text-', 'bg-'), statusConfig[adminStatus].glow)}></div>
        </div>
      </header>
      <ScrollArea className="flex-1" viewportRef={scrollAreaViewportRef}>
        <div className="p-4 space-y-6 max-w-4xl mx-auto">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex items-end gap-3 animate-fade-in group',
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              {msg.sender === 'Eryx' && (
                <Avatar className="w-8 h-8 border-2 border-accent/50">
                  <AvatarFallback className="bg-accent/20 text-accent font-bold text-sm">E</AvatarFallback>
                </Avatar>
              )}
              <div 
                className="flex flex-col gap-1 items-start cursor-pointer relative"
                onClick={() => setSelectedMessageId(selectedMessageId === msg.id ? null : msg.id)}
              >
                 {selectedMessageId === msg.id && (
                  <Button
                      size="icon"
                      variant="ghost"
                      className={cn(
                          'absolute h-8 w-8 rounded-full bg-background/50 backdrop-blur-sm z-10',
                           msg.sender === 'user' ? '-top-2 -left-2' : '-top-2 -right-2'
                      )}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyMessage(msg.text);
                      }}
                  >
                      <Copy className="w-4 h-4 text-foreground" />
                  </Button>
                )}
                  <div
                    className={cn(
                      'p-3 rounded-lg max-w-sm md:max-w-md lg:max-w-lg shadow-lg backdrop-blur-lg',
                      msg.sender === 'user'
                        ? 'bg-primary/50 border border-primary/30 text-primary-foreground rounded-br-none'
                        : 'bg-secondary/50 border border-secondary/30 text-secondary-foreground rounded-bl-none'
                    )}
                  >
                    <p className="text-sm whitespace-pre-wrap font-code">{msg.text}</p>
                  </div>
              </div>
              
              {msg.sender === 'user' && (
                <div className="flex flex-col gap-1 items-end self-end">
                    <Avatar className="w-8 h-8 border-2 border-primary/50">
                      <AvatarFallback className="bg-primary/20 text-primary-foreground font-bold text-sm">U</AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-1 text-muted-foreground">
                        {msg.readByAdmin ? 
                            <CheckCheck className="w-4 h-4 text-blue-400" /> : 
                            <Check className="w-4 h-4" />
                        }
                    </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>
      <footer className="shrink-0 border-t border-accent/20 bg-background/50 backdrop-blur-sm z-10">
        <div className="max-w-4xl mx-auto p-2 sm:p-3 lg:p-4">
            <form onSubmit={handleSendMessage} className="flex items-end gap-2">
            <Textarea
                ref={textareaRef}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="> Enter your query..."
                className="flex-1 max-h-40 resize-none bg-secondary/30 border-accent/30 focus:border-accent font-code text-base py-2.5 px-3"
                rows={1}
                onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage(e);
                }
                }}
            />
            <Button type="submit" size="icon" disabled={!newMessage.trim()} aria-label="Send Message" className="h-10 w-10 shrink-0 bg-accent hover:bg-accent/90">
                <SendHorizontal />
            </Button>
            </form>
        </div>
        <div className="pb-safe"></div>
      </footer>
    </div>
  );
}

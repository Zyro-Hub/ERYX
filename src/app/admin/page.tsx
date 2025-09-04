"use client";

import { useState, useEffect, useRef } from 'react';
import { database } from '@/lib/firebase';
import { ref, onValue, push, serverTimestamp, set } from 'firebase/database';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Bot, Loader2, SendHorizontal, User, ArrowLeft } from 'lucide-react';
import { getAdminAISuggestions } from '@/ai/flows/admin-ai-suggestions';
import { useIsMobile } from '@/hooks/use-mobile';
import { useToast } from '@/hooks/use-toast';

interface Message {
  sender: 'user' | 'Eryx';
  text: string;
  timestamp: number;
}

type UserChats = Record<string, { messages: Record<string, Message> }>;

const decodeEmail = (encodedEmail: string) => {
    try {
        return atob(encodedEmail);
    } catch (e) {
        return "Invalid Email";
    }
}

export default function AdminDashboard() {
  const [chats, setChats] = useState<UserChats | null>(null);
  const [selectedUserKey, setSelectedUserKey] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const scrollAreaViewportRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const { toast } = useToast();

  useEffect(() => {
    setIsMounted(true);
    const chatsRef = ref(database, 'chats');
    const unsubscribe = onValue(chatsRef, (snapshot) => {
      setChats(snapshot.val());
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (selectedUserKey && chats && isMounted) {
      const chat = chats[selectedUserKey];
      if (chat && chat.messages) {
        const messageList = Object.values(chat.messages).sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messageList);
      } else {
        setMessages([]);
      }
    } else {
        setMessages([]);
    }
  }, [selectedUserKey, chats, isMounted]);

  useEffect(() => {
    if (scrollAreaViewportRef.current) {
      scrollAreaViewportRef.current.scrollTo({ top: scrollAreaViewportRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  const handleSelectUser = (userKey: string) => {
    setSelectedUserKey(userKey);
    setAiSuggestions([]);
    setReply('');
  }

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (reply.trim() === '' || !selectedUserKey) return;
    
    const messagesRef = ref(database, `chats/${selectedUserKey}/messages`);
    const newMessageRef = push(messagesRef);

    set(newMessageRef, {
      sender: 'Eryx',
      text: reply,
      timestamp: serverTimestamp(),
    });
    setReply('');
    setAiSuggestions([]);
  };

  const handleGetSuggestions = async () => {
    const lastUserMessage = [...messages].reverse().find(msg => msg.sender === 'user');
    if (!lastUserMessage) {
        toast({ variant: 'destructive', title: 'Error', description: 'No user message to generate suggestions for.' });
        return;
    }
    
    setIsAiLoading(true);
    setAiSuggestions([]);
    try {
        const result = await getAdminAISuggestions({ query: lastUserMessage.text });
        if (result && result.suggestions) {
            setAiSuggestions(result.suggestions);
        }
    } catch (error) {
        console.error("AI suggestion error:", error);
        toast({ variant: 'destructive', title: 'AI Error', description: 'Failed to get AI suggestions.' });
    } finally {
        setIsAiLoading(false);
    }
  };

  const userList = chats ? Object.keys(chats) : [];

  const UserListPanel = (
    <aside className={cn(
        "flex flex-col border-b md:border-b-0 md:border-r",
        "w-full md:w-1/4 md:min-w-[250px] md:max-w-[350px]",
        isMobile && selectedUserKey && 'hidden'
    )}>
       <header className="p-4 border-b">
          <h2 className="text-xl font-bold">Active Users</h2>
        </header>
        <ScrollArea className="flex-1">
          <nav className="p-2 space-y-1">
            {isMounted && userList.length > 0 ? userList.map(userKey => (
              <Button
                key={userKey}
                variant="ghost"
                onClick={() => handleSelectUser(userKey)}
                className={cn(
                  'w-full justify-start',
                  selectedUserKey === userKey && 'bg-accent text-accent-foreground'
                )}
              >
                <User className="mr-2 h-4 w-4" />
                <span className="truncate">{decodeEmail(userKey)}</span>
              </Button>
            )) : <p className="p-4 text-sm text-muted-foreground">{isMounted ? 'No active users.' : 'Loading users...'}</p>}
          </nav>
        </ScrollArea>
    </aside>
  );

  const ChatPanel = (
     <main className={cn(
        "flex-1 flex flex-col",
        isMobile && !selectedUserKey && 'hidden'
    )}>
        {selectedUserKey ? (
          <>
            <header className="p-4 border-b flex items-center shrink-0">
                {isMobile && <Button variant="ghost" size="icon" className="mr-2" onClick={() => setSelectedUserKey(null)}><ArrowLeft/></Button>}
                <h3 className="text-lg font-semibold truncate">{decodeEmail(selectedUserKey)}</h3>
            </header>
            <ScrollArea className="flex-1" viewportRef={scrollAreaViewportRef}>
              <div className="p-4 space-y-6">
                {messages.map((msg, index) => (
                  <div key={index} className={cn('flex items-end gap-3', msg.sender === 'user' ? 'justify-end' : 'justify-start')}>
                    {msg.sender === 'Eryx' && <Avatar className="w-8 h-8"><AvatarFallback className="bg-secondary text-secondary-foreground text-sm">E</AvatarFallback></Avatar>}
                    <div className={cn('p-3 rounded-lg max-w-lg shadow-md', msg.sender === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground')}>
                      <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    {msg.sender === 'user' && <Avatar className="w-8 h-8"><AvatarFallback className="bg-accent text-accent-foreground text-sm">U</AvatarFallback></Avatar>}
                  </div>
                ))}
              </div>
            </ScrollArea>
            <footer className="p-4 border-t bg-background/50 backdrop-blur-sm shrink-0">
              <div className="space-y-2">
                {(isAiLoading || aiSuggestions.length > 0) && (
                    <div className="p-3 rounded-md border">
                        <h4 className="text-sm font-semibold mb-2 flex items-center"><Bot className="mr-2 h-4 w-4"/> AI Suggestions</h4>
                        {isAiLoading && <div className="flex items-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Generating...</div>}
                        <div className="flex flex-wrap gap-2">
                        {aiSuggestions.map((s, i) => (
                            <Button key={i} variant="outline" size="sm" onClick={() => setReply(s)}>{s}</Button>
                        ))}
                        </div>
                    </div>
                )}
                <form onSubmit={handleReply} className="flex items-start gap-2">
                    <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply as Eryx..." className="flex-1" />
                    <div className="flex flex-col gap-2">
                        <Button type="submit" disabled={!reply.trim()}><SendHorizontal className="mr-2 h-4 w-4" /> Reply</Button>
                        <Button type="button" variant="secondary" onClick={handleGetSuggestions} disabled={isAiLoading || messages.filter(m=>m.sender==='user').length === 0}><Bot className="mr-2 h-4 w-4"/> Get Suggestions</Button>
                    </div>
                </form>
              </div>
            </footer>
          </>
        ) : (
          <div className="hidden md:flex flex-1 items-center justify-center">
            <p className="text-muted-foreground">Select a user to view their chat.</p>
          </div>
        )}
      </main>
  );

  return (
    <div className="h-screen flex flex-col md:flex-row text-foreground bg-background overflow-hidden">
      {UserListPanel}
      {ChatPanel}
    </div>
  );
}

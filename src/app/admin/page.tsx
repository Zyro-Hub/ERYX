"use client";

import { useState, useEffect, useRef } from 'react';
import { database } from '@/lib/firebase';
import { ref, onValue, push, serverTimestamp, set, query, orderByChild, limitToLast, get, update } from 'firebase/database';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Bot, Loader2, SendHorizontal, User, ArrowLeft, MessageSquareText, Search, CircleUser, ShieldCheck, Terminal, LogOut, Radio, Send, Users, Check, CheckCheck } from 'lucide-react';
import { getAdminAISuggestions } from '@/ai/flows/admin-ai-suggestions';
import { useIsMobile } from '@/hooks/use-mobile';
import { useToast } from '@/hooks/use-toast';
import { useChatStore } from '@/hooks/use-chat-store';
import { formatDistanceToNow } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Message {
  id: string;
  sender: 'user' | 'Eryx';
  text: string;
  timestamp: number;
  readByAdmin: boolean;
  readByUser: boolean;
}

interface ChatListItem {
    userKey: string;
    email: string;
    lastMessage: string;
    lastMessageTimestamp: number | null;
    unreadCount: number;
}

type AdminStatus = 'active' | 'away' | 'busy' | 'offline';

const decodeEmail = (encodedEmail: string) => {
    try {
        return atob(encodedEmail);
    } catch (e) {
        console.warn(`Could not decode email key: ${encodedEmail}`, e);
        return encodedEmail.replace(/_/g, '.');
    }
}

const AdminPasswordGate = ({ onAuthenticated }: { onAuthenticated: () => void }) => {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (password === 'god_eryx') {
            sessionStorage.setItem('eryx-admin-auth', 'true');
            onAuthenticated();
        } else {
            setError('ACCESS DENIED.');
            setPassword('');
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
            <Card className="w-full max-w-sm bg-secondary/30 backdrop-blur-lg border-accent/20 animate-fade-in shadow-2xl shadow-accent/10">
                <CardHeader>
                    <CardTitle className="flex items-center gap-3 text-2xl font-headline text-accent">
                        <ShieldCheck className="w-8 h-8"/>
                        Operator Authentication
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <p className="text-sm text-muted-foreground">Enter access credentials to proceed.</p>
                        <div className="relative">
                            <Terminal className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-accent/70" />
                            <Input
                                ref={inputRef}
                                type="password"
                                placeholder="Credentials..."
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="pl-10 bg-background/50 border-accent/30 focus:border-accent focus:ring-accent"
                                aria-label="Password"
                            />
                        </div>
                        <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                            Authenticate
                        </Button>
                        {error && <p className="text-sm font-code text-destructive text-center pt-2">{error}</p>}
                    </form>
                </CardContent>
            </Card>
        </div>
    )
}

function AdminDashboard() {
  const { chats, setChats, selectedUserKey, setSelectedUserKey } = useChatStore();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [chatList, setChatList] = useState<ChatListItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [adminStatus, setAdminStatus] = useState<AdminStatus>('active');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [isBroadcastDialogOpen, setIsBroadcastDialogOpen] = useState(false);

  const scrollAreaViewportRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const { toast } = useToast();

  useEffect(() => {
      if (sessionStorage.getItem('eryx-admin-auth') === 'true') {
          setIsAuthenticated(true);
      }
      setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const chatsRef = ref(database, 'chats');
    const unsubscribe = onValue(chatsRef, (snapshot) => {
      setChats(snapshot.val());
    });

    const adminStatusRef = ref(database, 'admin/status');
    const unsubscribeStatus = onValue(adminStatusRef, (snapshot) => {
        const data = snapshot.val();
        if (data?.status) {
            setAdminStatus(data.status);
        }
    });

    return () => {
        unsubscribe();
        unsubscribeStatus();
    }
  }, [isAuthenticated, setChats]);
  
  const markMessagesAsRead = (userKey: string) => {
    if (!chats || !userKey) return;
    const userChat = chats[userKey];
    if (!userChat || !userChat.messages) return;

    const updates: { [key: string]: boolean } = {};
    Object.entries(userChat.messages).forEach(([messageId, message]) => {
      if (message.sender === 'user' && !message.readByAdmin) {
        updates[`chats/${userKey}/messages/${messageId}/readByAdmin`] = true;
      }
    });

    if (Object.keys(updates).length > 0) {
      update(ref(database), updates);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !chats) {
        setChatList([]);
        return;
    }

    const processChatList = () => {
        const list: ChatListItem[] = Object.keys(chats).map((userKey) => {
            const userChat = chats[userKey];
            let lastMessageText = 'No messages yet...';
            let lastMessageTimestamp: number | null = null;
            let unreadCount = 0;
            
            if (userChat.messages) {
                const messageEntries = Object.entries(userChat.messages);
                if (messageEntries.length > 0) {
                    const [lastMessageKey, lastMessage] = messageEntries[messageEntries.length - 1];
                    if (lastMessage.text && lastMessage.timestamp) {
                         lastMessageText = lastMessage.text;
                         lastMessageTimestamp = lastMessage.timestamp;
                    }
                }
                unreadCount = messageEntries.filter(([, msg]) => msg.sender === 'user' && !msg.readByAdmin).length;
            }

            return {
                userKey,
                email: decodeEmail(userKey),
                lastMessage: lastMessageText,
                lastMessageTimestamp,
                unreadCount,
            };
        });
        
        list.sort((a, b) => (b.lastMessageTimestamp || 0) - (a.lastMessageTimestamp || 0));
        setChatList(list);
    };

    processChatList();
  }, [chats, isAuthenticated]);

  useEffect(() => {
    if (selectedUserKey && chats && isMounted && isAuthenticated) {
      const chat = chats[selectedUserKey];
      if (chat && chat.messages) {
        const messageList = Object.entries(chat.messages).map(([id, msg]) => ({...msg, id})).sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messageList);
        markMessagesAsRead(selectedUserKey);
      } else {
        setMessages([]);
      }
    } else {
        setMessages([]);
    }
  }, [selectedUserKey, chats, isMounted, isAuthenticated]);

  useEffect(() => {
    if (scrollAreaViewportRef.current) {
      scrollAreaViewportRef.current.scrollTo({ top: scrollAreaViewportRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);
  
  const handleAdminStatusChange = (status: AdminStatus) => {
    const statusRef = ref(database, 'admin/status');
    set(statusRef, { status, timestamp: serverTimestamp() });
    setAdminStatus(status);
  }

  const handleBroadcast = async () => {
    if (broadcastMessage.trim() === '' || !chats) return;

    const message = {
        sender: 'Eryx',
        text: `[BROADCAST] ${broadcastMessage}`,
        timestamp: serverTimestamp(),
        readByAdmin: true,
        readByUser: false,
    };

    for (const userKey in chats) {
        const newMessageRef = push(ref(database, `chats/${userKey}/messages`));
        await set(newMessageRef, message);
    }

    toast({ title: 'Broadcast Sent', description: 'Your message has been sent to all users.' });
    setBroadcastMessage('');
    setIsBroadcastDialogOpen(false);
  }

  const handleSelectUser = (userKey: string) => {
    setSelectedUserKey(userKey);
    setAiSuggestions([]);
    setReply('');
    markMessagesAsRead(userKey);
  }
  
  const handleLogout = () => {
      sessionStorage.removeItem('eryx-admin-auth');
      setIsAuthenticated(false);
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
      readByAdmin: true,
      readByUser: false,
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

    if(lastUserMessage.text.startsWith('[BROADCAST]')){
        toast({ variant: 'destructive', title: 'Error', description: 'Cannot get suggestions for a broadcast message.' });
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

  const filteredChatList = chatList.filter(chat => 
    chat.email.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  if (!isMounted) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-background">
          <div className="w-8 h-8 border-4 border-dashed rounded-full animate-spin border-accent"></div>
        </div>
      );
  }

  if (!isAuthenticated) {
      return <AdminPasswordGate onAuthenticated={() => setIsAuthenticated(true)} />;
  }

  const UserListPanel = (
    <aside className={cn(
        "flex flex-col bg-secondary/20 backdrop-blur-xl border-r border-border/50",
        "w-full md:w-[320px] lg:w-[380px] shrink-0",
        isMobile && selectedUserKey ? 'hidden' : 'h-full md:h-screen'
    )}>
       <header className="p-4 space-y-4 shrink-0 border-b border-border/50">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold flex items-center gap-3"><CircleUser className="text-accent"/> Operator Console</h2>
                <Button variant="ghost" size="icon" onClick={handleLogout}><LogOut className="text-muted-foreground hover:text-accent"/></Button>
            </div>
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Search users..." 
                        className="pl-9 bg-background/50 border-border/60 focus:bg-background/80"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <Dialog open={isBroadcastDialogOpen} onOpenChange={setIsBroadcastDialogOpen}>
                    <DialogTrigger asChild>
                        <Button variant="outline" size="icon" className="shrink-0"><Users/></Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Broadcast to All Users</DialogTitle></DialogHeader>
                        <Textarea 
                            placeholder="Your message..." 
                            value={broadcastMessage}
                            onChange={(e) => setBroadcastMessage(e.target.value)}
                        />
                        <DialogFooter>
                            <Button onClick={handleBroadcast} disabled={!broadcastMessage.trim()}>
                                <Send className="mr-2"/> Send Broadcast
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
       </header>
       <ScrollArea className="flex-1">
            <nav className="p-2 space-y-1">
                {isMounted && filteredChatList.length > 0 ? filteredChatList.map(chat => {
                    const emailInitial = chat.email?.[0]?.toUpperCase() || 'U';
                    const isSelected = selectedUserKey === chat.userKey;
                    
                    return (
                        <button
                            key={chat.userKey}
                            onClick={() => handleSelectUser(chat.userKey)}
                            className={cn(
                                'w-full text-left p-3 rounded-lg transition-all duration-300 ease-in-out',
                                'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                                isSelected 
                                    ? 'bg-gradient-to-r from-primary/50 to-accent/30 shadow-lg border-l-4 border-accent' 
                                    : 'hover:bg-secondary/50 transform hover:scale-[1.02] active:scale-[1.01]',
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <Avatar className={cn(
                                    'w-10 h-10 text-lg transition-all relative',
                                    isSelected ? 'bg-accent text-accent-foreground ring-2 ring-accent/50 ring-offset-2 ring-offset-background' : 'bg-secondary'
                                )}>
                                    <AvatarFallback>{emailInitial}</AvatarFallback>
                                    {chat.unreadCount > 0 && (
                                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full text-xs flex items-center justify-center font-bold">
                                            {chat.unreadCount}
                                        </div>
                                    )}
                                </Avatar>
                                <div className="flex-1 overflow-hidden">
                                    <div className="flex items-center justify-between">
                                        <h3 className={cn(
                                            'font-semibold truncate',
                                            isSelected ? 'text-foreground' : 'text-foreground/90'
                                        )}>{chat.email}</h3>
                                        {chat.lastMessageTimestamp && (
                                            <p className={cn(
                                                'text-xs shrink-0 ml-2',
                                                isSelected ? 'text-foreground/70' : 'text-muted-foreground'
                                            )}>{formatDistanceToNow(new Date(chat.lastMessageTimestamp), { addSuffix: true })}</p>
                                        )}
                                    </div>
                                    <p className={cn(
                                        'text-sm truncate mt-0.5',
                                        isSelected ? 'text-foreground/80' : 'text-muted-foreground',
                                        chat.unreadCount > 0 && !isSelected && 'font-bold text-foreground/90'
                                    )}>{chat.lastMessage}</p>
                                </div>
                            </div>
                        </button>
                    )
                }) : (
                    <div className="p-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-4">
                        <MessageSquareText className="w-10 h-10" />
                        {isMounted ? (searchTerm ? 'No users found.' : 'No active chats.') : 'Loading chats...'}
                    </div>
                )}
            </nav>
        </ScrollArea>
        <footer className="p-2 border-t border-border/50">
            <Select onValueChange={handleAdminStatusChange} value={adminStatus}>
                <SelectTrigger className="w-full bg-background/50">
                    <SelectValue placeholder="Set your status..." />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="away">Away</SelectItem>
                    <SelectItem value="busy">Busy</SelectItem>
                    <SelectItem value="offline">Offline</SelectItem>
                </SelectContent>
            </Select>
        </footer>
    </aside>
  );

  const ChatPanel = (
     <main className={cn(
        "flex-1 flex flex-col",
        isMobile && !selectedUserKey && 'hidden'
    )}>
        {selectedUserKey ? (
          <>
            <header className="p-4 border-b border-border/50 flex items-center shrink-0">
                {isMobile && <Button variant="ghost" size="icon" className="mr-2" onClick={() => setSelectedUserKey(null)}><ArrowLeft/></Button>}
                <Avatar className="w-8 h-8 mr-3"><AvatarFallback className="bg-accent text-accent-foreground text-sm">U</AvatarFallback></Avatar>
                <h3 className="text-lg font-semibold truncate">{decodeEmail(selectedUserKey)}</h3>
            </header>
            <ScrollArea className="flex-1 bg-background/95" viewportRef={scrollAreaViewportRef}>
              <div className="p-4 space-y-6">
                {messages.map((msg) => (
                  <div key={msg.id} className={cn('flex items-end gap-3', msg.sender === 'user' ? 'justify-end' : 'justify-start')}>
                    {msg.sender === 'Eryx' && <Avatar className="w-8 h-8"><AvatarFallback className="bg-secondary text-secondary-foreground text-sm">E</AvatarFallback></Avatar>}
                    <div className="flex flex-col gap-1 items-end">
                      <div className={cn(
                          'p-3 rounded-lg max-w-lg shadow-md', 
                          msg.sender === 'user' ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-secondary text-secondary-foreground rounded-bl-none',
                          'transition-all duration-300 ease-out animate-fade-in'
                      )}>
                        <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                      </div>
                      {msg.sender === 'Eryx' && (
                        <div className="flex items-center gap-1">
                          {msg.readByUser ? 
                            <CheckCheck className="w-4 h-4 text-blue-400" /> : 
                            <Check className="w-4 h-4 text-muted-foreground" />
                          }
                        </div>
                      )}
                    </div>
                    {msg.sender === 'user' && <Avatar className="w-8 h-8"><AvatarFallback className="bg-accent text-accent-foreground text-sm">U</AvatarFallback></Avatar>}
                  </div>
                ))}
              </div>
            </ScrollArea>
            <footer className="p-4 border-t border-border/50 bg-background/50 backdrop-blur-sm shrink-0">
              <div className="space-y-2">
                {(isAiLoading || aiSuggestions.length > 0) && (
                    <div className="p-3 rounded-md border border-border/50">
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
                    <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply as Eryx..." className="flex-1 bg-background" />
                    <div className="flex flex-col gap-2">
                        <Button type="submit" disabled={!reply.trim()}><SendHorizontal className="mr-2 h-4 w-4" /> Reply</Button>
                        <Button type="button" variant="secondary" onClick={handleGetSuggestions} disabled={isAiLoading || messages.filter(m=>m.sender==='user').length === 0}><Bot className="mr-2 h-4 w-4"/> Suggest</Button>
                    </div>
                </form>
              </div>
            </footer>
          </>
        ) : (
          <div className="hidden md:flex flex-1 items-center justify-center">
             <div className="text-center text-muted-foreground">
                <MessageSquareText className="mx-auto h-12 w-12" />
                <h2 className="mt-2 text-lg font-medium">Select a chat</h2>
                <p className="mt-1 text-sm">Choose a conversation from the left panel to start chatting.</p>
            </div>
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

export default AdminDashboard;

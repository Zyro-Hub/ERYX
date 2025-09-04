"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import WelcomeAnimation from '@/components/welcome-animation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ArrowRight, Terminal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

export default function HomePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedEmail = localStorage.getItem('eryx-user-email');
    if (storedEmail) {
      router.replace('/chat');
    } else {
      setIsLoading(false);
    }
  }, [router]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      localStorage.setItem('eryx-user-email', email);
      router.push('/chat');
    } else {
      toast({
        variant: "destructive",
        title: "Invalid Email",
        description: "Please enter a valid email address.",
      })
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-8 h-8 border-4 border-dashed rounded-full animate-spin border-accent"></div>
      </div>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md space-y-8">
        <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <WelcomeAnimation
            text="Welcome, Seeker. Identify to proceed."
            onFinished={() => setShowForm(true)}
          />
        </div>

        {showForm && (
          <Card className="border-accent/20 bg-secondary/20 shadow-2xl shadow-accent/10 animate-fade-in" style={{ animationDelay: '0.5s' }}>
            <CardContent className="pt-6">
              <form onSubmit={handleLogin} className="flex gap-2">
                <div className="relative flex-1">
                   <Terminal className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-accent/70" />
                    <Input
                      type="email"
                      placeholder="your.email@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="text-base pl-10 bg-transparent"
                      aria-label="Email Address"
                    />
                </div>
                <Button type="submit" size="icon" aria-label="Proceed" className="bg-accent hover:bg-accent/90 text-accent-foreground">
                  <ArrowRight />
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}

"use client";

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

const WelcomeAnimation = ({ text, onFinished }: { text: string; onFinished: () => void }) => {
  const [displayedText, setDisplayedText] = useState('');
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    if (displayedText.length < text.length) {
      timeoutId = setTimeout(() => {
        setDisplayedText(text.substring(0, displayedText.length + 1));
      }, 50); // Typing speed
    } else {
      setTimeout(() => setShowCursor(false), 500);
      timeoutId = setTimeout(onFinished, 1200); // Wait a bit after finishing
    }
    return () => clearTimeout(timeoutId);
  }, [displayedText, text, onFinished]);
  
  const [flicker, setFlicker] = useState(true);
  useEffect(()=> {
      const flickerInterval = setInterval(()=> {
          setFlicker(prev => !prev);
      }, 150)
      return () => clearInterval(flickerInterval);
  },[])

  return (
    <div className="flex items-center justify-center min-h-[60px] font-code">
        <h1 className="text-2xl md:text-3xl font-mono text-center font-medium text-accent/90">
        {'>'} {displayedText}
        {showCursor && <span className={cn("inline-block h-6 w-2 ml-1 bg-accent", flicker && "opacity-0")} aria-hidden="true"></span>}
        </h1>
    </div>
  );
};

export default WelcomeAnimation;

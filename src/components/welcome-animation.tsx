"use client";

import { useState, useEffect } from 'react';

const WelcomeAnimation = ({ text, onFinished }: { text: string; onFinished: () => void }) => {
  const [displayedText, setDisplayedText] = useState('');
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    if (displayedText.length < text.length) {
      timeoutId = setTimeout(() => {
        setDisplayedText(text.substring(0, displayedText.length + 1));
      }, 70); // Typing speed
    } else {
      setShowCursor(false);
      timeoutId = setTimeout(onFinished, 700); // Wait a bit after finishing
    }
    return () => clearTimeout(timeoutId);
  }, [displayedText, text, onFinished]);

  return (
    <div className="flex items-center justify-center min-h-[60px]">
        <h1 className="text-2xl md:text-4xl font-headline text-center font-medium text-foreground/80">
        {displayedText}
        {showCursor && <span className="inline-block h-8 w-1 ml-2 bg-accent animate-pulse" aria-hidden="true"></span>}
        </h1>
    </div>
  );
};

export default WelcomeAnimation;

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function BooksCarousel({ children }: { children: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const firstCard = viewport.querySelector<HTMLElement>(".home-book-card");
      if (!firstCard) return;
      const styles = window.getComputedStyle(viewport);
      const gap = Number.parseFloat(styles.columnGap || styles.gap || "0") || 0;
      const step = firstCard.getBoundingClientRect().width + gap;
      const atEnd = viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 8;
      viewport.scrollTo({ left: atEnd ? 0 : viewport.scrollLeft + step, behavior: "smooth" });
    }, 2800);
    return () => window.clearInterval(timer);
  }, [paused]);

  useEffect(() => () => {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
  }, []);

  function pauseForInteraction() {
    setPaused(true);
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), 4500);
  }

  return (
    <div
      ref={viewportRef}
      className="home-book-grid agiza-books-carousel"
      onPointerDown={pauseForInteraction}
      onTouchStart={pauseForInteraction}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label="Vitabu vya MaarifaBooks"
    >
      {children}
    </div>
  );
}

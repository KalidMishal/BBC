'use client';

import React, { useEffect, useState } from 'react';

interface BrandLogoProps {
  /** When true, swaps from Main Logo.svg to Scroll Down Logo.svg after scrolling down */
  swapOnScroll?: boolean;
  /** Scroll threshold in pixels before switching to Scroll Down Logo.svg */
  scrollThreshold?: number;
  /** Optional wrapper classes */
  className?: string;
  /** Height / sizing classes for Main Logo.svg */
  mainClassName?: string;
  /** Height / sizing classes for Scroll Down Logo.svg */
  scrollClassName?: string;
  /** Adds a crisp white pill background for dark surfaces (sidebars, dark modals) */
  onDark?: boolean;
}

export default function BrandLogo({
  swapOnScroll = false,
  scrollThreshold = 24,
  className = '',
  mainClassName = 'h-7 sm:h-8 w-auto',
  scrollClassName = 'h-[22px] sm:h-[25px] w-auto',
  onDark = false,
}: BrandLogoProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (!swapOnScroll) {
      setIsScrolled(false);
      return;
    }

    const handleScroll = () => {
      setIsScrolled(window.scrollY > scrollThreshold);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [swapOnScroll, scrollThreshold]);

  const wrapperClasses = onDark
    ? `inline-flex items-center justify-center bg-white px-2.5 py-1.5 ${
        className.includes('rounded-none') ? '' : 'rounded-sm'
      } shadow-xs ${className}`
    : `inline-flex items-center justify-center relative ${className}`;

  if (!swapOnScroll) {
    return (
      <span className={wrapperClasses}>
        <img
          src="/main-logo.svg"
          alt="Washington States News"
          className={`block w-auto object-contain select-none ${mainClassName}`}
          draggable={false}
        />
      </span>
    );
  }

  return (
    <span className={wrapperClasses}>
      <img
        src="/main-logo.svg"
        alt="Washington States News"
        aria-hidden={isScrolled}
        className={`block w-auto object-contain select-none transition-all duration-200 ${mainClassName} ${
          isScrolled
            ? 'opacity-0 scale-95 pointer-events-none absolute'
            : 'opacity-100 scale-100 relative'
        }`}
        draggable={false}
      />
      <img
        src="/scroll-down-logo.svg"
        alt="Washington States News"
        aria-hidden={!isScrolled}
        className={`block w-auto object-contain select-none transition-all duration-200 ${scrollClassName} ${
          isScrolled
            ? 'opacity-100 scale-100 relative'
            : 'opacity-0 scale-95 pointer-events-none absolute'
        }`}
        draggable={false}
      />
    </span>
  );
}

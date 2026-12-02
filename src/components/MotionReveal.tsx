import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

const EDITORIAL_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

interface StaggerContextValue {
  isVisible: boolean;
  staggerDelay: number;
  delayChildren: number;
}

const StaggerContext = createContext<StaggerContextValue | null>(null);

function useViewportReveal(once: boolean, amount: number) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isInView, setIsInView] = useState<boolean>(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio >= amount) {
            setIsInView(true);
            if (once) observer.disconnect();
            break;
          } else if (!once) {
            setIsInView(false);
          }
        }
      },
      { rootMargin: '0px 0px -45px 0px', threshold: Math.min(Math.max(amount, 0.01), 0.99) }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [once, amount]);

  return { ref, isInView };
}

interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'none';
  className?: string;
  distance?: number;
  once?: boolean;
  amount?: number;
}

export const FadeIn: React.FC<FadeInProps> = ({
  children,
  delay = 0,
  duration = 0.65,
  direction = 'up',
  className = '',
  distance = 24,
  once = true,
  amount = 0.12,
}) => {
  const { ref, isInView } = useViewportReveal(once, amount);
  const shouldReduceMotion = useReducedMotion();

  const hiddenTransform = (() => {
    if (shouldReduceMotion) return 'translate3d(0, 0, 0)';
    switch (direction) {
      case 'up':
        return `translate3d(0, ${distance}px, 0)`;
      case 'down':
        return `translate3d(0, -${distance}px, 0)`;
      case 'left':
        return `translate3d(${distance}px, 0, 0)`;
      case 'right':
        return `translate3d(-${distance}px, 0, 0)`;
      case 'none':
      default:
        return 'translate3d(0, 0, 0)';
    }
  })();

  const visible = shouldReduceMotion || isInView;

  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : hiddenTransform,
        transition: shouldReduceMotion
          ? 'none'
          : `opacity ${duration}s ${EDITORIAL_EASE} ${delay}s, transform ${duration}s ${EDITORIAL_EASE} ${delay}s`,
        willChange: visible ? 'auto' : 'opacity, transform',
      }}
      className={className}
    >
      {children}
    </div>
  );
};

interface StaggerContainerProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  delayChildren?: number;
  once?: boolean;
  amount?: number;
}

export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  children,
  className = '',
  staggerDelay = 0.08,
  delayChildren = 0.03,
  once = true,
  amount = 0.1,
}) => {
  const { ref, isInView } = useViewportReveal(once, amount);
  const shouldReduceMotion = useReducedMotion();
  const isVisible = shouldReduceMotion || isInView;

  return (
    <StaggerContext.Provider
      value={{
        isVisible,
        staggerDelay: shouldReduceMotion ? 0 : staggerDelay,
        delayChildren: shouldReduceMotion ? 0 : delayChildren,
      }}
    >
      <div ref={ref} className={className}>
        {React.Children.map(children, (child, index) => {
          if (React.isValidElement<{ _staggerIndex?: number }>(child)) {
            return React.cloneElement(child, { _staggerIndex: index });
          }
          return child;
        })}
      </div>
    </StaggerContext.Provider>
  );
};

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
  yOffset?: number;
  _staggerIndex?: number;
}> = ({ children, className = '', yOffset = 22, _staggerIndex = 0 }) => {
  const context = useContext(StaggerContext);
  const shouldReduceMotion = useReducedMotion();
  const isVisible = shouldReduceMotion || (context ? context.isVisible : true);
  const delay = context
    ? context.delayChildren + _staggerIndex * context.staggerDelay
    : 0;

  return (
    <div
      style={{
        opacity: isVisible ? 1 : 0,
        transform:
          isVisible || shouldReduceMotion
            ? 'translate3d(0, 0, 0)'
            : `translate3d(0, ${yOffset}px, 0)`,
        transition: shouldReduceMotion
          ? 'none'
          : `opacity 0.6s ${EDITORIAL_EASE} ${delay}s, transform 0.6s ${EDITORIAL_EASE} ${delay}s`,
        willChange: isVisible ? 'auto' : 'opacity, transform',
      }}
      className={className}
    >
      {children}
    </div>
  );
};

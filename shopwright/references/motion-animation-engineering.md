# Motion Animation Engineering

Motion is how a site communicates state, hierarchy and quality. It is also the fastest
way to make a build feel slow, janky or inaccessible. This document is the system:
**what to animate, how long, with which curve, and how to remove it entirely.**

**Token layer:** easings and durations come from `references/design-system-playbook.md`.
Never invent a duration in a component.

| Token | Value | Use |
|---|---|---|
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Default for transforms and opacity |
| `--ease-entrance` | `cubic-bezier(0, 0, 0.2, 1)` | Elements entering the viewport |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Elements leaving |
| `--ease-emphasized` | `cubic-bezier(0.2, 0, 0, 1)` | Deliberate attention (drawer, modal) |

| Duration | Value | Use |
|---|---|---|
| micro | `150 ms` | Hover, focus, press, small opacity changes |
| standard | `250 ms` | Dropdowns, accordions, tabs, tooltips |
| emphasis | `400 ms` | Hero entrance, modal, cart drawer, page transition |
| **never** | `> 600 ms` | Anything. A transition the user waits on is a bug. |

---

## 1. Choosing the technique

| Trigger | Technique | Why |
|---|---|---|
| Hover / focus / press | CSS `transition` | Cheapest; runs on the compositor; no JS |
| Enter / exit of a small element | CSS transition + a mounted flag | Needs no library |
| Enter / exit of an overlay | `motion` (AnimatePresence) | Handles exit animations and `aria-hidden` correctly |
| Scroll-triggered reveal | `motion` `whileInView`, or IntersectionObserver | Needs viewport detection |
| Layout / spring physics | `motion` | CSS cannot do springs |
| Gesture (drag, swipe) | `motion` | Needs pointer tracking |
| Stagger | `motion` `staggerChildren`, or CSS `transition-delay` on an index | Sequencing |
| Number counting | `motion` `useSpring`/`animate`, or a custom rAF loop | Needs numeric interpolation |
| Continuous / scroll-linked | `motion` `useScroll`, or CSS `animation` | Scroll-linked value |
| Reduced motion | **Remove the animation entirely** | Not "shorter" |

**Default rule:** reach for CSS first. It is smaller, it does not ship a runtime, and it
cannot get out of sync with React. Add the `motion` library when you need springs,
gestures, exit animations or scroll-linked values — not for fades.

**Dependency rule:** install the latest stable release, pin it in the lockfile, and
verify the current API in the official docs before using it.

---

## 2. Reduced motion is mandatory

Every animation must be **removable**, not merely shortened. A user with vestibular
disorders must be able to use the site with motion switched off.

### 2.1 The CSS kill switch

```css
/* app/globals.css */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

This kills CSS animations and transitions globally. It does **not** affect JavaScript
animation libraries, which is why you also need the hook below.

### 2.2 The React hook

```tsx
// src/hooks/use-reduced-motion.ts
'use client';

import { useEffect, useState } from 'react';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);

    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
```

### 2.3 Applying it

```tsx
'use client';

import { motion, useReducedMotion } from 'motion/react';

export function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();

  if (reduced) {
    // Content is present immediately — no fade, no transform, no delay.
    return <>{children}</>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
}
```

### 2.4 Rules that follow

1. Under reduced motion, **content is never hidden**. A fade that never completes is
   invisible content — always render the final state.
2. Under reduced motion, **a counter shows the final value immediately**.
3. Under reduced motion, **auto-playing looping motion stops**. Keep a play control.
4. Under reduced motion, **smooth scrolling becomes instant**.
5. Never gate a *function* behind an animation. Motion may communicate a state
   change; it must never be the only path to it.

---

## 3. The core patterns

### 3.1 Scroll reveal with IntersectionObserver

Use `motion`'s `whileInView` for most cases — it handles the observer for you. Use raw
IntersectionObserver when you need it in a plain component or want zero runtime cost.

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';

export function useInView<T extends HTMLElement>(amount = 0.25) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    // No-JS / no-observer fallback: show the content rather than hiding it.
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.unobserve(entry.target); // 'once' behaviour
        }
      },
      { threshold: amount }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [amount]);

  return { ref, inView };
}
```

### 3.2 Hero entrance (staggered)

```tsx
'use client';

import { motion, useReducedMotion } from 'motion/react';

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0, 0, 0.2, 1] } },
};

export function HeroContent() {
  const reduced = useReducedMotion();
  if (reduced) return <div />; // render the plain, static version instead

  return (
    <motion.div variants={container} initial="hidden" animate="show">
      <motion.p variants={item}>Eyebrow</motion.p>
      <motion.h1 variants={item}>Headline</motion.h1>
      <motion.p variants={item}>Subhead</motion.p>
      <motion.div variants={item}>
        <a href="/shop">Shop now</a>
      </motion.div>
    </motion.div>
  );
}
```

Stagger steps of **60–100 ms**. Anything above 120 ms per step makes a 5-item list feel
broken.

### 3.3 Menu / dropdown transition

```tsx
'use client';

import { AnimatePresence, motion } from 'motion/react';

export function Dropdown({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
          className="absolute left-0 top-full z-50 min-w-64 rounded-lg border border-border bg-surface shadow-elev-2"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

`AnimatePresence` is what lets the element animate **out**. Without it, the exit is
instant and the motion feels broken.

### 3.4 Modal / dialog transition

Scale from `0.96`, never from `0`. Below `1.0` the dialog appears to grow out of
nothing, which reads as cheap.

```tsx
<AnimatePresence>
  {open && (
    <motion.div className="fixed inset-0 z-50">
      <motion.div
        className="absolute inset-0 bg-ink/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="relative mx-auto my-8 w-[min(32rem,calc(100vw-2rem))] rounded-lg bg-surface p-6 shadow-elev-3"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
      >
        <h2 id="dialog-title">Title</h2>
      </motion.div>
    </motion.div>
  )}
</AnimatePresence>
```

### 3.5 Cart drawer

The drawer has four jobs: animate, trap focus, lock scroll, and restore focus.

```tsx
'use client';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export function CartDrawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    restoreFocusRef.current = document.activeElement as HTMLElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden'; // scroll lock

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      // Focus trap
      const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables || focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    panelRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      restoreFocusRef.current?.focus(); // return focus to the trigger
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
          />
          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-y-0 right-0 z-50 flex w-[min(26rem,100vw)] flex-col bg-surface shadow-elev-3"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
          >
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
```

### 3.6 Accordion

Animate `height` from `0` to `auto` using the `motion` library (CSS cannot animate to
`auto`). Under reduced motion, skip the animation and toggle `hidden` directly.

```tsx
<motion.div
  initial={reduced ? false : { height: 0, opacity: 0 }}
  animate={{ height: 'auto', opacity: 1 }}
  transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
  className="overflow-hidden"
>
  <div className="pt-4">{content}</div>
</motion.div>
```

### 3.7 Tabs

Animate the **indicator**, not the panels. Panel content swaps instantly; a sliding
underline is the signal.

```tsx
<motion.div
  className="absolute bottom-0 h-0.5 bg-primary"
  animate={{ left: indicator.left, width: indicator.width }}
  transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
/>
```

### 3.8 Button feedback

```tsx
// Press
className="active:scale-[0.98] transition-transform duration-150 ease-standard"

// Hover
className="hover:bg-primary-hover transition-colors duration-150 ease-standard"
```

Do not animate width on a button when it changes label ("Add to cart" → "Adding…").
Reserve width with a grid overlay or set a `min-width`.

### 3.9 Product image transitions

```tsx
// Hover swap on the card image
<img
  src={product.image}
  className="transition-opacity duration-250 ease-standard group-hover:opacity-0"
  alt={product.name}
/>
<img
  src={product.hoverImage}
  className="absolute inset-0 opacity-0 transition-opacity duration-250 ease-standard group-hover:opacity-100"
  alt=""
  aria-hidden="true"
/>
```

The second image is decorative (`alt=""`) — the first carries the description.

### 3.10 Gallery transitions

Cross-fade between images rather than sliding, unless the images are adjacent in a
sequence (then sliding is clearer). Both images must be mounted during the transition
and stacked absolutely.

```tsx
<AnimatePresence mode="wait" initial={false}>
  <motion.img
    key={activeIndex}
    src={images[activeIndex].url}
    alt={images[activeIndex].alt}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.25 }}
    className="absolute inset-0 h-full w-full object-cover"
  />
</AnimatePresence>
```

### 3.11 Number counters

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from '@/hooks';

export function Counter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const reduced = useReducedMotion();
  const { ref, inView } = useInView<HTMLSpanElement>(0.5);
  const [display, setDisplay] = useState(reduced ? value : 0);
  const frameRef = useRef<number>();

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    if (!inView) return;

    const duration = 1200;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setDisplay(Math.round(value * eased));
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [inView, value, reduced]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}
```

Never animate a counter if the value is a financial figure the user is about to act
on — show the number.

### 3.12 Parallax

Use sparingly and only on decorative layers. It is the most likely animation to cause
motion sickness and to cost frames on low-end devices.

```tsx
const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
const y = useTransform(scrollYProgress, [0, 1], ['0%', '15%']);
<motion.div ref={ref} style={{ y }} className="absolute inset-0 -z-10" aria-hidden="true" />
```

Cap the travel at ~15% of the element height. Disable under reduced motion.

### 3.13 Next.js App Router page transition

`template.tsx` remounts on navigation, which gives you an enter animation for free.

```tsx
// app/template.tsx
'use client';

import { motion, useReducedMotion } from 'motion/react';

export default function Template({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();

  if (reduced) return <>{children}</>;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
}
```

**Trade-off:** `template.tsx` remounts the subtree on every navigation, which destroys
and rebuilds client state. For a large app, prefer a per-transition wrapper around
only the content that should animate, or animate the route segment's shell rather than
the whole tree. Also set `loading.tsx` for each route so navigation shows a skeleton
rather than a blank frame.

### 3.14 Dashboard transitions

- Route transitions: 150–250 ms opacity only.
- Data updates: animate the number, not the container, to avoid layout thrash.
- Table row changes: `layout` animations for reordering, 200 ms.
- Charts: cross-fade between datasets, 250 ms. Never animate axis scales.

### 3.15 Micro-interactions

| Interaction | Treatment |
|---|---|
| Hover on a card | Elevation step + image cross-fade, 150–250 ms |
| Press on a button | `scale-[0.98]`, 150 ms |
| Focus | Ring appears instantly (no transition on the focus ring itself) |
| Copy-to-clipboard | Icon swap for 1.5 s, then revert |
| Like / favourite | Scale pulse 1 → 1.15 → 1, 250 ms, with `aria-pressed` updated |
| Toggle | Slide 150 ms — use the platform's checkbox for semantics |

---

## 4. Performance rules

1. **Animate `transform` and `opacity` only.** They are compositor properties.
2. **Never animate `height`, `width`, `top`, `left`, `margin`, `padding`,
   `box-shadow` or `filter` in a continuous loop.** They trigger layout or paint on
   every frame. If you must animate height for a disclosure, use `grid-template-rows`
   `0fr → 1fr` or the `motion` library's height handling.
3. **`will-change` is a promise, not a default.** Apply it just before the animation
   and remove it afterwards. Leaving `will-change: transform` on hundreds of elements
   wastes GPU memory.
4. **Never read layout inside an animation frame.** `getBoundingClientRect()` inside a
   `requestAnimationFrame` loop forces synchronous layout. Read once, then animate.
5. **Use `content-visibility: auto` on long below-the-fold sections** to skip layout
   and paint for off-screen content.
6. **Prefer `opacity` cross-fades to scale for large surfaces** — a full-screen scale
   repaints the whole surface.
7. **Test on a throttled CPU.** Chrome DevTools → Performance → 4× CPU slowdown, or
   Playwright with `page.emulateCPUThrottling`. A 60 fps animation on a laptop can be
   15 fps on a mid-range phone.
8. **Pause off-screen animations** with `IntersectionObserver` — a looping carousel in
   a background tab burns battery.
9. **Do not animate during initial load unless it is the LCP element.** Load
   animations delay the perceived content.

---

## 5. Accessibility rules

1. **Motion never blocks interaction.** Every element is reachable while animating.
2. **Focus is never lost mid-animation.** If a dialog animates in, move focus after
   the animation settles (or immediately, with the transition running underneath).
3. **Never autoplay audio.** Video and audio need a user-initiated play control.
4. **Looping motion above a small threshold needs a pause control** (WCAG 2.2).
5. **No flash.** Nothing may flash more than three times per second.
6. **Parallax and background video get an explicit reduced-motion path.**
7. **Transitions respect `prefers-reduced-motion`** — see §2.
8. **Animation is not the only signal.** A state change communicated by motion must
   also be communicated in text or by ARIA state.

---

## 6. Motion audit checklist

Run this before marking the build done:

- [ ] `prefers-reduced-motion` is honoured globally (CSS kill switch **and** the
      `motion` library hook).
- [ ] No content is hidden behind an animation that might not run.
- [ ] Every duration is one of 150 / 250 / 400 ms; none exceeds 600 ms.
- [ ] Every easing is one of the four tokens.
- [ ] Only `transform` and `opacity` are animated continuously.
- [ ] `will-change` is applied on interaction and removed afterwards.
- [ ] No layout reads inside animation frames.
- [ ] Dialogs and drawers trap focus, close on `Escape`, and restore focus.
- [ ] Scroll reveals use `once` and unobserve after firing.
- [ ] Counters show the final value under reduced motion.
- [ ] Nothing autoplays with sound.
- [ ] Looping motion has a pause control.
- [ ] No animation causes layout shift (skeletons match final geometry).
- [ ] Verified at 360 px with a 4× CPU throttle — no dropped frames on scroll.

Related: `references/design-system-playbook.md` (tokens),
`references/premium-ui-components.md` (component specs),
`references/accessibility-and-performance.md` (WCAG and Core Web Vitals budgets),
`references/testing-and-quality-assurance.md` (automated checks).

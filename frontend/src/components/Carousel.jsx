import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Carousel({
  ariaLabel,
  title,
  subtitle,
  actionNode = null,
  showMarkers = false,
  overlayControls = false,
  autoScroll = false,
  autoScrollIntervalMs = 3400,
  className = "",
  slideCount = 0,
  children,
}) {
  const trackRef = useRef(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const activeIdxRef = useRef(0);
  const [liveStatus, setLiveStatus] = useState("");
  const pausedRef = useRef(false);

  const scrollToSlide = (idx) => {
    const track = trackRef.current;
    if (!track || !track.children[idx]) return;
    const target = track.children[idx];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: target.offsetLeft - track.offsetLeft,
      behavior: reduced ? "auto" : "smooth",
    });
    activeIdxRef.current = idx;
    setActiveIdx(idx);
  };

  const scrollByStep = (dir) => {
    const track = trackRef.current;
    if (!track || !track.children.length) return;

    if (overlayControls && track.children.length > 1) {
      const count = track.children.length;
      const nextIdx = (activeIdxRef.current + dir + count) % count;
      scrollToSlide(nextIdx);
      return;
    }

    const first = track.children[0];
    const step = Math.max(first.getBoundingClientRect().width + 16, track.clientWidth * 0.45);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = reduced ? "auto" : "smooth";

    if (dir === 1 && track.scrollLeft + track.clientWidth >= track.scrollWidth - 10) {
      track.scrollTo({ left: 0, behavior });
    } else if (dir === -1 && track.scrollLeft <= 10) {
      track.scrollTo({ left: track.scrollWidth, behavior });
    } else {
      track.scrollBy({ left: dir * step, behavior });
    }
  };

  useEffect(() => {
    if (!autoScroll || slideCount <= 1) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const timer = setInterval(() => {
      if (!pausedRef.current) {
        scrollByStep(1);
      }
    }, autoScrollIntervalMs);

    return () => clearInterval(timer);
  }, [autoScroll, autoScrollIntervalMs, slideCount]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let timer = null;

    const getNearest = () => {
      const slides = Array.from(track.children);
      let best = 0;
      let min = Infinity;
      slides.forEach((s, idx) => {
        const d = Math.abs(s.offsetLeft - track.offsetLeft - track.scrollLeft);
        if (d < min) {
          min = d;
          best = idx;
        }
      });
      return best;
    };

    const onScroll = () => {
      const nearest = getNearest();
      activeIdxRef.current = nearest;
      setActiveIdx(nearest);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (slideCount > 0) {
          setLiveStatus(`Slide ${nearest + 1} of ${slideCount}`);
        }
      }, 140);
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      track.removeEventListener("scroll", onScroll);
    };
  }, [slideCount]);

  return (
    <section
      className={`carousel-section ${className}`}
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
      }}
    >
      {(title || !overlayControls) && (
        <div className="section-header">
          <div>
            {title && <h2 className="section-title">{title}</h2>}
            {subtitle && <p className="section-subtitle">{subtitle}</p>}
          </div>
          {!overlayControls && (
            <div className="carousel-controls">
              {actionNode}
              <button
                type="button"
                className="carousel-btn"
                onClick={() => scrollByStep(-1)}
                aria-label={`Previous ${ariaLabel}`}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="carousel-btn"
                onClick={() => scrollByStep(1)}
                aria-label={`Next ${ariaLabel}`}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="carousel">
        {overlayControls && (
          <div className="carousel-overlay-btns">
            <button
              type="button"
              className="carousel-btn"
              onClick={() => scrollByStep(-1)}
              aria-label={`Previous ${ariaLabel}`}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="carousel-btn"
              onClick={() => scrollByStep(1)}
              aria-label={`Next ${ariaLabel}`}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}

        <div className="carousel-track" ref={trackRef} tabIndex={0} role="group" aria-label={ariaLabel}>
          {children}
        </div>

        <p className="visually-hidden" role="status" aria-live="polite">
          {liveStatus}
        </p>

        {showMarkers && slideCount > 1 && (
          <nav className="carousel-markers" aria-label={`Choose ${ariaLabel} slide`}>
            {Array.from({ length: slideCount }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                className="carousel-marker"
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={activeIdx === idx ? "true" : undefined}
                onClick={() => scrollToSlide(idx)}
              />
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}

"use client";

import { ApprovedImage } from "@/components/content/approved-image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { ContentImage } from "@/types/content";

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  rotationX: number;
  rotationY: number;
};

const zoomLevels = [0.8, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5];
const viewPresets = [
  { label: "Angled", name: "Angled view", rotation: { x: 5.5, y: -29.2 } },
  { label: "Front", name: "Front view", rotation: { x: 0, y: 0 } },
  { label: "Back", name: "Back view", rotation: { x: 0, y: 180 } },
] as const;
const initialRotation: { x: number; y: number } = viewPresets[0].rotation;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function HeroProductShowcase({
  image,
  cartonReferenceSrc = "/images/voltshield-carton-reference.png",
  windowUnitSrc = "/images/voltshield-package-window-unit.webp",
}: {
  image?: ContentImage;
  cartonReferenceSrc?: string;
  windowUnitSrc?: string;
}) {
  const [rotation, setRotation] = useState(initialRotation);
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const dragState = useRef<DragState | null>(null);
  const dragFrame = useRef(0);
  const pendingRotation = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => {
    if (dragFrame.current) window.cancelAnimationFrame(dragFrame.current);
  }, []);

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rotationX: rotation.x,
      rotationY: rotation.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = dragState.current;
    if (!start || start.pointerId !== event.pointerId) return;
    pendingRotation.current = {
      x: clamp(start.rotationX - (event.clientY - start.startY) * 0.42, -65, 65),
      y: start.rotationY + (event.clientX - start.startX) * 0.62,
    };
    if (!dragFrame.current) {
      dragFrame.current = window.requestAnimationFrame(() => {
        dragFrame.current = 0;
        if (pendingRotation.current) setRotation(pendingRotation.current);
      });
    }
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragState.current?.pointerId !== event.pointerId) return;
    dragState.current = null;
    if (dragFrame.current) {
      window.cancelAnimationFrame(dragFrame.current);
      dragFrame.current = 0;
    }
    if (pendingRotation.current) {
      setRotation(pendingRotation.current);
      pendingRotation.current = null;
    }
    setDragging(false);
  }

  function handleKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    const rotationStep = event.shiftKey ? 18 : 10;
    if (event.key === "ArrowLeft") setRotation((current) => ({ ...current, y: current.y - rotationStep }));
    else if (event.key === "ArrowRight") setRotation((current) => ({ ...current, y: current.y + rotationStep }));
    else if (event.key === "ArrowUp") setRotation((current) => ({ ...current, x: clamp(current.x - rotationStep, -65, 65) }));
    else if (event.key === "ArrowDown") setRotation((current) => ({ ...current, x: clamp(current.x + rotationStep, -65, 65) }));
    else if (event.key === "Home") { setRotation(initialRotation); setZoom(1); }
    else return;
    event.preventDefault();
  }

  return (
    <div
      className="hero-product-stage"
      style={{ "--carton-reference-image": `url('${cartonReferenceSrc}')` } as CSSProperties}
    >
      <div className="hero-product-stage__halo" aria-hidden="true" />
      <div className="hero-product-stage__orbit" aria-hidden="true" />
      <div className="hero-product-stage__zoom-shell">
      <div
        aria-describedby="hero-product-viewer-help"
        aria-label="Interactive VoltShield package model. Drag or use the arrow keys to inspect the front, back, sides, and hanger."
        className="hero-product-stage__viewer"
        data-dragging={dragging ? "true" : "false"}
        style={{ "--package-zoom": zoom } as CSSProperties}
        onKeyDown={handleKeyboard}
        onPointerCancel={endDrag}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        role="group"
        tabIndex={0}
      >
        <div className="hero-product-stage__zoom-canvas">
        <div
          className="hero-product-stage__object"
          style={{ transform: "rotateX(" + rotation.x + "deg) rotateY(" + rotation.y + "deg)" }}
        >
          <div aria-hidden="true" className="reference-carton__hanger">
            <span className="reference-carton__tab reference-carton__tab--front" />
            <span className="reference-carton__tab reference-carton__tab--back" />
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--front reference-carton__front" title={image?.alt ?? "VoltShield retail carton containing the product"}>
            <span className="reference-carton__product-window">
              <ApprovedImage alt="" src={windowUnitSrc} fill sizes="(max-width: 700px) 40vw, 15rem" className="reference-carton__product" loading="eager" fetchPriority="high" />
              <span className="reference-carton__glazing" />
            </span>
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--back reference-carton__back">
            <span className="reference-carton__model"><b>30 µF</b><small>SILVERVOLT</small></span>
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--side hero-product-stage__face--left reference-carton__side" />
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--side hero-product-stage__face--right reference-carton__side" />
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--horizontal hero-product-stage__face--top reference-carton__closure" />
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--horizontal hero-product-stage__face--bottom reference-carton__closure" />
        </div>
        </div>
      </div>
      <div className="hero-product-stage__view-controls" role="group" aria-label="Product view presets">
        {viewPresets.map(preset => (
          <button
            key={preset.label}
            type="button"
            aria-label={preset.name}
            aria-pressed={rotation.x === preset.rotation.x && ((rotation.y - preset.rotation.y) % 360) === 0}
            onClick={() => setRotation({ ...preset.rotation })}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="hero-product-stage__zoom-controls" role="group" aria-label="Product zoom">
        <button type="button" aria-label="Zoom out" disabled={zoom <= zoomLevels[0]} onClick={() => setZoom(current => [...zoomLevels].reverse().find(level => level < current) ?? current)}>−</button>
        <button type="button" aria-label="Reset product zoom" onClick={() => setZoom(1)}><output aria-live="polite">{Math.round(zoom * 100)}%</output></button>
        <button type="button" aria-label="Zoom in" disabled={zoom >= zoomLevels[zoomLevels.length - 1]} onClick={() => setZoom(current => zoomLevels.find(level => level > current) ?? current)}>+</button>
      </div>
      </div>
      <div className="hero-product-stage__caption">
        <span className="hero-product-stage__eyebrow">Featured product · VoltShield</span>
        <span className="hero-product-stage__descriptor">Drag to rotate · use + / − to zoom · Home resets</span>
        <span className="hero-product-stage__note" id="hero-product-viewer-help">
          Rotatable package visualization based on MLN-supplied VoltShield product and packaging references.
        </span>
      </div>
    </div>
  );
}

"use client";

import { ApprovedImage } from "@/components/content/approved-image";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ContentImage } from "@/types/content";

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  rotationX: number;
  rotationY: number;
};

const initialRotation = { x: -10, y: -18 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function HeroProductShowcase({ image }: { image?: ContentImage }) {
  const [rotation, setRotation] = useState(initialRotation);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<DragState | null>(null);
  const frontImage = image?.src ?? "/images/voltshield-front-face-hd.webp";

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
    setRotation({
      x: clamp(start.rotationX - (event.clientY - start.startY) * 0.42, -65, 65),
      y: start.rotationY + (event.clientX - start.startX) * 0.62,
    });
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragState.current?.pointerId !== event.pointerId) return;
    dragState.current = null;
    setDragging(false);
  }

  function handleKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    const rotationStep = event.shiftKey ? 18 : 10;
    if (event.key === "ArrowLeft") setRotation((current) => ({ ...current, y: current.y - rotationStep }));
    else if (event.key === "ArrowRight") setRotation((current) => ({ ...current, y: current.y + rotationStep }));
    else if (event.key === "ArrowUp") setRotation((current) => ({ ...current, x: clamp(current.x - rotationStep, -65, 65) }));
    else if (event.key === "ArrowDown") setRotation((current) => ({ ...current, x: clamp(current.x + rotationStep, -65, 65) }));
    else if (event.key === "Home") setRotation(initialRotation);
    else return;
    event.preventDefault();
  }

  return (
    <div className="hero-product-stage">
      <div className="hero-product-stage__halo" aria-hidden="true" />
      <div className="hero-product-stage__orbit" aria-hidden="true" />
      <div
        aria-describedby="hero-product-viewer-help"
        aria-label="Interactive six-sided VoltShield product package. Drag or use the arrow keys to inspect each face."
        className="hero-product-stage__viewer"
        data-dragging={dragging ? "true" : "false"}
        onKeyDown={handleKeyboard}
        onPointerCancel={endDrag}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        role="group"
        tabIndex={0}
      >
        <div
          className="hero-product-stage__object"
          style={{ transform: "rotateX(" + rotation.x + "deg) rotateY(" + rotation.y + "deg)" }}
        >
          <div className="hero-product-stage__face hero-product-stage__face--front">
              <ApprovedImage
                alt={image?.alt ?? "Black VoltShield retail carton with blue-and-white branding, a silver window, and a device illustration."}
                className="hero-product-stage__image"
                fill
                loading="eager"
                fetchPriority="high"
                src={frontImage}
              />
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--side hero-product-stage__face--left">
            <span className="hero-product-stage__vertical-mark">MODERN LIFE NETWORK</span>
            <span className="hero-product-stage__side-mark">V·S</span>
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--side hero-product-stage__face--right">
            <span className="hero-product-stage__vertical-mark">V O L T S H I E L D</span>
            <span className="hero-product-stage__side-mark">MLN</span>
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--back">
            <span className="hero-product-stage__back-brand">MODERN LIFE NETWORK</span>
            <strong>VoltShield</strong>
            <span className="hero-product-stage__back-rule" />
            <span className="hero-product-stage__back-description">Power-management product concept</span>
            <span className="hero-product-stage__back-note">Model details and official packaging artwork pending confirmation.</span>
            <span className="hero-product-stage__back-stamp">PROVISIONAL DESIGN</span>
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--horizontal hero-product-stage__face--top">
            <span>MLN · VOLTSHIELD</span>
          </div>
          <div aria-hidden="true" className="hero-product-stage__face hero-product-stage__face--horizontal hero-product-stage__face--bottom">
            <span>CONCEPT PACKAGING · NOT FINAL</span>
          </div>
        </div>
      </div>
      <div className="hero-product-stage__caption">
        <span className="hero-product-stage__eyebrow">Featured product · VoltShield</span>
        <span className="hero-product-stage__descriptor">Drag to rotate · arrow keys rotate · Home resets</span>
        <span className="hero-product-stage__note" id="hero-product-viewer-help">
          Six-sided concept model. Side and back artwork is provisional until MLN supplies the official package design.
        </span>
      </div>
    </div>
  );
}

export type GeometryVariant = "orbital" | "precision" | "circuit" | "constellation" | "convergence" | "editorial" | "signal";
export type GeometryIntensity = "low" | "medium" | "high";
export type GeometryDensity = "sparse" | "balanced";
export type GeometryPlacement = "left" | "center" | "right";

export type KineticGeometryProps = {
  variant: GeometryVariant;
  intensity?: GeometryIntensity;
  density?: GeometryDensity;
  placement?: GeometryPlacement;
};

function GeometryArt({ variant }: { variant: GeometryVariant }) {
  switch (variant) {
    case "orbital":
      return <g>
        <ellipse className="apex-kinetic__orbit apex-kinetic__orbit--primary" cx="840" cy="398" rx="390" ry="156" transform="rotate(-22 840 398)" pathLength="1" />
        <ellipse className="apex-kinetic__orbit apex-kinetic__orbit--secondary apex-kinetic__detail" cx="840" cy="398" rx="315" ry="220" transform="rotate(27 840 398)" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--strong" d="M486 520c133-84 206-213 382-213s266 92 365 60" pathLength="1" />
        <circle className="apex-kinetic__node-halo" cx="840" cy="398" r="8" />
        <circle className="apex-kinetic__node apex-kinetic__node--one" cx="840" cy="398" r="3.5" />
        <circle className="apex-kinetic__node apex-kinetic__node--two" cx="493" cy="508" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="1180" cy="357" r="2.5" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="722" cy="177" r="2" />
      </g>;
    case "precision":
      return <g>
        <path className="apex-kinetic__grid" d="M0 120H1200M0 240H1200M0 360H1200M0 480H1200M0 600H1200M120 0V800M240 0V800M360 0V800M480 0V800M600 0V800M720 0V800M840 0V800M960 0V800M1080 0V800" />
        <path className="apex-kinetic__trace apex-kinetic__trace--strong" d="M96 544H252V388H432M744 184H930V340h174M600 640V552" pathLength="1" />
        <path className="apex-kinetic__marker apex-kinetic__detail" d="M84 532h24v24H84zM1092 328h24v24h-24zM588 628h24v24h-24z" />
        <circle className="apex-kinetic__node" cx="432" cy="388" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="744" cy="184" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="930" cy="340" r="3" />
      </g>;
    case "circuit":
      return <g>
        <path className="apex-kinetic__trace" d="M-40 210h260l58 58h220l54-54h132l46 46h160l72-72h320" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--secondary" d="M-30 540h170l64-64h230l54 54h180l72-72h175l54 54h300" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--pulse apex-kinetic__detail" d="M210 0v180l72 72v178l-70 70v300M916 0v122l-74 74v145l66 66v112" pathLength="1" />
        <circle className="apex-kinetic__node-halo" cx="552" cy="214" r="7" />
        <circle className="apex-kinetic__node" cx="552" cy="214" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="452" cy="534" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="916" cy="122" r="3" />
        <circle className="apex-kinetic__node" cx="1050" cy="540" r="3" />
      </g>;
    case "constellation":
      return <g>
        <path className="apex-kinetic__trace" d="M102 560 260 404 428 468 586 292 780 348 944 194 1102 266" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--secondary" d="m260 404 38-198 288 86 194 56 22 258-352-176 272-88 188-146" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__detail" d="M428 468 488 686l-228-282m520-56 122-218m42 452 158-316" pathLength="1" />
        <circle className="apex-kinetic__node-halo" cx="586" cy="292" r="8" />
        <circle className="apex-kinetic__node" cx="102" cy="560" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__node--two" cx="260" cy="404" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__node--three" cx="428" cy="468" r="3.5" />
        <circle className="apex-kinetic__node apex-kinetic__node--four" cx="586" cy="292" r="4" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="780" cy="348" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="944" cy="194" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="1102" cy="266" r="2.5" />
      </g>;
    case "convergence":
      return <g>
        <path className="apex-kinetic__trace" d="M-40 105c218 0 280 120 412 206s252 154 444 154h430" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--secondary" d="M-40 270c206 0 306 84 438 139s248 56 418 56h430" pathLength="1" />
        <path className="apex-kinetic__trace" d="M-40 648c216 0 294-126 418-196s230-94 420-94h444" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__detail" d="M1040 0c-44 168-74 284-74 402s30 246 78 398" pathLength="1" />
        <circle className="apex-kinetic__node-halo" cx="822" cy="466" r="8" />
        <circle className="apex-kinetic__node" cx="822" cy="466" r="3.5" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="1040" cy="104" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="1030" cy="714" r="3" />
      </g>;
    case "editorial":
      return <g>
        <path className="apex-kinetic__trace" d="M72 184H356V616H72M356 184c192 0 324 68 398 216s188 216 374 216" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--secondary" d="M356 292h160M356 508h224M812 184v136M944 616V480" pathLength="1" />
        <path className="apex-kinetic__orbit apex-kinetic__detail" d="M612 402a128 128 0 1 1 256 0a128 128 0 1 1-256 0" pathLength="1" />
        <circle className="apex-kinetic__node" cx="356" cy="184" r="3.5" />
        <circle className="apex-kinetic__node apex-kinetic__node--two" cx="356" cy="616" r="3.5" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="1010" cy="616" r="3" />
      </g>;
    case "signal":
      return <g>
        <circle className="apex-kinetic__orbit apex-kinetic__orbit--primary" cx="650" cy="405" r="174" pathLength="1" />
        <circle className="apex-kinetic__orbit apex-kinetic__orbit--secondary apex-kinetic__detail" cx="650" cy="405" r="278" pathLength="1" />
        <ellipse className="apex-kinetic__orbit apex-kinetic__detail" cx="650" cy="405" rx="360" ry="112" transform="rotate(-24 650 405)" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--strong" d="M72 405h210l58-58h118m384 0h132l64-64h110M650 82v148m0 350v138" pathLength="1" />
        <path className="apex-kinetic__trace apex-kinetic__trace--secondary apex-kinetic__detail" d="M152 650h176l74-74h122m252-342h114l56 56v124" pathLength="1" />
        <circle className="apex-kinetic__node-halo" cx="650" cy="405" r="10" />
        <circle className="apex-kinetic__node apex-kinetic__node--one" cx="650" cy="405" r="4" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="360" cy="347" r="3" />
        <circle className="apex-kinetic__node apex-kinetic__detail" cx="1006" cy="283" r="3" />
        <path className="apex-kinetic__marker apex-kinetic__detail" d="M636 119h28m-14-14v28M932 610h28m-14-14v28" />
      </g>;
  }
}

const particlePaths: Record<GeometryVariant, readonly [string, string]> = {
  orbital: ["M440 548c118-88 222-180 386-197s275 61 374 4", "M512 636c98-144 234-218 391-213s216 72 298 94"],
  precision: ["M96 544H252V388H432", "M744 184H930V340h174"],
  circuit: ["M-40 210h260l58 58h220l54-54h132l46 46h160l72-72h320", "M-30 540h170l64-64h230l54 54h180l72-72h175l54 54h300"],
  constellation: ["M102 560 260 404 428 468 586 292 780 348 944 194 1102 266", "m260 404 38-198 288 86 194 56 22 258-352-176 272-88 188-146"],
  convergence: ["M-40 105c218 0 280 120 412 206s252 154 444 154h430", "M-40 648c216 0 294-126 418-196s230-94 420-94h444"],
  editorial: ["M72 184H356V616H72", "M356 184c192 0 324 68 398 216s188 216 374 216"],
  signal: ["M476 405a174 174 0 1 1 348 0a174 174 0 1 1-348 0", "M72 405h210l58-58h118"],
};

function GeometryParticles({ variant }: { variant: GeometryVariant }) {
  return <g className="apex-kinetic__particles" aria-hidden="true">
    {particlePaths[variant].map((path, index) => <path
      className={"apex-kinetic__particle apex-kinetic__particle--" + (index === 0 ? "one" : "two")}
      d={path}
      key={variant + "-" + index}
      pathLength="1"
    />)}
  </g>;
}

const preserveByPlacement: Record<GeometryPlacement, string> = {
  left: "xMinYMid slice",
  center: "xMidYMid slice",
  right: "xMaxYMid slice",
};

export function KineticGeometry({ variant, intensity = "medium", density = "balanced", placement = "right" }: KineticGeometryProps) {
  const className = ["apex-kinetic", "apex-kinetic--" + variant, "apex-kinetic--" + intensity, "apex-kinetic--" + density].join(" ");

  return (
    <div aria-hidden="true" className={"apex-kinetic-host apex-kinetic-host--" + variant} data-kinetic-host="" data-kinetic-variant={variant} data-kinetic-placement={placement}>
      <span className="apex-kinetic__pointer-light" />
      <svg aria-hidden="true" className={className} data-kinetic-geometry="" focusable="false" preserveAspectRatio={preserveByPlacement[placement]} viewBox="0 0 1200 800">
        <g className="apex-kinetic__scroll-layer">
          <GeometryArt variant={variant} />
          <GeometryParticles variant={variant} />
        </g>
      </svg>
    </div>
  );
}
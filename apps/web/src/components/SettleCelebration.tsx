import type { AnimationEvent, CSSProperties } from "react";

import {
  type SettleBurst,
  type SettleRocket,
  useSettleCelebrationStore,
} from "../settleCelebrationStore";

type RocketStyle = CSSProperties & {
  readonly "--rocket-drift": string;
  readonly "--rocket-tilt": string;
};

function rocketStyle(rocket: SettleRocket): RocketStyle {
  return {
    left: `${rocket.leftPercent}%`,
    fontSize: `${rocket.sizeRem}rem`,
    animationDelay: `${rocket.delayMs}ms`,
    animationDuration: `${rocket.durationMs}ms`,
    "--rocket-drift": `${rocket.driftVw}vw`,
    "--rocket-tilt": `${rocket.tiltDeg}deg`,
  };
}

export function SettleCelebration() {
  const burst = useSettleCelebrationStore((state) => state.burst);
  if (burst === null) return null;
  return <SettleCelebrationBurst key={burst.id} burst={burst} />;
}

function SettleCelebrationBurst({ burst }: { readonly burst: SettleBurst }) {
  const finish = useSettleCelebrationStore((state) => state.finish);
  const handleGlowEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) finish(burst.id);
  };

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
      <div className="t3-settle-glow absolute inset-0" onAnimationEnd={handleGlowEnd} />
      <div className="t3-settle-fire absolute inset-x-0 bottom-0 h-48">
        {burst.flames.map((flame) => (
          <span
            key={flame.id}
            className="t3-settle-flame absolute bottom-0 select-none"
            style={
              {
                left: `${flame.leftPercent}%`,
                fontSize: `${flame.sizeRem}rem`,
                animationDelay: `${flame.delayMs}ms`,
              } satisfies CSSProperties
            }
          >
            🔥
          </span>
        ))}
      </div>
      {burst.rockets.map((rocket) => (
        <span
          key={rocket.id}
          className="t3-settle-rocket absolute select-none"
          style={rocketStyle(rocket)}
        >
          🚀
        </span>
      ))}
    </div>
  );
}

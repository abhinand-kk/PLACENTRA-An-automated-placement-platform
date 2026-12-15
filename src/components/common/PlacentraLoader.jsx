import React from 'react';
import './PlacentraLoader.css';

const CURSIVE_LOADING_PATH = [
  'M 0 104 L 348 104',
  // l
  'C 362 104, 380 68, 376 44',
  'C 374 37, 365 39, 364 56',
  'C 362 78, 360 104, 371 104',
  'C 377 104, 382 95, 387 86',
  // o
  'C 394 76, 406 74, 413 80',
  'C 402 72, 386 80, 386 93',
  'C 386 106, 409 107, 416 92',
  'C 418 87, 416 81, 413 80',
  'C 416 86, 423 88, 431 84',
  // a
  'C 438 77, 450 75, 457 80',
  'C 446 73, 430 81, 430 94',
  'C 430 106, 450 106, 458 88',
  'C 459 80, 459 77, 459 77',
  'C 458 90, 457 104, 465 104',
  'C 470 104, 474 95, 479 86',
  // d
  'C 486 77, 497 75, 504 80',
  'C 493 73, 478 81, 478 94',
  'C 478 106, 497 106, 506 86',
  'C 508 70, 512 46, 511 38',
  'C 509 48, 504 104, 513 104',
  'C 519 104, 524 89, 528 76',
  // i
  'C 526 92, 526 104, 534 104',
  'C 540 104, 544 92, 548 80',
  // n
  'C 549 90, 548 104, 548 104',
  'C 551 86, 559 75, 566 77',
  'C 572 79, 569 104, 577 104',
  'C 582 104, 586 94, 590 85',
  // g
  'C 596 77, 607 75, 614 80',
  'C 603 73, 588 81, 588 94',
  'C 588 106, 607 106, 615 86',
  'C 616 80, 616 78, 616 78',
  'C 615 102, 613 132, 605 138',
  'C 597 143, 591 132, 599 121',
  'C 605 112, 616 104, 628 104',
  // exit line
  'L 960 104',
].join(' ');

export default function PlacentraLoader({ message = 'Loading PLACENTRA...' }) {
  return (
    <div className="placentra-loader-screen" role="status" aria-live="polite">
      <div className="placentra-loader-stage">
        <svg
          className="placentra-cursive-svg"
          viewBox="0 0 960 160"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="placentraCalligraphyGrad"
              gradientUnits="userSpaceOnUse"
              x1="120"
              y1="104"
              x2="840"
              y2="104"
            >
              <stop offset="0%" stopColor="#0A192F" />
              <stop offset="38%" stopColor="#2563EB" />
              <stop offset="72%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>

          <path
            className="placentra-cursive-stroke"
            d={CURSIVE_LOADING_PATH}
            pathLength="1000"
            stroke="url(#placentraCalligraphyGrad)"
          />

          <circle
            className="placentra-cursive-dot"
            cx="529"
            cy="63"
            r="2.3"
            fill="#2563EB"
          />
        </svg>

        <div className="placentra-loader-caption">
          <img
            src="/placentra-logo.png"
            alt="PLACENTRA"
            className="placentra-loader-logo"
          />
          <span>{message}</span>
        </div>
      </div>
    </div>
  );
}

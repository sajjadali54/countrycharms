import React from 'react';
import { FOOD, HOTEL } from '../../data/utils';

// Drawn scenes for posts without a photo. They need no downloads and never break.
const PALETTES = [
  { sky: '#f7dcb4', sun: '#e8804f', back: '#9dbb9b', middle: '#5b8a6b', front: '#1f4d3a' },
  { sky: '#cfe3e2', sun: '#f6e3a8', back: '#8fb3b5', middle: '#4f8388', front: '#22494f' },
  { sky: '#f4c9b4', sun: '#fbe7c0', back: '#d08c74', middle: '#a55a49', front: '#5e2f2c' },
  { sky: '#dfe5c4', sun: '#f2b35d', back: '#b5c283', middle: '#7d9450', front: '#43562a' },
  { sky: '#d9d6e6', sun: '#f3c6a0', back: '#a3a0c2', middle: '#6b6a97', front: '#37375f' },
];

function Hills({ colors }) {
  return (
    <>
      <path d="M0 190 90 100l60 55 70-85 90 100 40-35 50 55v110H0z" fill={colors.back} />
      <path d="M0 225c70-45 140-40 210-8s130 22 190-14v97H0z" fill={colors.middle} />
      <path d="M0 262c90-28 170-22 250-4s110 8 150-4v46H0z" fill={colors.front} />
    </>
  );
}

function Town({ colors }) {
  const windows = [];
  for (let y = 105; y <= 215; y += 32) {
    for (let x = 163; x <= 223; x += 30) windows.push([x, y]);
  }
  return (
    <>
      <path d="M0 210h50v-60h60v90H0zM300 240V130h55v50h45v60z" fill={colors.back} />
      <path d="M80 270V160l40-30 40 30v110zM235 270V145h75v125z" fill={colors.middle} />
      <path d="M145 270V85h110v185z" fill={colors.front} />
      {windows.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="14" height="18" rx="3" fill={colors.sun} />
      ))}
      <path d="M0 262h400v38H0z" fill={colors.front} />
    </>
  );
}

function Bowl({ colors }) {
  return (
    <>
      <path d="M0 225h400v75H0z" fill={colors.back} />
      <g fill="none" stroke={colors.middle} strokeWidth="7" strokeLinecap="round">
        <path d="M165 105c-14-16 14-26 0-44M200 98c-14-16 14-26 0-44M235 105c-14-16 14-26 0-44" />
      </g>
      <circle cx="165" cy="146" r="22" fill={colors.middle} />
      <circle cx="205" cy="140" r="26" fill={colors.sun} />
      <circle cx="243" cy="148" r="20" fill={colors.back} />
      <path d="M100 150h200c0 58-40 95-100 95s-100-37-100-95z" fill={colors.front} />
      <rect x="160" y="240" width="80" height="12" rx="6" fill={colors.front} />
    </>
  );
}

function PostArt({ id, category, className }) {
  const colors = PALETTES[id % PALETTES.length];
  const Scene = category === HOTEL ? Town : category === FOOD ? Bowl : Hills;
  return (
    <svg className={className} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="300" fill={colors.sky} />
      {category !== FOOD && <circle cx={70 + ((id * 67) % 260)} cy="72" r="30" fill={colors.sun} />}
      <Scene colors={colors} />
    </svg>
  );
}

export default PostArt;

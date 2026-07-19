'use strict';

const FILTERS = {
  bassboost: 'equalizer=f=60:width_type=o:width=2:g=12,equalizer=f=120:width_type=o:width=2:g=6',
  treble: 'equalizer=f=8000:width_type=o:width=2:g=7',
  nightcore: 'asetrate=48000*1.25,aresample=48000,atempo=1.06',
  vaporwave: 'asetrate=48000*0.8,aresample=48000,atempo=1.0',
  karaoke: 'pan=stereo|c0=c0-c1|c1=c1-c0',
  '8d': 'apulsator=hz=0.08',
};

const FILTER_NAMES = Object.keys(FILTERS);

function isValidFilter(name) {
  return FILTER_NAMES.includes(String(name).toLowerCase());
}

function buildSpeedFilter(speed) {
  let remaining = Math.min(Math.max(speed, 0.25), 4.0);
  const parts = [];

  while (remaining > 2.0) {
    parts.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    parts.push('atempo=0.5');
    remaining /= 0.5;
  }
  parts.push(`atempo=${remaining.toFixed(3)}`);

  return parts.join(',');
}

function buildFilterChain(activeFilters, speed = 1.0) {
  const filterList = [];

  for (const name of activeFilters) {
    const key = String(name).toLowerCase();
    if (FILTERS[key]) filterList.push(FILTERS[key]);
  }

  if (Math.abs(speed - 1.0) > 0.001) {
    filterList.push(buildSpeedFilter(speed));
  }

  if (filterList.length === 0) return null;
  return filterList.join(',');
}

module.exports = {
  FILTERS,
  FILTER_NAMES,
  isValidFilter,
  buildFilterChain,
  buildSpeedFilter,
};

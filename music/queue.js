'use strict';

class Queue {
  constructor(guildId) {
    this.guildId = guildId;

    this.tracks = [];
    this.history = [];
    this.currentTrack = null;

    this.loopMode = 'off';
    this.autoplay = false;

    this.textChannelId = null;
    this.voiceChannelId = null;

    this.volume = 100;
    this.activeFilters = new Set();
    this.speed = 1.0;

    this.playbackPositionSec = 0;
    this.maxQueueSize = 500;
    this.idleTimer = null;
  }

  isEmpty() {
    return !this.currentTrack && this.tracks.length === 0;
  }

  size() {
    return this.tracks.length;
  }

  addTrack(track) {
    if (this.maxQueueSize > 0 && this.tracks.length >= this.maxQueueSize) {
      return false;
    }
    this.tracks.push(track);
    return true;
  }

  addTracks(tracks) {
    let added = 0;
    let skipped = 0;
    for (const track of tracks) {
      if (this.addTrack(track)) {
        added += 1;
      } else {
        skipped += 1;
      }
    }
    return { added, skipped };
  }

  removeTrack(position) {
    const index = position - 1;
    if (index < 0 || index >= this.tracks.length) return null;
    const [removed] = this.tracks.splice(index, 1);
    return removed;
  }

  clear() {
    this.tracks = [];
  }

  shuffle() {
    for (let i = this.tracks.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    }
  }

  swap(position1, position2) {
    const i = position1 - 1;
    const j = position2 - 1;
    if (i < 0 || j < 0 || i >= this.tracks.length || j >= this.tracks.length) return false;
    [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    return true;
  }

  move(from, to) {
    const fromIndex = from - 1;
    const toIndex = to - 1;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= this.tracks.length ||
      toIndex >= this.tracks.length
    ) {
      return false;
    }
    const [track] = this.tracks.splice(fromIndex, 1);
    this.tracks.splice(toIndex, 0, track);
    return true;
  }

  jumpTo(position) {
    const index = position - 1;
    if (index < 0 || index >= this.tracks.length) return null;

    if (this.currentTrack) this.history.push(this.currentTrack);
    const skipped = this.tracks.splice(0, index);
    this.history.push(...skipped);

    const [nextTrack] = this.tracks.splice(0, 1);
    this.currentTrack = nextTrack || null;
    return this.currentTrack;
  }

  advance() {
    if (this.loopMode === 'song' && this.currentTrack) {
      return this.currentTrack;
    }

    if (this.currentTrack) {
      this.history.push(this.currentTrack);
      if (this.loopMode === 'queue') {
        this.tracks.push(this.currentTrack);
      }
    }

    const next = this.tracks.shift();
    this.currentTrack = next || null;
    return this.currentTrack;
  }

  previous() {
    if (this.history.length === 0) return null;
    const prevTrack = this.history.pop();
    if (this.currentTrack) this.tracks.unshift(this.currentTrack);
    this.currentTrack = prevTrack;
    return this.currentTrack;
  }

  getRecentHistory(limit = 10) {
    return this.history.slice(-limit).reverse();
  }
}

module.exports = Queue;

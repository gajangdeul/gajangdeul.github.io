/** Ground-plane occupancy, independent of animation height and camera heading. */
export function zoneOccupancy(zone, members, expectedCount, footRadius = .28, radiusExtra = 0) {
  const positions = members.filter(member => member.ready && Array.isArray(member.worldPosition)
    && Number.isFinite(member.worldPosition[0]) && Number.isFinite(member.worldPosition[2]));
  const ready = positions.length === expectedCount && new Set(positions.map(member => member.id)).size === expectedCount;
  const radius = Math.max(0, zone.radius + radiusExtra - footRadius);
  const distances = positions.map(member => Math.hypot(member.worldPosition[0] - zone.entrance[0], member.worldPosition[2] - zone.entrance[2]));
  const inside = distances.filter(distance => distance <= radius).length;
  return { ready, inside, allInside: ready && inside === expectedCount, distance: distances.length ? Math.max(...distances) : Infinity };
}

/** Wait for every actor, show one arrival response, then use normal navigation. */
export function createZoneEntryGate({ zones, expectedCount, settleSeconds = .14, feedbackSeconds = .55 }) {
  const blocked = new Set();
  let pending = null;
  let result = { phase: 'idle', page: '', inside: 0, total: expectedCount, progress: 0, events: [] };
  return {
    // Explicit navigation can enter a section without an automatic pending
    // arrival. Latch that pad when leaving so it cannot immediately reopen.
    // Manual buttons/E/Enter bypass this auto-entry gate and remain available.
    lockUntilExit(page) {
      if (Object.prototype.hasOwnProperty.call(zones, page)) blocked.add(page);
    },
    cancel(suppress = false) {
      if (pending && suppress) blocked.add(pending.page);
      pending = null;
      result = { phase: 'idle', page: '', inside: 0, total: expectedCount, progress: 0, events: [] };
    },
    update({ delta, members, enabled }) {
      const observations = Object.entries(zones).map(([page, zone]) => ({ page, zone, ...zoneOccupancy(zone, members, expectedCount) }));
      // Returning from a section while still standing on its pad must not open it again.
      for (const observation of observations) if (blocked.has(observation.page)) {
        const outside = zoneOccupancy(observation.zone, members, expectedCount, .28, .45);
        if (outside.ready && outside.inside === 0) blocked.delete(observation.page);
      }
      const events = [];
      if (!enabled) {
        if (pending) events.push({ type: 'cancel', page: pending.page });
        pending = null;
        return result = { phase: 'idle', page: '', inside: 0, total: expectedCount, progress: 0, events };
      }
      const candidate = observations.filter(item => item.inside > 0).sort((a, b) => b.inside - a.inside || a.distance - b.distance)[0];
      const full = observations.find(item => item.allInside && !blocked.has(item.page));
      if (pending && pending.page !== full?.page) {
        events.push({ type: 'cancel', page: pending.page });
        pending = null;
      }
      if (!full) return result = {
        phase: candidate ? blocked.has(candidate.page) ? 'cooldown' : 'approach' : 'idle',
        page: candidate?.page || '', inside: candidate?.inside || 0, total: expectedCount, progress: 0, events,
      };
      if (!pending) pending = { page: full.page, elapsed: 0, feedbackStarted: false };
      pending.elapsed += Math.max(0, delta);
      if (!pending.feedbackStarted && pending.elapsed >= settleSeconds) {
        pending.feedbackStarted = true;
        events.push({ type: 'feedback', page: pending.page });
      }
      const progress = Math.min(1, Math.max(0, (pending.elapsed - settleSeconds) / feedbackSeconds));
      if (progress >= 1) {
        const page = pending.page;
        blocked.add(page); pending = null;
        events.push({ type: 'commit', page });
        return result = { phase: 'complete', page, inside: expectedCount, total: expectedCount, progress: 1, events };
      }
      return result = { phase: pending.feedbackStarted ? 'feedback' : 'settling', page: pending.page, inside: expectedCount, total: expectedCount, progress, events };
    },
    getState() { return { ...result, blocked: [...blocked] }; },
  };
}

// Wearable integration layer. Each adapter exposes the same shape so a native wrapper
// (Capacitor / React Native) or a cloud bridge can implement it later without touching the app.
// interface Adapter { id, name, status, available(): Promise<bool>, authorize(): Promise<bool>,
//   fetchWorkout({start, end}): Promise<{avgHR?, kcal?, durationMin?}>, fetchRecovery(date): Promise<{restingHR?, sleepHours?, recovery?}> }
// Rule: when wearable calories exist they REPLACE the app's estimate for that session (never added).

const notInBrowser = 'Needs native app or cloud bridge';
export const WEARABLES = [
  { id: 'apple_health', name: 'Apple Health / Apple Watch', status: notInBrowser },
  { id: 'health_connect', name: 'Google Health Connect', status: notInBrowser },
  { id: 'whoop', name: 'WHOOP', status: 'Needs OAuth server' },
  { id: 'fitbit', name: 'Fitbit', status: 'Needs OAuth server' },
  { id: 'garmin', name: 'Garmin', status: 'Needs partner API' },
  { id: 'manual', name: 'Manual entry', status: 'Available' },
].map(w => ({ ...w, available: async () => w.id === 'manual', authorize: async () => w.id === 'manual', fetchWorkout: async () => ({}), fetchRecovery: async () => ({}) }));

// Merge wearable data into a session without double counting.
export function mergeWearable(session, data) {
  const w = { ...(session.wearable || {}) };
  if (data.avgHR) w.avgHR = data.avgHR;
  if (data.kcal) w.kcal = data.kcal; // replaces estimate in calories.estimateSession
  return { ...session, wearable: w };
}

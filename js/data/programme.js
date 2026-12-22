// The built-in Upper/Lower programme. Data only.
// Item: [exercise id, sets, repMin, repMax, rest seconds, fallback ids, superset group]
const I = (id, sets, repMin, repMax, rest, alt = [], ss = null) => ({ id, sets, repMin, repMax, rest, alt, ss });

export const PROGRAMME = {
  name: 'Upper/Lower programme',
  order: ['upper_a', 'lower_a', 'upper_b', 'lower_b'], // the optional day is never forced into the queue
  days: {
    upper_a: { name: 'Upper A', weekday: 0, category: 'upper',
      short: [I('machine_chest_press', 3, 6, 10, 120, ['db_bench', 'smith_bench']), I('lat_pulldown', 3, 8, 12, 120, ['single_cable_pulldown', 'assisted_pullup']), I('seated_cable_row', 3, 8, 12, 90, ['machine_row', 'db_row']), I('seated_db_press', 2, 8, 12, 90, ['machine_shoulder_press', 'standing_db_press'])],
      long: [I('db_lateral', 2, 12, 15, 60, ['cable_lateral']), I('cable_pushdown', 2, 10, 15, 60, ['band_pushdown', 'overhead_db_ext'], 'arms'), I('ez_curl', 2, 10, 15, 60, ['db_curl'], 'arms')] },
    lower_a: { name: 'Lower A', weekday: 1, category: 'lower',
      short: [I('leg_press', 3, 8, 12, 120, ['hack_squat', 'goblet_squat']), I('db_rdl', 3, 8, 12, 120, ['rdl']), I('seated_leg_curl', 3, 10, 15, 90, ['lying_leg_curl', 'db_leg_curl', 'band_leg_curl']), I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat'])],
      long: [I('seated_calf', 2, 12, 15, 60, []), I('cable_crunch', 2, 10, 15, 60, ['reverse_crunch'])] },
    upper_b: { name: 'Upper B', weekday: 3, category: 'upper',
      short: [I('incline_db_bench', 3, 8, 12, 120, ['incline_smith', 'db_floor_press']), I('assisted_pullup', 3, 8, 12, 120, ['close_pulldown', 'lat_pulldown', 'db_row']), I('machine_row', 3, 8, 12, 90, ['chest_supported_db_row', 'seated_cable_row', 'db_bent_row']), I('pec_deck', 2, 12, 15, 60, ['cable_fly', 'db_fly'])],
      long: [I('reverse_pec_deck', 2, 12, 15, 60, ['cable_rear_fly', 'db_rear_fly']), I('db_curl', 2, 10, 15, 60, ['cable_curl'], 'arms'), I('overhead_cable_ext', 2, 10, 15, 60, ['overhead_db_ext'], 'arms')] },
    lower_b: { name: 'Lower B', weekday: 4, category: 'lower',
      short: [I('hip_thrust', 3, 8, 12, 120, ['smith_hip_thrust', 'db_hip_thrust', 'glute_bridge']), I('hack_squat', 3, 8, 12, 120, ['leg_press', 'goblet_squat']), I('lying_leg_curl', 3, 10, 15, 90, ['seated_leg_curl', 'db_leg_curl', 'band_leg_curl']), I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat'])],
      long: [I('hip_abduction', 2, 12, 15, 60, ['cable_hip_abduction', 'band_walk']), I('dead_bug', 2, 10, 15, 60, [])] },
    extra: { name: 'Arms, shoulders & cardio', weekday: 5, category: 'shoulders_arms', optional: true,
      short: [I('cable_lateral', 3, 12, 15, 60, ['db_lateral']), I('incline_db_curl', 3, 10, 15, 60, ['db_curl'], 'arms'), I('cable_pushdown', 3, 10, 15, 60, ['band_pushdown', 'overhead_db_ext'], 'arms'), I('face_pull', 2, 15, 15, 60, ['band_face_pull', 'db_rear_fly']), I('bike', 1, 10, 10, 0, ['rower'])],
      long: [] },
  },
};

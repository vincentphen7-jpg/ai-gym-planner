// The ready-made programmes. Data only.
// Item: [exercise id, sets, repMin, repMax, rest seconds, fallback ids, superset group]
const I = (id, sets, repMin, repMax, rest, alt = [], ss = null) => ({ id, sets, repMin, repMax, rest, alt, ss });

// Muscles come back about twice a week, big movements first. Day keys are unique over all programmes, because plans and
// finished workouts only store the day (`prog`). Never rename or reuse a key.
export const PROGRAMME = {
  name: 'Upper/Lower programme', level: 'Every level', about: 'Every muscle twice a week, with enough rest in between. A good all-round choice.',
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

const FULL_BODY = {
  name: 'Full Body programme', level: 'Good for beginners', about: 'The whole body every time, always with a rest day after it. Missing a day hurts least here.',
  order: ['full_a', 'full_b', 'full_c'],
  days: {
    full_a: { name: 'Full Body A', weekday: 0, category: 'full',
      short: [I('leg_press', 3, 8, 12, 120, ['hack_squat', 'goblet_squat']), I('machine_chest_press', 3, 8, 12, 90, ['db_bench', 'db_floor_press']), I('seated_cable_row', 3, 8, 12, 90, ['machine_row', 'db_bent_row']), I('seated_leg_curl', 2, 10, 15, 60, ['lying_leg_curl', 'band_leg_curl'])],
      long: [I('db_lateral', 2, 12, 15, 60, ['cable_lateral']), I('db_curl', 2, 10, 15, 60, ['cable_curl'], 'arms'), I('cable_pushdown', 2, 10, 15, 60, ['band_pushdown', 'overhead_db_ext'], 'arms'), I('dead_bug', 2, 10, 15, 60)] },
    full_b: { name: 'Full Body B', weekday: 2, category: 'full',
      short: [I('hip_thrust', 3, 8, 12, 120, ['smith_hip_thrust', 'db_hip_thrust', 'glute_bridge']), I('lat_pulldown', 3, 8, 12, 90, ['single_cable_pulldown', 'assisted_pullup']), I('seated_db_press', 3, 8, 12, 90, ['machine_shoulder_press', 'single_db_press']), I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat'])],
      long: [I('pec_deck', 2, 12, 15, 60, ['cable_fly', 'band_fly']), I('face_pull', 2, 12, 15, 60, ['band_face_pull', 'db_rear_fly']), I('seated_calf', 2, 12, 15, 60), I('cable_crunch', 2, 10, 15, 60, ['reverse_crunch'])] },
    full_c: { name: 'Full Body C', weekday: 4, category: 'full',
      short: [I('db_rdl', 3, 8, 12, 120, ['rdl']), I('incline_db_bench', 3, 8, 12, 90, ['incline_smith', 'db_floor_press']), I('machine_row', 3, 8, 12, 90, ['chest_supported_db_row', 'db_bent_row']), I('hack_squat', 2, 8, 12, 90, ['leg_press', 'goblet_squat'])],
      long: [I('cable_lateral', 2, 12, 15, 60, ['db_lateral']), I('incline_db_curl', 2, 10, 15, 60, ['db_curl'], 'arms'), I('overhead_cable_ext', 2, 10, 15, 60, ['overhead_db_ext'], 'arms'), I('dead_bug', 2, 10, 15, 60)] },
  },
};

const BUSY = {
  name: 'Busy week programme', level: 'Every level', about: 'Two sessions that cover the whole body, for weeks with little time.',
  order: ['busy_a', 'busy_b'],
  days: {
    busy_a: { name: 'Full Body 1', weekday: 0, category: 'full',
      short: [I('leg_press', 3, 8, 12, 120, ['hack_squat', 'goblet_squat']), I('db_bench', 3, 8, 12, 90, ['machine_chest_press', 'db_floor_press']), I('seated_cable_row', 3, 8, 12, 90, ['machine_row', 'db_bent_row']), I('lying_leg_curl', 2, 10, 15, 60, ['seated_leg_curl', 'band_leg_curl'])],
      long: [I('seated_db_press', 2, 8, 12, 90, ['machine_shoulder_press', 'single_db_press']), I('db_curl', 3, 10, 15, 60, ['cable_curl'], 'arms'), I('cable_pushdown', 3, 10, 15, 60, ['band_pushdown', 'overhead_db_ext'], 'arms')] },
    busy_b: { name: 'Full Body 2', weekday: 3, category: 'full',
      short: [I('db_rdl', 3, 8, 12, 120, ['rdl']), I('lat_pulldown', 3, 8, 12, 90, ['single_cable_pulldown', 'assisted_pullup']), I('incline_db_bench', 3, 8, 12, 90, ['incline_smith', 'db_floor_press']), I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat'])],
      long: [I('machine_row', 2, 8, 12, 90, ['chest_supported_db_row', 'db_bent_row']), I('db_lateral', 3, 12, 15, 60, ['cable_lateral']), I('cable_crunch', 2, 10, 15, 60, ['reverse_crunch'])] },
  },
};

const FIVE = {
  name: 'Push Pull Legs + Upper Lower', level: 'Some experience', about: 'More work per muscle, and each day has its own focus. For when you can really come five times.',
  order: ['five_push', 'five_pull', 'five_legs', 'five_upper', 'five_lower'],
  days: {
    five_push: { name: 'Push Day', weekday: 0, category: 'push',
      short: [I('db_bench', 3, 6, 10, 120, ['machine_chest_press', 'db_floor_press']), I('seated_db_press', 3, 8, 12, 90, ['machine_shoulder_press', 'single_db_press']), I('pec_deck', 2, 12, 15, 60, ['cable_fly', 'band_fly']), I('cable_pushdown', 2, 10, 15, 60, ['band_pushdown', 'overhead_db_ext'])],
      long: [I('incline_smith', 3, 8, 12, 90, ['incline_db_bench']), I('db_lateral', 3, 12, 15, 60, ['cable_lateral'])] },
    five_pull: { name: 'Pull Day', weekday: 1, category: 'pull',
      short: [I('lat_pulldown', 3, 8, 12, 120, ['single_cable_pulldown', 'assisted_pullup']), I('machine_row', 3, 8, 12, 90, ['seated_cable_row', 'db_bent_row']), I('reverse_pec_deck', 2, 12, 15, 60, ['cable_rear_fly', 'db_rear_fly']), I('ez_curl', 2, 10, 15, 60, ['db_curl'])],
      long: [I('straight_arm_pulldown', 3, 10, 15, 60, ['db_pullover']), I('db_shrug', 3, 10, 15, 60, ['cable_shrug'])] },
    five_legs: { name: 'Leg Day', weekday: 2, category: 'legs',
      short: [I('leg_press', 3, 8, 12, 120, ['hack_squat', 'goblet_squat']), I('db_rdl', 3, 8, 12, 120, ['rdl']), I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat']), I('seated_leg_curl', 2, 10, 15, 60, ['lying_leg_curl', 'band_leg_curl'])],
      long: [I('hip_abduction', 2, 12, 15, 60, ['cable_hip_abduction', 'band_walk']), I('seated_calf', 3, 12, 15, 60), I('cable_crunch', 2, 10, 15, 60, ['reverse_crunch'])] },
    five_upper: { name: 'Upper Body', weekday: 4, category: 'upper',
      short: [I('incline_db_bench', 3, 8, 12, 90, ['incline_smith', 'db_floor_press']), I('seated_cable_row', 3, 8, 12, 90, ['machine_row', 'db_bent_row']), I('close_pulldown', 2, 8, 12, 90, ['lat_pulldown', 'single_cable_pulldown', 'assisted_pullup']), I('cable_lateral', 2, 12, 15, 60, ['db_lateral'])],
      long: [I('face_pull', 2, 12, 15, 60, ['band_face_pull', 'db_rear_fly']), I('incline_db_curl', 3, 10, 15, 60, ['db_curl'], 'arms'), I('overhead_cable_ext', 3, 10, 15, 60, ['overhead_db_ext'], 'arms')] },
    five_lower: { name: 'Lower Body', weekday: 5, category: 'lower',
      short: [I('hip_thrust', 3, 8, 12, 120, ['smith_hip_thrust', 'db_hip_thrust', 'glute_bridge']), I('hack_squat', 3, 8, 12, 120, ['leg_press', 'goblet_squat']), I('lying_leg_curl', 3, 10, 15, 60, ['seated_leg_curl', 'band_leg_curl'])],
      long: [I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat']), I('cable_kickback', 2, 12, 15, 60, ['donkey_kick']), I('dead_bug', 2, 10, 15, 60)] },
  },
};

const HOME = {
  name: 'Dumbbell programme', level: 'Every level', about: 'Only dumbbells and the floor, for at home, in a hotel or when the gym is packed.',
  order: ['db_a', 'db_b', 'db_c'],
  days: {
    db_a: { name: 'Dumbbells A', weekday: 0, category: 'full',
      short: [I('goblet_squat', 3, 8, 12, 90, ['bw_squat']), I('db_floor_press', 3, 8, 12, 90, ['pushup']), I('db_bent_row', 3, 8, 12, 90, ['band_row']), I('db_lateral', 2, 12, 15, 60, ['band_lateral'])],
      long: [I('glute_bridge', 3, 12, 15, 60), I('db_curl', 3, 10, 15, 60, ['band_curl'], 'arms'), I('overhead_db_ext', 3, 10, 15, 60, ['band_pushdown'], 'arms'), I('dead_bug', 2, 10, 15, 60)] },
    db_b: { name: 'Dumbbells B', weekday: 2, category: 'full',
      short: [I('db_rdl', 3, 8, 12, 90, ['band_good_morning']), I('single_db_press', 3, 8, 12, 90, ['band_ohp']), I('db_bent_row', 3, 8, 12, 90, ['band_row']), I('reverse_crunch', 2, 10, 15, 60)],
      long: [I('heel_goblet_squat', 3, 10, 15, 90, ['bw_squat']), I('knee_pushup', 3, 8, 15, 60, ['pushup']), I('db_rear_fly', 2, 12, 15, 60, ['band_pull_apart']), I('plank', 2, 20, 40, 60)] },
    db_c: { name: 'Dumbbells C', weekday: 4, category: 'full',
      short: [I('sumo_squat', 3, 8, 12, 90, ['band_squat']), I('db_bench', 3, 8, 12, 90, ['db_floor_press', 'pushup']), I('db_row', 3, 8, 12, 90, ['db_bent_row', 'band_row']), I('db_lateral', 2, 12, 15, 60, ['band_lateral'])],
      long: [I('glute_bridge', 2, 12, 15, 60), I('hammer_curl', 3, 10, 15, 60, ['band_curl'], 'arms'), I('overhead_db_ext', 3, 10, 15, 60, ['band_pushdown'], 'arms'), I('bird_dog', 2, 10, 15, 60)] },
  },
};

const STRENGTH = {
  name: 'Strength programme', level: 'Some experience', about: 'Get stronger on the big barbell lifts: few repetitions, long rests. Learn the technique first and start light.',
  order: ['str_a', 'str_b', 'str_c'],
  days: {
    str_a: { name: 'Strength A', weekday: 0, category: 'full',
      short: [I('back_squat', 3, 4, 6, 180, ['smith_squat', 'leg_press', 'goblet_squat']), I('bb_bench', 3, 4, 6, 180, ['smith_bench', 'db_bench', 'db_floor_press'])],
      long: [I('bb_row', 3, 6, 10, 120, ['seated_cable_row', 'db_bent_row']), I('seated_leg_curl', 2, 8, 12, 60, ['lying_leg_curl', 'band_leg_curl']), I('plank', 2, 20, 40, 60)] },
    str_b: { name: 'Strength B', weekday: 2, category: 'full',
      short: [I('deadlift', 2, 4, 6, 180, ['db_rdl']), I('ohp', 3, 4, 6, 180, ['smith_ohp', 'seated_db_press', 'single_db_press'])],
      long: [I('lat_pulldown', 3, 6, 10, 120, ['single_cable_pulldown', 'assisted_pullup']), I('leg_ext', 2, 8, 12, 60, ['heel_goblet_squat']), I('cable_crunch', 2, 10, 15, 60, ['reverse_crunch'])] },
    str_c: { name: 'Strength C', weekday: 4, category: 'full',
      short: [I('bb_bench', 3, 6, 8, 150, ['smith_bench', 'db_bench', 'db_floor_press']), I('back_squat', 3, 6, 8, 150, ['smith_squat', 'leg_press', 'goblet_squat'])],
      long: [I('seated_cable_row', 3, 6, 10, 120, ['machine_row', 'db_bent_row']), I('db_curl', 2, 8, 12, 60, ['cable_curl'], 'arms'), I('cable_pushdown', 2, 8, 12, 60, ['band_pushdown', 'overhead_db_ext'], 'arms')] },
  },
};

// Built on the 2026 ACSM position stand on resistance training (Med Sci Sports Exerc 58(4):851–872): 10 or more sets per muscle a week in the 60 minute
// version, every muscle twice, adding weight or repetitions over time. tests/v112.mjs counts the sets.
const GROWTH = {
  name: 'Muscle Growth programme', goal: 'For muscle growth', level: 'Every level', about: 'The most complete one for building muscle: every big muscle gets 10 or more sets a week, spread over two days.',
  why: ['10 or more sets per muscle a week gave more growth than fewer sets (American College of Sports Medicine, 2026). You reach that with the 60 minute versions.', 'How the days are split matters little when the total is the same, so each session stays short enough to keep up.', 'Adding a little weight or a repetition over time does the work. You do not have to go until you fail.'],
  order: ['grow_upper_a', 'grow_lower_a', 'grow_upper_b', 'grow_lower_b'],
  days: {
    grow_upper_a: { name: 'Upper 1', weekday: 0, category: 'upper',
      short: [I('db_bench', 3, 6, 10, 90, ['machine_chest_press', 'db_floor_press']), I('lat_pulldown', 4, 8, 12, 90, ['single_cable_pulldown', 'assisted_pullup']), I('seated_cable_row', 3, 8, 12, 90, ['machine_row', 'db_bent_row']), I('db_lateral', 3, 12, 15, 60, ['cable_lateral'])],
      long: [I('pec_deck', 3, 10, 15, 60, ['cable_fly', 'band_fly']), I('ez_curl', 4, 8, 12, 60, ['db_curl'], 'arms'), I('cable_pushdown', 4, 8, 12, 60, ['band_pushdown', 'overhead_db_ext'], 'arms')] },
    grow_lower_a: { name: 'Lower 1', weekday: 1, category: 'lower',
      short: [I('leg_press', 3, 8, 12, 120, ['hack_squat', 'goblet_squat']), I('db_rdl', 3, 8, 12, 120, ['rdl']), I('leg_ext', 3, 10, 15, 60, ['heel_goblet_squat', 'bw_squat']), I('seated_leg_curl', 2, 10, 15, 60, ['lying_leg_curl', 'band_leg_curl'])],
      long: [I('hip_abduction', 3, 12, 15, 60, ['cable_hip_abduction', 'band_walk']), I('seated_calf', 3, 10, 15, 60), I('cable_crunch', 3, 10, 15, 60, ['reverse_crunch'])] },
    grow_upper_b: { name: 'Upper 2', weekday: 3, category: 'upper',
      short: [I('incline_db_bench', 3, 8, 12, 90, ['incline_smith', 'db_floor_press']), I('machine_row', 3, 8, 12, 90, ['chest_supported_db_row', 'seated_cable_row', 'db_bent_row']), I('close_pulldown', 3, 8, 12, 90, ['lat_pulldown', 'single_cable_pulldown', 'assisted_pullup']), I('cable_lateral', 3, 12, 15, 60, ['db_lateral'])],
      long: [I('cable_fly', 3, 10, 15, 60, ['pec_deck', 'band_fly']), I('reverse_pec_deck', 3, 12, 15, 60, ['cable_rear_fly', 'db_rear_fly']), I('incline_db_curl', 3, 10, 15, 60, ['db_curl'], 'arms'), I('overhead_cable_ext', 3, 10, 15, 60, ['overhead_db_ext'], 'arms')] },
    grow_lower_b: { name: 'Lower 2', weekday: 4, category: 'lower',
      short: [I('hip_thrust', 3, 8, 12, 120, ['smith_hip_thrust', 'db_hip_thrust', 'glute_bridge']), I('hack_squat', 3, 8, 12, 120, ['leg_press', 'goblet_squat']), I('lying_leg_curl', 3, 10, 15, 60, ['seated_leg_curl', 'band_leg_curl'])],
      long: [I('leg_ext', 3, 12, 15, 60, ['heel_goblet_squat', 'bw_squat']), I('cable_kickback', 2, 12, 15, 60, ['donkey_kick']), I('seated_calf', 3, 12, 15, 60), I('dead_bug', 2, 10, 15, 60)] },
  },
};

// Weights and cardio in one session. `cardio` = minutes at the end of the 30 and of the 60 minute version.
const FAT_LOSS = {
  name: 'Fat Loss programme', goal: 'For fat loss', level: 'Every level', about: 'Weights to keep your muscle, then easy cardio to burn more, in the same session.',
  why: ['Weights and cardio together took off about 1 kg more fat than weights alone (2025 review of studies).', 'Lifting while you eat less means you lose more fat and less muscle than with a diet alone (25 trials, 2025 review).', 'Food decides most of it: eat a little less than you use, with enough protein. Without that, no programme takes off much fat.'],
  order: ['cut_upper_a', 'cut_lower_a', 'cut_upper_b', 'cut_lower_b'],
  days: {
    cut_upper_a: { name: 'Fat Loss 1', weekday: 0, category: 'upper', cardio: [10, 15],
      short: [I('machine_chest_press', 3, 8, 12, 75, ['db_bench', 'db_floor_press']), I('lat_pulldown', 3, 8, 12, 75, ['single_cable_pulldown', 'assisted_pullup']), I('seated_db_press', 2, 8, 12, 75, ['machine_shoulder_press', 'single_db_press'])],
      long: [I('seated_cable_row', 3, 8, 12, 75, ['machine_row', 'db_bent_row']), I('db_curl', 2, 10, 15, 45, ['cable_curl'], 'arms'), I('cable_pushdown', 2, 10, 15, 45, ['band_pushdown', 'overhead_db_ext'], 'arms')] },
    cut_lower_a: { name: 'Fat Loss 2', weekday: 1, category: 'lower', cardio: [10, 15],
      short: [I('leg_press', 3, 8, 12, 90, ['hack_squat', 'goblet_squat']), I('db_rdl', 3, 8, 12, 90, ['rdl'])],
      long: [I('seated_leg_curl', 3, 10, 15, 60, ['lying_leg_curl', 'band_leg_curl']), I('leg_ext', 2, 12, 15, 60, ['heel_goblet_squat', 'bw_squat']), I('cable_crunch', 2, 10, 15, 60, ['reverse_crunch'])] },
    cut_upper_b: { name: 'Fat Loss 3', weekday: 3, category: 'upper', cardio: [10, 15],
      short: [I('incline_db_bench', 3, 8, 12, 75, ['incline_smith', 'db_floor_press']), I('machine_row', 3, 8, 12, 75, ['chest_supported_db_row', 'seated_cable_row', 'db_bent_row']), I('db_lateral', 2, 12, 15, 60, ['cable_lateral'])],
      long: [I('close_pulldown', 3, 8, 12, 75, ['lat_pulldown', 'single_cable_pulldown', 'assisted_pullup']), I('pec_deck', 2, 12, 15, 60, ['cable_fly', 'band_fly']), I('face_pull', 2, 12, 15, 60, ['band_face_pull', 'db_rear_fly'])] },
    cut_lower_b: { name: 'Fat Loss 4', weekday: 4, category: 'lower', cardio: [10, 15],
      short: [I('hip_thrust', 3, 8, 12, 90, ['smith_hip_thrust', 'db_hip_thrust', 'glute_bridge']), I('hack_squat', 3, 8, 12, 90, ['leg_press', 'goblet_squat'])],
      long: [I('lying_leg_curl', 3, 10, 15, 60, ['seated_leg_curl', 'band_leg_curl']), I('hip_abduction', 2, 12, 15, 60, ['cable_hip_abduction', 'band_walk']), I('dead_bug', 2, 10, 15, 60)] },
  },
};
export const CARDIO = ['bike', 'rower', 'elliptical', 'treadmill_walk']; // joint-friendly first

export const DEFAULT_PROGRAMME = 'upper_lower';
export const PROGRAMMES = { upper_lower: PROGRAMME, growth: GROWTH, fat_loss: FAT_LOSS, full_body: FULL_BODY, busy: BUSY, five_day: FIVE, dumbbell: HOME, strength: STRENGTH };
// Every day of every programme by its key, and the programme it belongs to.
export const DAYS = Object.assign({}, ...Object.values(PROGRAMMES).map(p => p.days));
const OWNER = Object.fromEntries(Object.entries(PROGRAMMES).flatMap(([id, p]) => Object.keys(p.days).map(k => [k, id])));
export const programmeOfDay = day => OWNER[day] || null;
// Weekly plans from before 1.11 have no programme id: there was only one.
export const followedId = weekPlan => weekPlan?.split !== 'programme' ? null : PROGRAMMES[weekPlan.programme] ? weekPlan.programme : DEFAULT_PROGRAMME;

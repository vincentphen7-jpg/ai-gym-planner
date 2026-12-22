// Limitations and injuries: which exercises a body part rules out. Pure.
// profile.injuries = selected parts. profile.limitLevel[part] = 'full' (nothing that uses the part)
// or 'light' (only the risky ones; also the meaning of profiles saved before levels existed).
// This is general gym guidance, not medical advice.
import { allExercises } from '../data/exercises.js';

const w = s => s.split(' ');
const JUMPS = w('jump_squat jump_rope burpee jumping_jack high_knees mountain_climber');
const LUNGES = w('walking_lunge walking_lunge_bw bulgarian_split_squat smith_split_squat db_reverse_lunge bw_reverse_lunge lateral_lunge cossack_squat step_up');
const BAR_SQUATS = w('back_squat front_squat box_squat smith_squat');
const HANGS = w('dead_hang hanging_leg_raise hanging_knee_raise');
const PUSHES = w('h_push close_push incline_push v_push dip');
const LEGS = w('squat lunge hinge hip_thrust kickback cardio cardio_bw');

// avoid: left out at both levels. soft: only used when nothing better fits.
// full: also left out at level 'full', by movement pattern, by id, minus keep.
export const LIMITS = {
  neck: { label: 'Neck', avoid: w('hspu'), soft: w('bb_shrug good_morning back_squat crunch'),
    full: { pat: w('shrug upright v_push carry'), ids: [...BAR_SQUATS, ...w('smith_split_squat good_morning band_good_morning deadlift sumo_deadlift rack_pull crunch bicycle_crunch decline_situp v_up hollow_hold flutter_kick superman renegade_row burpee jump_rope treadmill_run jumping_jack high_knees')] } },
  shoulder: { label: 'Shoulder', avoid: w('cable_upright_row db_upright_row chest_dip triceps_dip bench_dip hspu assisted_dip'), soft: w('ohp pike_pushup bb_bench incline_bb_bench decline_bb_bench db_pullover skullcrusher'),
    full: { pat: [...PUSHES, ...w('fly h_pull v_pull pullover rear_delt lateral upright front_raise shrug carry')], ids: [...HANGS, ...BAR_SQUATS, ...w('smith_split_squat good_morning deadlift sumo_deadlift rack_pull kb_swing kb_swing_one plank side_plank copenhagen_plank ab_wheel bird_dog donkey_kick dead_bug superman hollow_hold v_up woodchopper cable_pallof band_pallof overhead_cable_ext band_overhead_ext overhead_db_ext skullcrusher db_skullcrusher incline_db_curl bayesian_curl spider_curl burpee mountain_climber jumping_jack jump_rope rower assault_bike elliptical')] } },
  elbow: { label: 'Elbow', avoid: w('jm_press'), soft: w('skullcrusher db_skullcrusher close_grip_bench overhead_db_ext diamond_pushup preacher_curl'),
    full: { pat: [...PUSHES, ...w('h_pull v_pull curl tri_ext forearm upright carry')], ids: [...HANGS, ...w('face_pull band_face_pull rear_delt_row cable_lateral_y front_squat ab_wheel plank side_plank copenhagen_plank svend_press burpee mountain_climber jump_rope rower assault_bike elliptical')] } },
  wrist: { label: 'Wrist / hand', avoid: w('hspu renegade_row'), soft: w('pushup deficit_pushup diamond_pushup front_squat bb_curl skullcrusher wrist_curl reverse_wrist_curl'),
    full: { pat: [...PUSHES, ...w('h_pull v_pull pullover curl tri_ext forearm upright shrug carry front_raise lateral fly rear_delt hinge')], ids: [...HANGS, ...BAR_SQUATS, ...w('goblet_squat heel_goblet_squat kb_goblet_squat sumo_squat band_squat walking_lunge db_reverse_lunge bulgarian_split_squat lateral_lunge step_up smith_split_squat ab_wheel bird_dog donkey_kick cable_crunch woodchopper cable_pallof band_pallof db_hip_thrust copenhagen_plank burpee mountain_climber jump_rope rower assault_bike elliptical')], keep: w('pec_deck reverse_pec_deck back_extension') } },
  chest: { label: 'Chest / ribs', avoid: w('chest_dip triceps_dip bench_dip'), soft: w('bb_bench decline_bb_bench db_fly incline_db_fly db_pullover'),
    full: { pat: w('h_push close_push incline_push fly dip pullover core_rot'), ids: w('chest_supported_db_row seal_row incline_rear_fly renegade_row burpee mountain_climber superman ab_wheel plank side_plank copenhagen_plank pike_pushup hspu rower assault_bike') } },
  upper_back: { label: 'Upper back', avoid: w('deadlift sumo_deadlift rack_pull pendlay_row'), soft: w('bb_row tbar_row meadows_row bb_shrug good_morning front_squat'),
    full: { pat: w('h_pull v_pull pullover shrug rear_delt upright hinge core_ext carry'), ids: [...HANGS, ...BAR_SQUATS, ...w('rower assault_bike superman ab_wheel burpee')] } },
  lower_back: { label: 'Lower back', avoid: w('deadlift sumo_deadlift good_morning pendlay_row rack_pull jm_press'), soft: w('bb_row back_squat rdl tbar_row meadows_row kb_swing kb_swing_one ohp standing_db_press v_up lying_leg_raise'),
    full: { pat: w('hinge core_ext core_flex core_rot carry squat lunge hip_thrust kickback upright cardio_bw'), ids: w('bb_row db_bent_row db_row kb_row tbar_row meadows_row smith_row landmine_row renegade_row inverted_row seated_cable_row wide_cable_row single_cable_row band_row ohp standing_db_press single_db_press kb_press band_ohp pike_pushup hspu landmine_press db_rear_fly rear_delt_row ab_wheel hollow_hold rower assault_bike treadmill_run stair_climber'), keep: w('bw_squat wall_sit glute_bridge') } },
  abdomen: { label: 'Abdomen / hernia', avoid: w('deadlift sumo_deadlift rack_pull v_up hanging_leg_raise ab_wheel back_squat front_squat box_squat'), soft: w('ohp standing_db_press bb_row pendlay_row leg_press hack_squat decline_situp lying_leg_raise farmer_carry'),
    full: { pat: w('core_flex core_anti core_rot core_ext hinge carry squat hip_thrust cardio_bw'), ids: w('ohp standing_db_press kb_press single_db_press bb_row pendlay_row tbar_row meadows_row landmine_row renegade_row smith_row db_bent_row pullup pullup_wide chinup neutral_pullup negative_pullup band_pullup dead_hang chest_dip triceps_dip pushup deficit_pushup decline_pushup diamond_pushup knee_pushup pike_pushup hspu inverted_row rower assault_bike treadmill_run'), keep: w('bw_squat wall_sit') } },
  hip: { label: 'Hip / groin', avoid: w('cossack_squat'), soft: w('sumo_deadlift sumo_squat hip_adduction bulgarian_split_squat deadlift'),
    full: { pat: [...LEGS, ...w('abduction adduction core_ext')], ids: w('decline_situp flutter_kick lying_leg_raise reverse_crunch v_up hanging_knee_raise hanging_leg_raise bicycle_crunch dead_bug bird_dog hollow_hold copenhagen_plank side_plank russian_twist renegade_row farmer_carry suitcase_carry nordic_curl') } },
  thigh: { label: 'Thigh / hamstring', avoid: w('deadlift sumo_deadlift good_morning nordic_curl sissy_squat treadmill_run jump_squat burpee high_knees jump_rope'), soft: [...LUNGES, ...w('back_squat front_squat rdl single_leg_rdl leg_ext lying_leg_curl kb_swing hip_adduction')],
    full: { pat: [...LEGS, ...w('leg_ext leg_curl adduction core_ext')], ids: w('band_walk copenhagen_plank flutter_kick lying_leg_raise hanging_leg_raise v_up') } },
  knee: { label: 'Knee', avoid: w('jump_squat sissy_squat jump_rope burpee'), soft: w('walking_lunge walking_lunge_bw bulgarian_split_squat leg_ext single_leg_ext front_squat back_squat cossack_squat lateral_lunge treadmill_run stair_climber'),
    full: { pat: w('squat lunge leg_ext leg_curl hip_thrust cardio cardio_bw calf'), ids: w('deadlift sumo_deadlift rack_pull kb_swing kb_swing_one single_leg_rdl knee_pushup ab_wheel cable_crunch machine_pullover donkey_kick bird_dog band_walk copenhagen_plank hanging_knee_raise bicycle_crunch farmer_carry suitcase_carry') } },
  calf: { label: 'Calf / shin / Achilles', avoid: [...JUMPS, ...w('treadmill_run stair_climber sissy_squat standing_calf smith_calf db_calf bw_calf leg_press_calf seated_calf')], soft: [...LUNGES, ...w('treadmill_walk back_squat')],
    full: { pat: w('calf lunge cardio cardio_bw carry'), ids: [...BAR_SQUATS, ...w('kb_swing kb_swing_one single_leg_rdl band_walk bw_squat goblet_squat kb_goblet_squat heel_goblet_squat band_squat sumo_squat')] } },
  ankle_foot: { label: 'Ankle / foot / toes', avoid: [...JUMPS, ...LUNGES, ...w('treadmill_run treadmill_walk stair_climber sissy_squat standing_calf smith_calf db_calf bw_calf leg_press_calf seated_calf back_squat front_squat box_squat')], soft: w('single_leg_rdl farmer_carry kb_swing kb_swing_one plank renegade_row'),
    full: { pat: [...LEGS, ...w('calf carry')], ids: w('band_walk cable_hip_abduction plank copenhagen_plank renegade_row pushup deficit_pushup decline_pushup diamond_pushup pike_pushup hspu nordic_curl inverted_row'), keep: w('back_extension donkey_kick') } },
};
export const PARTS = Object.keys(LIMITS);

const parts = profile => (profile?.injuries || []).filter(k => LIMITS[k]);
export const levelOf = (profile, part) => profile?.limitLevel?.[part] === 'full' ? 'full' : 'light';

export function ruledOutBy(ex, part, level) {
  const l = LIMITS[part]; if (!l) return false;
  if (l.avoid.includes(ex.id)) return true;
  if (level !== 'full' || l.full.keep?.includes(ex.id)) return false;
  return l.full.ids.includes(ex.id) || l.full.pat.includes(ex.pattern);
}
// Every exercise the profile's limitations rule out, custom ones included.
export function limitedIds(profile, custom = []) {
  const ps = parts(profile).map(p => [p, levelOf(profile, p)]);
  return new Set(ps.length ? allExercises(custom).filter(e => ps.some(([p, l]) => ruledOutBy(e, p, l))).map(e => e.id) : []);
}
export function softLimited(profile) { return new Set(parts(profile).flatMap(k => LIMITS[k].soft)); }

// True when any of these parts is limited (optionally only at level 'full'). Used for warm-ups and stretches.
export const hasLimit = (profile, list, level) => parts(profile).some(p => list.includes(p) && (!level || levelOf(profile, p) === level));
const LEG_PARTS = w('hip thigh knee calf ankle_foot'), ARM_PARTS = w('shoulder elbow wrist');
export const legsOut = profile => hasLimit(profile, w('hip thigh knee ankle_foot'), 'full');
export const armsOut = profile => hasLimit(profile, ARM_PARTS, 'full');
export { LEG_PARTS };

// Exercise library. Pure data, no DOM.
// Line format (pipe-separated):
// id | name | primary muscles | secondary muscles | equipment | pattern | mech (c=compound, i=isolation) |
// difficulty (1-3) | load type | unilateral (0/1) | specific cues (; separated) | start ratio (x bodyweight, optional)
// Equipment: groups joined by "+" are all required; options inside a group are split by "/".
// Load types: bb barbell total incl. bar, db dumbbell per hand, db1 single dumbbell/kettlebell total,
// machine, cable, bw bodyweight, wbw weighted bodyweight, abw assisted bodyweight, band, cardio, time (hold).

const RAW = `
bb_bench|Barbell Bench Press|chest|front_delts,triceps|barbell+flat_bench|h_push|c|2|bb|0|Lie with eyes under the bar, feet flat;Grip slightly wider than shoulders, squeeze shoulder blades together;Lower the bar to mid-chest with elbows about 45-70° from the torso;Press up and slightly back to lockout over the shoulders|0.75
db_bench|Dumbbell Bench Press|chest|front_delts,triceps|dumbbells+flat_bench/adj_bench|h_push|c|1|db|0|Kick the dumbbells up from the thighs as you lie back;Start with dumbbells over the chest, palms forward or slightly angled;Lower until the dumbbells are beside the chest with a comfortable stretch;Press up, bringing the dumbbells slightly together|0.28
smith_bench|Smith Machine Bench Press|chest|front_delts,triceps|smith+flat_bench/adj_bench|h_push|c|1|machine|0|Position the bench so the bar touches your mid-chest;Unrack by rotating the bar hooks;Lower under control to the chest;Press to lockout and re-rack by rotating the hooks|0.6
machine_chest_press|Machine Chest Press|chest|front_delts,triceps|chest_press|h_push|c|1|machine|0|Set the seat so the handles line up with mid-chest;Keep shoulder blades back against the pad;Press forward without locking elbows hard;Return slowly until you feel a chest stretch|0.6
pushup|Push-up|chest|front_delts,triceps,core|bodyweight|h_push|c|1|bw|0|Hands slightly wider than shoulders, body in a straight line;Brace your core and glutes;Lower until the chest is just above the floor;Push the floor away to full arm extension|
knee_pushup|Kneeling Push-up|chest|front_delts,triceps|bodyweight|h_push|c|1|bw|0|Kneel with hands slightly wider than shoulders;Keep a straight line from knees to head;Lower the chest toward the floor;Press back up without sagging hips|
deficit_pushup|Deficit Push-up|chest|front_delts,triceps,core|bodyweight|h_push|c|2|bw|0|Place hands on two stable raised surfaces (plates or handles);Lower the chest below hand level for a deeper stretch;Keep elbows about 45° from the torso;Press back up keeping the body rigid|
cable_chest_press|Standing Cable Chest Press|chest|front_delts,triceps,core|cable|h_push|c|1|cable|0|Set both pulleys at chest height and step forward into a staggered stance;Start with hands beside the chest;Press forward and slightly together;Return slowly, keeping the torso still|0.3
band_chest_press|Band Chest Press|chest|front_delts,triceps|bands|h_push|c|1|band|0|Anchor the band behind you at chest height;Hold handles beside the chest in a staggered stance;Press forward to full extension;Control the return against band tension|
close_grip_bench|Close-grip Bench Press|triceps|chest,front_delts|barbell+flat_bench|close_push|c|2|bb|0|Grip the bar about shoulder-width apart;Keep elbows tucked closer to the body;Lower to the lower chest;Press up focusing on triceps lockout|0.6
db_floor_press|Dumbbell Floor Press|chest|triceps,front_delts|dumbbells|h_push|c|1|db|0|Lie on the floor with knees bent, dumbbells over the chest;Lower until upper arms touch the floor lightly;Pause briefly without bouncing;Press back up|0.25
decline_bb_bench|Decline Barbell Bench Press|chest|triceps,front_delts|barbell+adj_bench|h_push|c|2|bb|0|Secure feet under the decline pads;Unrack with straight arms over the shoulders;Lower to the lower chest;Press back to lockout|0.75
decline_db_bench|Decline Dumbbell Press|chest|triceps,front_delts|dumbbells+adj_bench|h_push|c|2|db|0|Set the bench to a slight decline and secure your feet;Start with dumbbells over the lower chest;Lower to the sides of the chest;Press up and slightly together|0.27
neutral_db_press|Neutral-grip Dumbbell Press|chest|triceps,front_delts|dumbbells+flat_bench/adj_bench|h_push|c|1|db|0|Hold dumbbells with palms facing each other;Keep elbows close to the torso;Lower to the sides of the chest;Press up without clanking the dumbbells|0.25
incline_bb_bench|Incline Barbell Bench Press|upper_chest|front_delts,triceps,chest|barbell+adj_bench|incline_push|c|2|bb|0|Set the bench to about 30°;Unrack with arms straight above the shoulders;Lower to the upper chest just below the collarbone;Press up to lockout|0.6
incline_db_bench|Incline Dumbbell Press|upper_chest|front_delts,triceps,chest|dumbbells+adj_bench|incline_push|c|1|db|0|Set the bench to 30-45°;Start with dumbbells over the upper chest;Lower to the sides of the upper chest;Press up and slightly in|0.24
incline_smith|Incline Smith Machine Press|upper_chest|front_delts,triceps,chest|smith+adj_bench|incline_push|c|1|machine|0|Set the bench to about 30° under the bar path;Line the bar up with the upper chest;Lower under control;Press to lockout|0.5
decline_pushup|Decline Push-up|upper_chest|front_delts,triceps,core|bodyweight+flat_bench/adj_bench|incline_push|c|2|bw|0|Place feet on a bench, hands on the floor;Keep the body in a straight line;Lower the head and chest toward the floor;Press back up|
landmine_press|Landmine Press|upper_chest|front_delts,triceps,core|barbell|incline_push|c|2|bb|1|Wedge one end of a barbell in a corner or landmine;Hold the other end at shoulder height in one hand;Press up and forward along the arc;Lower back to the shoulder with control|0.25
low_high_cable_fly|Low-to-high Cable Fly|upper_chest|front_delts|cable|fly|i|1|cable|0|Set pulleys at the lowest position;Step forward with a slight bend in the elbows;Sweep the hands up and together to upper chest height;Return slowly to a stretch|0.08
incline_db_fly|Incline Dumbbell Fly|upper_chest|front_delts|dumbbells+adj_bench|fly|i|2|db|0|Set the bench to about 30°;Hold dumbbells above the chest with a slight elbow bend;Open the arms in a wide arc to a comfortable stretch;Bring the dumbbells back together over the chest|0.1
incline_cable_fly|Incline Bench Cable Fly|upper_chest|front_delts|cable+adj_bench|fly|i|2|cable|0|Place an incline bench between low pulleys;Start with arms open and a soft elbow bend;Bring the handles together over the upper chest;Return slowly to the stretch|0.08
pec_deck|Pec Deck Fly|chest|front_delts|pec_deck|fly|i|1|machine|0|Set the seat so handles are at chest height;Keep a slight bend in the elbows;Bring the handles together in front of the chest;Return slowly until you feel a stretch|0.4
cable_fly|Cable Crossover Fly|chest|front_delts|cable|fly|i|1|cable|0|Set pulleys at shoulder height;Step forward into a staggered stance;Bring the handles together in a hugging arc;Control the return to a stretch|0.1
high_low_cable_fly|High-to-low Cable Fly|chest|front_delts|cable|fly|i|1|cable|0|Set pulleys above head height;Lean slightly forward with a soft elbow bend;Sweep the handles down and together toward the hips;Return slowly up and out|0.1
db_fly|Dumbbell Fly|chest|front_delts|dumbbells+flat_bench/adj_bench|fly|i|2|db|0|Lie on a flat bench with dumbbells over the chest;Keep a slight fixed bend in the elbows;Open the arms to a comfortable stretch;Squeeze the dumbbells back together|0.1
band_fly|Band Chest Fly|chest|front_delts|bands|fly|i|1|band|0|Anchor the band behind you at chest height;Start with arms open and elbows soft;Bring the hands together in front;Control the return|
single_cable_crossover|Single-arm Cable Crossover|chest|front_delts|cable|fly|i|1|cable|1|Stand side-on to a shoulder-height pulley;Sweep the handle across the body to the opposite side;Pause and squeeze the chest;Return slowly to the stretch|0.06
chest_dip|Chest Dip|chest|triceps,front_delts|dip_station|dip|c|2|wbw|0|Grip the bars and lift yourself to straight arms;Lean the torso forward slightly;Lower until shoulders are just below the elbows or a comfortable depth;Press back up|
assisted_dip|Assisted Dip|chest|triceps,front_delts|assisted_pullup|dip|c|1|abw|0|Select an assist weight and kneel or stand on the pad;Grip the dip handles with straight arms;Lower with a slight forward lean;Press back to straight arms|
triceps_dip|Triceps Dip (upright)|triceps|chest,front_delts|dip_station|dip|c|2|wbw|0|Support yourself on the bars with an upright torso;Keep elbows tucked back;Lower to about 90° elbow bend;Press back up to lockout|
bench_dip|Bench Dip|triceps|chest,front_delts|flat_bench/adj_bench|dip|c|1|bw|0|Place hands on the edge of a bench behind you;Keep hips close to the bench;Lower until elbows are bent about 90°;Press back up|
bb_row|Barbell Bent-over Row|back|lats,rear_delts,biceps,traps|barbell|h_pull|c|2|bb|0|Hinge forward with a flat back to about 45°;Grip just outside the knees;Pull the bar to the lower ribs;Lower under control without rounding|0.6
db_bent_row|Dumbbell Bent-over Row|back|lats,rear_delts,biceps|dumbbells|h_pull|c|1|db|0|Hold dumbbells and hinge forward to about 45° with a flat back;Let the arms hang below the shoulders;Row both dumbbells toward the hips;Lower under control without rounding|0.22
pendlay_row|Pendlay Row|back|lats,rear_delts,biceps,traps|barbell|h_pull|c|3|bb|0|Hinge until the torso is near parallel to the floor;Start each rep with the bar on the floor;Pull explosively to the lower chest;Return the bar to the floor each rep|0.55
db_row|One-arm Dumbbell Row|lats|back,rear_delts,biceps|dumbbells+flat_bench/adj_bench|h_pull|c|1|db|1|Support one hand and knee on a bench;Let the dumbbell hang under the shoulder;Pull the dumbbell toward the hip;Lower to a full stretch|0.3
chest_supported_db_row|Chest-supported Dumbbell Row|back|lats,rear_delts,biceps|dumbbells+adj_bench|h_pull|c|1|db|0|Lie face down on a 30-45° incline bench;Let the dumbbells hang straight down;Row the dumbbells up, squeezing the shoulder blades;Lower slowly|0.22
seated_cable_row|Seated Cable Row|back|lats,rear_delts,biceps|cable|h_pull|c|1|cable|0|Sit with feet on the platform and knees slightly bent;Grip the handle with a tall chest;Pull to the stomach, squeezing shoulder blades;Return until arms are straight without rounding|0.55
machine_row|Seated Row Machine|back|lats,rear_delts,biceps|seated_row|h_pull|c|1|machine|0|Set the chest pad so you can just reach the handles;Pull the handles toward your torso;Squeeze the shoulder blades together;Return slowly to a full stretch|0.55
tbar_row|T-bar Row|back|lats,rear_delts,biceps,traps|barbell|h_pull|c|2|bb|0|Straddle a landmine barbell with a close-grip handle;Hinge with a flat back;Pull the handle to the chest;Lower with control|0.5
inverted_row|Inverted Row|back|lats,rear_delts,biceps,core|smith/squat_rack|h_pull|c|1|bw|0|Set a bar at waist height and hang underneath it;Keep the body straight from heels to head;Pull the chest to the bar;Lower to straight arms|
band_row|Band Row|back|lats,rear_delts,biceps|bands|h_pull|c|1|band|0|Anchor the band at chest height;Step back until the band is taut;Row the handles to your sides;Return slowly|
single_cable_row|Single-arm Cable Row|lats|back,rear_delts,biceps|cable|h_pull|c|1|cable|1|Set a pulley at mid height;Stand or kneel facing it, holding one handle;Pull the elbow back toward the hip;Let the shoulder reach forward on the return|0.25
meadows_row|Meadows Row|lats|back,rear_delts,biceps,forearms|barbell|h_pull|c|3|bb|1|Stand side-on to a landmine barbell in a staggered stance;Grip the sleeve end with an overhand grip;Row the elbow up and back;Lower to a full stretch|0.3
smith_row|Smith Machine Row|back|lats,rear_delts,biceps|smith|h_pull|c|1|machine|0|Set the bar around knee height;Hinge forward with a flat back;Row the bar to the lower ribs;Lower with control|0.5
wide_cable_row|Wide-grip Cable Row|back|rear_delts,traps,biceps|cable|h_pull|c|1|cable|0|Use a wide bar on a seated row;Pull the bar toward the lower chest with elbows flared;Squeeze the upper back;Return slowly|0.45
renegade_row|Renegade Row|back|lats,core,biceps|dumbbells|h_pull|c|3|db|1|Hold a push-up position on two dumbbells;Brace and row one dumbbell to the hip;Avoid rotating the hips;Alternate sides|0.15
seal_row|Seal Row|back|lats,rear_delts,biceps|barbell/dumbbells+flat_bench|h_pull|c|2|bb|0|Lie face down on a raised flat bench;Hang the barbell or dumbbells below;Row up until the weight touches the bench;Lower to a full stretch|0.45
lat_pulldown|Lat Pulldown|lats|back,biceps,rear_delts|lat_pulldown|v_pull|c|1|machine|0|Secure thighs under the pads;Grip slightly wider than shoulders;Pull the bar to the upper chest while driving elbows down;Return slowly to full arm extension|0.6
close_pulldown|Close-grip Lat Pulldown|lats|back,biceps|lat_pulldown|v_pull|c|1|machine|0|Use a V-handle or close grip;Lean back slightly with a tall chest;Pull the handle to the upper chest;Return to a full stretch|0.6
reverse_pulldown|Reverse-grip Lat Pulldown|lats|biceps,back|lat_pulldown|v_pull|c|1|machine|0|Grip the bar shoulder-width with palms facing you;Pull toward the upper chest;Keep elbows close to the sides;Control the way up|0.55
pullup|Pull-up|lats|back,biceps,rear_delts,core|pullup_bar|v_pull|c|2|wbw|0|Hang with an overhand grip slightly wider than shoulders;Pull the chest toward the bar;Get the chin over the bar;Lower to a full hang under control|
chinup|Chin-up|lats|biceps,back|pullup_bar|v_pull|c|2|wbw|0|Hang with palms facing you, shoulder-width;Pull until the chin clears the bar;Keep the body still;Lower to a full hang|
neutral_pullup|Neutral-grip Pull-up|lats|biceps,back|pullup_bar|v_pull|c|2|wbw|0|Use parallel handles with palms facing each other;Pull the chest toward the handles;Clear the chin over the handles;Lower fully|
assisted_pullup|Assisted Pull-up|lats|back,biceps|assisted_pullup|v_pull|c|1|abw|0|Select an assist weight and kneel on the pad;Grip the handles overhead;Pull until the chin is over the handles;Lower slowly|
band_pullup|Band-assisted Pull-up|lats|back,biceps|pullup_bar+bands|v_pull|c|1|bw|0|Loop a band over the bar and place a knee or foot in it;Grip slightly wider than shoulders;Pull the chin over the bar;Lower with control|
negative_pullup|Negative Pull-up|lats|back,biceps|pullup_bar|v_pull|c|1|bw|0|Jump or step up to the top position;Hold the chin over the bar briefly;Lower yourself over 3-5 seconds;Reset and repeat|
single_cable_pulldown|Single-arm Cable Pulldown|lats|back,biceps|cable|v_pull|c|1|cable|1|Set a pulley high and kneel or sit beneath it;Pull the handle down toward the side of the chest;Drive the elbow toward the hip;Return to a full stretch|0.2
band_pulldown|Band Lat Pulldown|lats|back,biceps|bands|v_pull|c|1|band|0|Anchor the band high;Kneel and hold the band overhead;Pull the hands down toward the shoulders;Return slowly|
straight_arm_pulldown|Straight-arm Cable Pulldown|lats|core|cable|pullover|i|1|cable|0|Set a bar or rope at the top of a pulley;Hinge slightly with arms nearly straight;Sweep the bar down to the thighs;Return slowly overhead|0.25
db_pullover|Dumbbell Pullover|lats|chest,triceps|dumbbells+flat_bench/adj_bench|pullover|i|2|db1|0|Lie across or along a bench holding one dumbbell over the chest;Lower it behind the head with slightly bent elbows;Stop at a comfortable stretch;Pull back over the chest|0.25
bb_shrug|Barbell Shrug|traps|forearms|barbell|shrug|i|1|bb|0|Hold the bar at arm's length in front of the thighs;Shrug the shoulders straight up toward the ears;Pause briefly at the top;Lower slowly|1.0
db_shrug|Dumbbell Shrug|traps|forearms|dumbbells|shrug|i|1|db|0|Hold dumbbells at your sides;Shrug straight up;Pause at the top;Lower to a full stretch|0.35
smith_shrug|Smith Machine Shrug|traps|forearms|smith|shrug|i|1|machine|0|Set the bar at mid-thigh height;Unrack and stand tall;Shrug straight up;Lower with control|0.9
cable_shrug|Cable Shrug|traps|forearms|cable|shrug|i|1|cable|0|Attach a bar to a low pulley;Stand close and hold it at arm's length;Shrug up toward the ears;Lower slowly|0.6
face_pull|Cable Face Pull|rear_delts|traps,back|cable|rear_delt|i|1|cable|0|Set a rope at upper-chest to face height;Pull the rope toward the face, separating the hands;Finish with elbows high and hands beside the ears;Return slowly|0.2
band_face_pull|Band Face Pull|rear_delts|traps,back|bands|rear_delt|i|1|band|0|Anchor a band at face height;Pull toward the face, spreading the hands;Squeeze the rear shoulders;Return slowly|
farmer_carry|Farmer's Carry|traps|forearms,core,glutes|dumbbells|carry|c|1|db|0|Pick up heavy dumbbells with a neutral spine;Stand tall with shoulders back;Walk with short, controlled steps;Set the weights down by hinging, not rounding|0.4
suitcase_carry|Suitcase Carry|core|forearms,traps|dumbbells|carry|c|1|db1|1|Hold one heavy dumbbell at your side;Stand tall without leaning toward the weight;Walk with controlled steps;Switch hands each set|0.3
rack_pull|Rack Pull|back|traps,glutes,hamstrings,forearms|barbell+squat_rack|hinge|c|2|bb|0|Set the bar on safeties just below the knees;Grip just outside the legs and brace;Drive the hips forward to stand tall;Lower under control to the pins|1.2
deadlift|Conventional Deadlift|glutes|hamstrings,back,traps,forearms,core|barbell|hinge|c|3|bb|0|Stand with mid-foot under the bar;Hinge and grip just outside the legs;Brace, keep the bar close and push the floor away;Stand tall, then lower by pushing the hips back|1.2
sumo_deadlift|Sumo Deadlift|glutes|quads,hamstrings,adductors,back|barbell|hinge|c|3|bb|0|Take a wide stance with toes turned out;Grip inside the knees;Push the knees out and drive through the floor;Lock out the hips and lower with control|1.2
rdl|Romanian Deadlift|hamstrings|glutes,back,forearms|barbell|hinge|c|2|bb|0|Hold the bar at hip height with soft knees;Push the hips back keeping the bar close;Lower until you feel a strong hamstring stretch;Drive the hips forward to stand|0.8
db_rdl|Dumbbell Romanian Deadlift|hamstrings|glutes,back,forearms|dumbbells|hinge|c|1|db|0|Hold dumbbells in front of the thighs;Push the hips back with a flat back;Lower along the legs to mid-shin or a good stretch;Stand by squeezing the glutes|0.3
single_leg_rdl|Single-leg Romanian Deadlift|hamstrings|glutes,core|dumbbells|hinge|c|2|db1|1|Hold a dumbbell and stand on one leg;Hinge forward as the free leg extends behind;Keep the hips level;Return to standing|0.2
smith_rdl|Smith Machine Romanian Deadlift|hamstrings|glutes,back|smith|hinge|c|1|machine|0|Unrack the bar at hip height;Hinge back keeping the bar close to the legs;Stop at a strong hamstring stretch;Stand tall|0.7
good_morning|Good Morning|hamstrings|glutes,back|barbell+squat_rack|hinge|c|3|bb|0|Place the bar on the upper back;Soften the knees and push the hips back;Lower the torso until near parallel or a comfortable stretch;Return to standing|0.4
back_extension|Back Extension (45°)|core|back,glutes,hamstrings|hyper_bench|hinge|i|1|wbw|0|Set the pad just below the hips;Cross arms or hold a plate at the chest;Lower the torso with a neutral spine;Raise until the body is in line|
cable_pull_through|Cable Pull-through|glutes|hamstrings|cable|hinge|c|1|cable|0|Face away from a low pulley holding a rope between the legs;Hinge back letting the rope pass through;Drive the hips forward to stand tall;Squeeze the glutes at the top|0.4
kb_swing|Kettlebell Swing|glutes|hamstrings,core,back|kettlebell|hinge|c|2|db1|0|Hike the kettlebell back between the legs;Snap the hips forward to float it to chest height;Let it fall back into the next hinge;Keep the back flat and arms relaxed|0.25
band_good_morning|Band Good Morning|hamstrings|glutes,back|bands|hinge|c|1|band|0|Stand on the band and loop it behind the neck or shoulders;Hinge forward with soft knees;Return to standing by driving hips forward;Keep the spine neutral|
superman|Superman Hold|core|back,glutes|bodyweight|core_ext|i|1|time|0|Lie face down with arms overhead;Lift arms, chest and legs slightly off the floor;Hold while breathing steadily;Lower and repeat|
ohp|Barbell Overhead Press|front_delts|side_delts,triceps,core|barbell+squat_rack|v_push|c|2|bb|0|Unrack the bar at collarbone height, grip just outside shoulders;Brace the core and squeeze the glutes;Press the bar up, moving the head back slightly;Finish with the bar over the mid-foot|0.45
seated_db_press|Seated Dumbbell Shoulder Press|front_delts|side_delts,triceps|dumbbells+adj_bench|v_push|c|1|db|0|Set the bench upright;Start with dumbbells at shoulder height;Press overhead without clanking;Lower to ear height|0.18
standing_db_press|Standing Dumbbell Shoulder Press|front_delts|side_delts,triceps,core|dumbbells|v_push|c|2|db|0|Stand tall with dumbbells at shoulder height;Brace the core;Press overhead;Lower with control|0.16
machine_shoulder_press|Machine Shoulder Press|front_delts|side_delts,triceps|shoulder_press|v_push|c|1|machine|0|Set the seat so handles are at shoulder height;Press up without locking hard;Keep the back against the pad;Lower slowly|0.4
smith_ohp|Smith Machine Shoulder Press|front_delts|side_delts,triceps|smith+adj_bench|v_push|c|1|machine|0|Place an upright bench under the bar;Unrack at chin height;Press to lockout;Lower to chin level|0.4
arnold_press|Arnold Press|front_delts|side_delts,triceps|dumbbells+adj_bench|v_push|c|2|db|0|Start with dumbbells in front of the shoulders, palms facing you;Rotate the palms outward as you press up;Finish palms forward overhead;Reverse the motion on the way down|0.15
pike_pushup|Pike Push-up|front_delts|triceps,upper_chest|bodyweight|v_push|c|2|bw|0|Start in a downward-dog position with hips high;Bend the elbows to lower the head toward the floor;Keep the hips high;Press back up|
band_ohp|Band Overhead Press|front_delts|side_delts,triceps|bands|v_push|c|1|band|0|Stand on the band holding handles at shoulder height;Press overhead;Keep ribs down;Lower slowly|
single_db_press|Single-arm Dumbbell Press|front_delts|side_delts,triceps,core|dumbbells|v_push|c|1|db|1|Hold one dumbbell at shoulder height;Brace without leaning;Press overhead;Lower with control|0.17
hspu|Handstand Push-up (wall)|front_delts|triceps,side_delts,core|bodyweight|v_push|c|3|bw|0|Kick up into a handstand facing a wall;Lower the head toward the floor under control;Keep the core tight;Press back to straight arms|
db_lateral|Dumbbell Lateral Raise|side_delts|traps|dumbbells|lateral|i|1|db|0|Stand with dumbbells at your sides;Raise the arms out to the sides with a slight elbow bend;Stop around shoulder height;Lower slowly|0.08
seated_lateral|Seated Lateral Raise|side_delts|traps|dumbbells+flat_bench/adj_bench|lateral|i|1|db|0|Sit at the end of a bench;Raise the dumbbells out to the sides;Lead with the elbows to shoulder height;Lower under control|0.07
cable_lateral|Cable Lateral Raise|side_delts|traps|cable|lateral|i|1|cable|1|Stand side-on to a low pulley;Raise the handle out to the side to shoulder height;Keep the torso still;Lower slowly|0.05
leaning_lateral|Leaning Dumbbell Lateral Raise|side_delts|traps|dumbbells|lateral|i|2|db|1|Hold a post and lean away;Raise the dumbbell out to the side;Stop around shoulder height;Lower slowly|0.07
band_lateral|Band Lateral Raise|side_delts|traps|bands|lateral|i|1|band|0|Stand on the band holding the ends;Raise the arms out to the sides;Stop at shoulder height;Lower slowly|
cable_upright_row|Cable Upright Row|side_delts|traps,biceps|cable|upright|c|2|cable|0|Hold a bar on a low pulley with a shoulder-width grip;Pull up along the body leading with the elbows;Stop at lower-chest height;Lower slowly|0.3
db_upright_row|Dumbbell Upright Row|side_delts|traps,biceps|dumbbells|upright|c|2|db|0|Hold dumbbells in front of the thighs;Pull up leading with the elbows;Stop at lower-chest height;Lower slowly|0.12
db_front_raise|Dumbbell Front Raise|front_delts|upper_chest|dumbbells|front_raise|i|1|db|0|Hold dumbbells in front of the thighs;Raise one or both arms forward to shoulder height;Keep a slight elbow bend;Lower slowly|0.08
cable_front_raise|Cable Front Raise|front_delts|upper_chest|cable|front_raise|i|1|cable|0|Face away from a low pulley holding the handle between the legs;Raise forward to shoulder height;Avoid swinging;Lower slowly|0.08
plate_front_raise|Plate Front Raise|front_delts|upper_chest,core|barbell|front_raise|i|1|db1|0|Hold a weight plate at the edges;Raise it forward to eye level;Keep the core braced;Lower slowly|0.12
band_front_raise|Band Front Raise|front_delts|upper_chest|bands|front_raise|i|1|band|0|Stand on the band;Raise the handles forward to shoulder height;Keep the torso still;Lower slowly|
reverse_pec_deck|Reverse Pec Deck|rear_delts|traps,back|pec_deck|rear_delt|i|1|machine|0|Face the pad with handles at shoulder height;Sweep the arms back in a wide arc;Squeeze the rear shoulders;Return slowly|0.3
db_rear_fly|Bent-over Dumbbell Rear Fly|rear_delts|traps,back|dumbbells|rear_delt|i|1|db|0|Hinge forward with a flat back;Raise the dumbbells out to the sides;Lead with the elbows, slight bend;Lower slowly|0.06
cable_rear_fly|Cable Rear Delt Fly|rear_delts|traps,back|cable|rear_delt|i|1|cable|0|Set pulleys at shoulder height and cross the cables;Pull the handles out and back;Keep arms nearly straight;Return slowly|0.05
band_pull_apart|Band Pull-apart|rear_delts|traps,back|bands|rear_delt|i|1|band|0|Hold a band in front at shoulder height;Pull the hands apart until the band touches the chest;Squeeze the shoulder blades;Return slowly|
incline_rear_fly|Chest-supported Rear Delt Fly|rear_delts|traps|dumbbells+adj_bench|rear_delt|i|1|db|0|Lie face down on an incline bench;Let the dumbbells hang;Raise them out to the sides;Lower slowly|0.06
bb_curl|Barbell Curl|biceps|forearms|barbell|curl|i|1|bb|0|Stand with a shoulder-width underhand grip;Keep elbows at your sides;Curl the bar toward the shoulders;Lower fully under control|0.3
ez_curl|EZ-bar Curl|biceps|forearms|ez_bar|curl|i|1|bb|0|Grip the angled part of the EZ bar;Keep elbows pinned;Curl up without swinging;Lower to full extension|0.28
db_curl|Dumbbell Curl|biceps|forearms|dumbbells|curl|i|1|db|0|Hold dumbbells at your sides, palms forward;Curl up keeping the elbows still;Squeeze at the top;Lower slowly|0.12
hammer_curl|Hammer Curl|biceps|forearms|dumbbells|curl|i|1|db|0|Hold dumbbells with palms facing each other;Curl up keeping the neutral grip;Avoid swinging;Lower slowly|0.13
incline_db_curl|Incline Dumbbell Curl|biceps|forearms|dumbbells+adj_bench|curl|i|2|db|0|Sit back on a 45-60° incline;Let the arms hang behind the torso;Curl up without moving the elbows forward;Lower to a full stretch|0.1
preacher_curl|Preacher Curl|biceps|forearms|preacher_bench+ez_bar/dumbbells/barbell|curl|i|1|bb|0|Sit at the preacher bench with armpits against the pad;Curl the weight up;Stop before the forearms are vertical;Lower to nearly straight arms|0.25
cable_curl|Cable Curl|biceps|forearms|cable|curl|i|1|cable|0|Attach a bar to a low pulley;Curl the bar up with elbows fixed;Squeeze at the top;Lower slowly|0.25
concentration_curl|Concentration Curl|biceps||dumbbells+flat_bench/adj_bench|curl|i|1|db|1|Sit and brace the elbow against the inner thigh;Curl the dumbbell up;Squeeze at the top;Lower fully|0.1
spider_curl|Spider Curl|biceps||dumbbells+adj_bench|curl|i|2|db|0|Lie chest-down on an incline bench;Let the arms hang straight down;Curl up keeping upper arms vertical;Lower slowly|0.09
band_curl|Band Curl|biceps|forearms|bands|curl|i|1|band|0|Stand on the band holding the handles;Curl up with elbows at your sides;Squeeze at the top;Lower slowly|
rope_hammer_curl|Cable Rope Hammer Curl|biceps|forearms|cable|curl|i|1|cable|0|Attach a rope to a low pulley;Curl with palms facing each other;Keep the elbows still;Lower slowly|0.25
bayesian_curl|Bayesian Cable Curl|biceps||cable|curl|i|2|cable|1|Face away from a low pulley holding the handle behind you;Step forward so the arm is stretched behind the body;Curl forward and up;Return to the stretch slowly|0.1
reverse_curl|Reverse Curl|forearms|biceps|barbell/ez_bar|curl|i|1|bb|0|Grip the bar with palms facing down;Curl up keeping wrists straight;Keep elbows at your sides;Lower slowly|0.2
zottman_curl|Zottman Curl|biceps|forearms|dumbbells|curl|i|2|db|0|Curl the dumbbells up with palms facing up;Rotate palms down at the top;Lower slowly with palms down;Rotate back at the bottom|0.09
cable_pushdown|Cable Triceps Pushdown|triceps||cable|tri_ext|i|1|cable|0|Attach a straight or angled bar to a high pulley;Keep elbows tucked at the sides;Push down to full extension;Return until forearms are just above parallel|0.3
rope_pushdown|Rope Triceps Pushdown|triceps||cable|tri_ext|i|1|cable|0|Attach a rope to a high pulley;Push down and spread the rope ends at the bottom;Keep elbows still;Return slowly|0.25
overhead_cable_ext|Overhead Cable Triceps Extension|triceps||cable|tri_ext|i|1|cable|0|Face away from a pulley with a rope overhead;Keep elbows pointing forward;Extend the arms overhead;Return to a deep stretch slowly|0.25
skullcrusher|EZ-bar Skull Crusher|triceps||ez_bar/barbell+flat_bench/adj_bench|tri_ext|i|2|bb|0|Lie on a bench holding the bar over the chest;Bend the elbows to lower the bar toward the forehead or behind the head;Keep the upper arms still;Extend back up|0.25
db_skullcrusher|Dumbbell Skull Crusher|triceps||dumbbells+flat_bench/adj_bench|tri_ext|i|1|db|0|Lie on a bench with dumbbells over the chest, palms facing in;Bend the elbows to lower beside the head;Keep the upper arms still;Extend back up|0.08
overhead_db_ext|Overhead Dumbbell Triceps Extension|triceps||dumbbells|tri_ext|i|1|db1|0|Hold one dumbbell overhead with both hands;Lower it behind the head by bending the elbows;Keep the elbows pointing up;Extend back to the top|0.2
db_kickback|Dumbbell Kickback|triceps||dumbbells+flat_bench/adj_bench|tri_ext|i|1|db|1|Support yourself on a bench with a flat back;Hold the upper arm along the torso;Extend the elbow until the arm is straight;Lower slowly|0.06
diamond_pushup|Diamond Push-up|triceps|chest,front_delts|bodyweight|close_push|c|2|bw|0|Place hands close together under the chest;Keep the body straight;Lower the chest to the hands;Press back up|
band_pushdown|Band Triceps Pushdown|triceps||bands|tri_ext|i|1|band|0|Anchor a band high;Keep the elbows at your sides;Push down to full extension;Return slowly|
jm_press|JM Press|triceps|chest|barbell+flat_bench|close_push|c|3|bb|0|Lie on a bench with a close grip;Lower the bar toward the chin by bending the elbows forward;Stop above the upper chest;Press back up|0.45
single_pushdown|Single-arm Cable Pushdown|triceps||cable|tri_ext|i|1|cable|1|Use a single handle on a high pulley;Keep the elbow pinned to your side;Extend fully;Return slowly|0.12
band_overhead_ext|Band Overhead Triceps Extension|triceps||bands|tri_ext|i|1|band|0|Anchor the band low behind you;Hold it overhead with elbows bent;Extend the arms overhead;Return slowly|
wrist_curl|Wrist Curl|forearms||dumbbells/barbell+flat_bench/adj_bench|forearm|i|1|db|0|Rest forearms on a bench or your thighs, palms up;Let the weight roll down to the fingers;Curl the wrists up;Lower slowly|0.08
reverse_wrist_curl|Reverse Wrist Curl|forearms||dumbbells/barbell+flat_bench/adj_bench|forearm|i|1|db|0|Rest forearms on a bench, palms down;Lower the hands below the bench;Raise the backs of the hands up;Lower slowly|0.05
dead_hang|Dead Hang|forearms|lats|pullup_bar|forearm|i|1|time|0|Grip the bar shoulder-width;Hang with arms straight and shoulders gently engaged;Breathe steadily;Hold for the target time|
back_squat|Barbell Back Squat|quads|glutes,hamstrings,core,adductors|barbell+squat_rack|squat|c|2|bb|0|Place the bar on the upper back and unrack;Stand shoulder-width with toes slightly out;Sit down and back keeping the chest up;Drive up through the mid-foot|1.0
front_squat|Barbell Front Squat|quads|glutes,core,adductors|barbell+squat_rack|squat|c|3|bb|0|Rest the bar on the front of the shoulders, elbows high;Brace and squat straight down;Keep the torso upright;Drive up keeping elbows high|0.8
goblet_squat|Goblet Squat|quads|glutes,core,adductors|dumbbells/kettlebell|squat|c|1|db1|0|Hold one dumbbell vertically at the chest;Squat down between the knees;Keep the chest tall;Stand by pushing through the whole foot|0.3
heel_goblet_squat|Heels-elevated Goblet Squat|quads|glutes,core|dumbbells|squat|c|1|db1|0|Place heels on a small plate or wedge;Hold a dumbbell at the chest;Squat deep with knees travelling forward;Stand up under control|0.28
smith_squat|Smith Machine Squat|quads|glutes,hamstrings|smith|squat|c|1|machine|0|Set the bar at shoulder height and step under it;Place feet slightly in front of the bar;Squat down under control;Drive back up|0.8
hack_squat|Hack Squat|quads|glutes|hack_squat|squat|c|1|machine|0|Place shoulders under the pads and feet mid-platform;Release the safeties;Lower until thighs are about parallel or deeper;Press back up without locking hard|0.9
leg_press|Leg Press|quads|glutes,hamstrings,adductors|leg_press|squat|c|1|machine|0|Sit with feet shoulder-width on the platform;Release the safeties;Lower until knees are about 90° without the lower back lifting;Press back up without locking the knees|1.8
single_leg_press|Single-leg Leg Press|quads|glutes|leg_press|squat|c|2|machine|1|Place one foot in the middle of the platform;Lower under control;Keep the hips flat on the seat;Press back up|0.8
bw_squat|Bodyweight Squat|quads|glutes,hamstrings|bodyweight|squat|c|1|bw|0|Stand shoulder-width with arms forward;Sit down and back;Go as deep as comfortable with a flat back;Stand back up|
band_squat|Band Squat|quads|glutes|bands|squat|c|1|band|0|Stand on the band with handles at the shoulders;Squat down keeping the chest up;Drive up against the band;Control the descent|
box_squat|Box Squat|quads|glutes,hamstrings|barbell+squat_rack+flat_bench/adj_bench|squat|c|2|bb|0|Set a box or bench behind you at about knee height;Squat back until you lightly touch the box;Pause without relaxing;Drive up|0.85
jump_squat|Jump Squat|quads|glutes,calves|bodyweight|squat|c|2|bw|0|Stand shoulder-width;Dip into a quarter to half squat;Jump explosively;Land softly and go into the next rep|
wall_sit|Wall Sit|quads|glutes|bodyweight|squat|i|1|time|0|Lean your back against a wall;Slide down until knees are about 90°;Hold the position;Breathe steadily|
sissy_squat|Sissy Squat|quads||bodyweight|squat|i|3|bw|0|Hold a support for balance;Rise onto the toes and lean back;Bend the knees forward as you lower;Return by straightening the knees|
bulgarian_split_squat|Bulgarian Split Squat|quads|glutes,adductors|dumbbells+flat_bench/adj_bench|lunge|c|2|db|1|Place the rear foot on a bench behind you;Hold dumbbells at your sides;Lower until the front thigh is about parallel;Drive through the front foot|0.15
walking_lunge|Dumbbell Walking Lunge|quads|glutes,hamstrings,adductors|dumbbells|lunge|c|2|db|1|Hold dumbbells at your sides;Step forward and lower the back knee toward the floor;Drive through the front foot into the next step;Keep the torso upright|0.15
bw_reverse_lunge|Bodyweight Reverse Lunge|quads|glutes|bodyweight|lunge|c|1|bw|1|Stand tall;Step back and lower the back knee;Keep the front knee over the foot;Push back to standing|
db_reverse_lunge|Dumbbell Reverse Lunge|quads|glutes,hamstrings|dumbbells|lunge|c|1|db|1|Hold dumbbells at your sides;Step back into a lunge;Lower until both knees are about 90°;Return to standing|0.15
step_up|Dumbbell Step-up|quads|glutes|dumbbells+flat_bench/adj_bench|lunge|c|1|db|1|Stand facing a sturdy bench holding dumbbells;Place one foot fully on the bench;Drive up to stand on the bench;Step down slowly|0.12
smith_split_squat|Smith Machine Split Squat|quads|glutes|smith|lunge|c|1|machine|1|Set the bar on your upper back in a split stance;Lower the back knee toward the floor;Keep the torso upright;Drive back up|0.4
leg_ext|Leg Extension|quads||leg_ext|leg_ext|i|1|machine|0|Line the knee joint up with the machine pivot;Place the pad above the ankles;Extend the legs fully;Lower slowly|0.45
single_leg_ext|Single-leg Leg Extension|quads||leg_ext|leg_ext|i|1|machine|1|Set up as for leg extension;Extend one leg at a time;Pause at the top;Lower slowly|0.2
lying_leg_curl|Lying Leg Curl|hamstrings|calves|leg_curl|leg_curl|i|1|machine|0|Lie face down with knees just off the pad;Place the pad above the heels;Curl the heels toward the glutes;Lower slowly|0.4
seated_leg_curl|Seated Leg Curl|hamstrings|calves|leg_curl|leg_curl|i|1|machine|0|Sit with knees aligned with the pivot;Lock the thigh pad down;Curl the legs down and back;Return slowly|0.45
nordic_curl|Nordic Hamstring Curl|hamstrings|glutes|bodyweight|leg_curl|i|3|bw|0|Kneel with ankles anchored securely;Keep hips straight;Lower the torso forward as slowly as possible;Catch yourself with your hands and push back|
band_leg_curl|Band Leg Curl|hamstrings||bands|leg_curl|i|1|band|0|Anchor a band low and loop it around the ankle;Lie face down;Curl the heel toward the glutes;Return slowly|
db_leg_curl|Dumbbell Leg Curl|hamstrings||dumbbells+flat_bench/adj_bench|leg_curl|i|2|db1|0|Lie face down on a bench holding a dumbbell between the feet;Curl the heels toward the glutes;Keep the hips down;Lower slowly|0.12
hip_thrust|Barbell Hip Thrust|glutes|hamstrings,quads|barbell+flat_bench/adj_bench|hip_thrust|c|2|bb|0|Sit with upper back against a bench and the bar over the hips;Plant feet so shins are vertical at the top;Drive the hips up until the body is in line;Lower with control|1.0
db_hip_thrust|Dumbbell Hip Thrust|glutes|hamstrings|dumbbells+flat_bench/adj_bench|hip_thrust|c|1|db1|0|Rest the upper back on a bench with a dumbbell on the hips;Drive through the heels;Squeeze the glutes at the top;Lower slowly|0.35
smith_hip_thrust|Smith Machine Hip Thrust|glutes|hamstrings|smith+flat_bench/adj_bench|hip_thrust|c|1|machine|0|Set the bench under the smith bar;Position the bar over the hips with a pad;Drive the hips up;Lower with control|0.9
glute_bridge|Glute Bridge|glutes|hamstrings|bodyweight|hip_thrust|c|1|bw|0|Lie on your back with knees bent;Drive through the heels to lift the hips;Squeeze the glutes at the top;Lower slowly|
single_glute_bridge|Single-leg Glute Bridge|glutes|hamstrings|bodyweight|hip_thrust|c|1|bw|1|Lie on your back with one foot planted;Lift the other leg;Drive the hips up through the planted heel;Lower slowly|
frog_pump|Frog Pump|glutes||bodyweight|hip_thrust|i|1|bw|0|Lie on your back with soles of the feet together;Let the knees fall out;Thrust the hips up;Squeeze and lower|
cable_kickback|Cable Glute Kickback|glutes|hamstrings|cable|kickback|i|1|cable|1|Attach an ankle strap to a low pulley;Hinge slightly holding the frame;Kick the leg back by squeezing the glute;Return slowly|0.1
donkey_kick|Donkey Kick|glutes||bodyweight|kickback|i|1|bw|1|Start on hands and knees;Keep the knee bent and lift the foot toward the ceiling;Squeeze the glute without arching;Lower slowly|
hip_abduction|Hip Abduction Machine|glutes||abductor_machine|abduction|i|1|machine|0|Sit with pads on the outside of the knees;Push the knees apart;Pause at the widest point;Return slowly|0.5
hip_adduction|Hip Adduction Machine|adductors||abductor_machine|adduction|i|1|machine|0|Sit with pads on the inside of the knees;Squeeze the legs together;Pause briefly;Return slowly|0.5
band_walk|Band Lateral Walk|glutes||bands|abduction|i|1|band|0|Place a mini band above the knees or around the ankles;Sit into a half squat;Step sideways keeping tension;Keep toes forward|
sumo_squat|Dumbbell Sumo Squat|glutes|quads,adductors|dumbbells|squat|c|1|db1|0|Take a wide stance with toes turned out;Hold one dumbbell between the legs;Squat down keeping the chest up;Stand by squeezing the glutes|0.3
standing_calf|Standing Calf Raise Machine|calves||calf_machine|calf|i|1|machine|0|Place shoulders under the pads and balls of the feet on the step;Lower the heels for a full stretch;Rise onto the toes as high as possible;Pause and lower slowly|1.0
seated_calf|Seated Calf Raise|calves||calf_machine|calf|i|1|machine|0|Sit with the pad on the lower thighs;Lower the heels to a stretch;Raise up onto the toes;Pause and lower slowly|0.5
smith_calf|Smith Machine Calf Raise|calves||smith|calf|i|1|machine|0|Stand on a plate or step under the smith bar;Lower the heels;Rise onto the toes;Pause at the top|0.8
db_calf|Dumbbell Calf Raise|calves||dumbbells|calf|i|1|db|1|Hold a dumbbell and stand on one foot on a step;Lower the heel;Rise up fully;Pause and repeat|0.25
leg_press_calf|Leg Press Calf Raise|calves||leg_press|calf|i|1|machine|0|Place the balls of the feet on the lower edge of the platform;Keep knees nearly straight;Press with the toes;Lower slowly|1.2
bw_calf|Bodyweight Calf Raise|calves||bodyweight|calf|i|1|bw|0|Stand on the edge of a step;Lower the heels below the step;Rise onto the toes;Pause at the top|
crunch|Crunch|abs||bodyweight|core_flex|i|1|bw|0|Lie on your back with knees bent;Curl the ribcage toward the pelvis;Lift the shoulder blades off the floor;Lower slowly|
cable_crunch|Kneeling Cable Crunch|abs||cable|core_flex|i|1|cable|0|Kneel facing a high pulley holding a rope beside the head;Curl the spine bringing elbows toward the knees;Keep the hips still;Return slowly|0.4
hanging_leg_raise|Hanging Leg Raise|abs|core,forearms|pullup_bar|core_flex|i|3|bw|0|Hang from a bar with straight arms;Raise the legs by curling the pelvis up;Avoid swinging;Lower slowly|
hanging_knee_raise|Hanging Knee Raise|abs|core,forearms|pullup_bar|core_flex|i|2|bw|0|Hang from the bar;Bring the knees toward the chest;Curl the pelvis up at the top;Lower with control|
lying_leg_raise|Lying Leg Raise|abs|core|bodyweight|core_flex|i|1|bw|0|Lie flat with hands under the hips;Raise straight legs to vertical;Keep the lower back pressed down;Lower slowly without touching the floor|
reverse_crunch|Reverse Crunch|abs||bodyweight|core_flex|i|1|bw|0|Lie on your back with knees bent at 90°;Curl the hips off the floor toward the chest;Avoid swinging;Lower slowly|
bicycle_crunch|Bicycle Crunch|abs|core|bodyweight|core_rot|i|1|bw|0|Lie on your back with hands lightly behind the head;Bring one knee in while rotating the opposite shoulder toward it;Alternate sides;Move with control|
decline_situp|Decline Sit-up|abs|core|adj_bench|core_flex|i|2|wbw|0|Secure feet on a decline bench;Curl up until the torso is upright;Lower slowly;Hold a plate for extra load if needed|
v_up|V-up|abs|core|bodyweight|core_flex|i|2|bw|0|Lie flat with arms overhead;Raise legs and torso together to touch the toes;Balance briefly;Lower slowly|
flutter_kick|Flutter Kicks|abs|core|bodyweight|core_flex|i|1|time|0|Lie on your back with legs straight and slightly raised;Kick the legs up and down in small motions;Keep the lower back pressed down;Breathe steadily|
plank|Plank|core|abs,glutes|bodyweight|core_anti|i|1|time|0|Rest on forearms and toes;Keep a straight line from head to heels;Brace the abs and squeeze the glutes;Breathe steadily|
side_plank|Side Plank|core|abs,glutes|bodyweight|core_anti|i|1|time|1|Lie on one side and prop up on the forearm;Lift the hips into a straight line;Hold without sagging;Switch sides|
dead_bug|Dead Bug|core|abs|bodyweight|core_anti|i|1|bw|0|Lie on your back with arms up and knees at 90°;Lower the opposite arm and leg toward the floor;Keep the lower back pressed down;Return and alternate|
bird_dog|Bird Dog|core|glutes,back|bodyweight|core_anti|i|1|bw|0|Start on hands and knees;Extend the opposite arm and leg;Keep the hips level;Return and alternate|
hollow_hold|Hollow Body Hold|abs|core|bodyweight|core_anti|i|2|time|0|Lie on your back and lift shoulders and legs;Press the lower back into the floor;Reach arms past the head;Hold while breathing|
ab_wheel|Ab Wheel Rollout|abs|core,lats|ab_wheel|core_anti|i|3|bw|0|Kneel holding the wheel under the shoulders;Roll forward keeping the core braced;Go only as far as you can without the back arching;Pull back to the start|
cable_pallof|Cable Pallof Press|core|abs|cable|core_rot|i|1|cable|0|Stand side-on to a chest-height pulley;Hold the handle at the chest;Press straight out resisting rotation;Return to the chest|0.15
band_pallof|Band Pallof Press|core|abs|bands|core_rot|i|1|band|0|Anchor a band at chest height and stand side-on;Press the band straight out;Resist rotation;Return slowly|
woodchopper|Cable Woodchopper|core|abs|cable|core_rot|i|1|cable|0|Set a pulley high and stand side-on;Pull the handle diagonally down across the body;Rotate through the hips and torso;Return slowly|0.15
russian_twist|Russian Twist|abs|core|bodyweight/dumbbells|core_rot|i|1|bw|0|Sit leaning back with feet raised or on the floor;Rotate the torso side to side;Touch the hands or a weight beside each hip;Keep the chest tall|
mountain_climber|Mountain Climbers|core|abs,quads|bodyweight|cardio_bw|i|1|time|0|Start in a high plank;Drive one knee toward the chest;Switch legs quickly;Keep the hips low|
treadmill_walk|Incline Treadmill Walk|cardio|calves,glutes|cardio|cardio|c|1|cardio|0|Set an incline you can walk at briskly;Walk without holding the rails;Keep an upright posture;Adjust speed to a conversational effort|
treadmill_run|Treadmill Run|cardio|quads,calves|cardio|cardio|c|2|cardio|0|Warm up with a few minutes of walking;Run at a steady pace;Land softly under the hips;Cool down with walking|
bike|Stationary Bike|cardio|quads|cardio|cardio|c|1|cardio|0|Set the seat so the knee is slightly bent at the bottom;Pedal at a steady cadence;Adjust resistance to target effort;Keep the upper body relaxed|
bike_intervals|Bike Intervals|cardio|quads|cardio|cardio|c|2|cardio|0|Warm up for a few minutes;Sprint hard for 20-30 seconds;Recover easily for 60-90 seconds;Repeat for the set number of rounds|
rower|Rowing Machine|cardio|back,quads|cardio|cardio|c|1|cardio|0|Push with the legs first;Then lean back slightly and pull the handle to the ribs;Return arms, body, then legs;Keep a steady rhythm|
elliptical|Elliptical|cardio|quads,glutes|cardio|cardio|c|1|cardio|0|Step on and hold the handles lightly;Move in a smooth stride;Adjust resistance for effort;Keep posture upright|
stair_climber|Stair Climber|cardio|glutes,quads,calves|cardio|cardio|c|2|cardio|0|Step onto the machine and start slowly;Climb with the whole foot on each step;Avoid leaning heavily on the rails;Keep a steady pace|
assault_bike|Air Bike Sprints|cardio|quads|cardio|cardio|c|2|cardio|0|Push and pull the handles while pedalling;Sprint for the work interval;Recover at an easy pace;Repeat|
jump_rope|Jump Rope|cardio|calves|bodyweight|cardio_bw|c|1|time|0|Hold the handles at hip height;Turn the rope with the wrists;Make small, light jumps;Keep a steady rhythm|
burpee|Burpee|cardio|chest,quads,core|bodyweight|cardio_bw|c|2|time|0|Squat down and place hands on the floor;Jump the feet back to a plank;Jump the feet forward;Stand and jump with arms overhead|
jumping_jack|Jumping Jacks|cardio|calves|bodyweight|cardio_bw|c|1|time|0|Stand with feet together;Jump the feet out while raising arms overhead;Jump back to the start;Keep a steady rhythm|
high_knees|High Knees|cardio|quads,core|bodyweight|cardio_bw|c|1|time|0|Run on the spot;Drive the knees to hip height;Pump the arms;Stay light on the feet|
kb_goblet_squat|Kettlebell Goblet Squat|quads|glutes,core|kettlebell|squat|c|1|db1|0|Hold the kettlebell by the horns at the chest;Squat between the knees;Keep the chest tall;Drive up through the whole foot|0.28
kb_rdl|Kettlebell Romanian Deadlift|hamstrings|glutes,back|kettlebell|hinge|c|1|db1|0|Hold the kettlebell in front of the thighs;Push the hips back keeping it close;Lower to a hamstring stretch;Stand by squeezing the glutes|0.35
kb_press|Kettlebell Overhead Press|front_delts|side_delts,triceps,core|kettlebell|v_push|c|2|db1|1|Clean the kettlebell to the rack position;Brace and press overhead;Finish with the biceps by the ear;Lower back to the rack|0.15
kb_row|Kettlebell Row|lats|back,biceps|kettlebell+flat_bench/adj_bench|h_pull|c|1|db1|1|Support one hand on a bench;Row the kettlebell toward the hip;Squeeze the shoulder blade;Lower to a stretch|0.28
landmine_row|Landmine Single-arm Row|lats|back,biceps|barbell|h_pull|c|2|bb|1|Stand beside a landmine barbell in a staggered stance;Hold the sleeve with one hand;Row the elbow back;Lower slowly|0.3
db_squeeze_press|Dumbbell Squeeze Press|chest|triceps,front_delts|dumbbells+flat_bench/adj_bench|h_push|c|1|db|0|Press the dumbbells together hard over the chest;Lower to the chest while keeping them pressed together;Press back up;Keep squeezing throughout|0.16
svend_press|Plate Svend Press|chest|front_delts|barbell|fly|i|1|db1|0|Squeeze one or two plates between the palms at the chest;Press straight forward;Keep squeezing the plates;Return to the chest|0.1
cable_y_raise|Cable Y-raise|side_delts|traps,rear_delts|cable|lateral|i|2|cable|0|Cross the cables from two low pulleys;Raise the hands up and out in a Y shape;Stop just above shoulder height;Lower slowly|0.04
db_y_raise|Incline Dumbbell Y-raise|side_delts|traps,rear_delts|dumbbells+adj_bench|lateral|i|1|db|0|Lie chest-down on an incline bench;Raise light dumbbells up and out in a Y shape;Pause with thumbs up;Lower slowly|0.04
rear_delt_row|Dumbbell Rear Delt Row|rear_delts|back,biceps|dumbbells+flat_bench/adj_bench|rear_delt|c|1|db|1|Support yourself on a bench;Row the dumbbell with the elbow flared wide;Pull toward the upper chest;Lower slowly|0.12
cable_lateral_y|Cable Rear Delt Row (rope)|rear_delts|traps,back|cable|rear_delt|c|1|cable|0|Set a rope at chest height;Row toward the face with elbows wide;Squeeze the rear shoulders;Return slowly|0.25
pullup_wide|Wide-grip Pull-up|lats|back,rear_delts|pullup_bar|v_pull|c|3|wbw|0|Grip wider than shoulders;Pull the chest toward the bar;Keep the body still;Lower to a full hang|
machine_pullover|Kneeling Cable Pullover|lats|core|cable|pullover|i|1|cable|0|Kneel facing a high pulley holding a rope;Sweep the arms down to the thighs keeping them almost straight;Squeeze the lats;Return slowly|0.2
smith_close_bench|Smith Close-grip Bench Press|triceps|chest,front_delts|smith+flat_bench/adj_bench|close_push|c|1|machine|0|Grip the smith bar shoulder-width;Lower to the lower chest with elbows tucked;Press up to lockout;Re-rack by rotating the bar|0.5
db_close_press|Dumbbell Close-grip Press|triceps|chest|dumbbells+flat_bench/adj_bench|close_push|c|1|db|0|Hold dumbbells together with palms facing in;Lower to the chest with elbows tucked;Press back up;Keep the dumbbells touching|0.16
cable_hip_abduction|Cable Hip Abduction|glutes||cable|abduction|i|1|cable|1|Attach an ankle strap to a low pulley on the outside leg;Stand tall holding the frame;Raise the leg out to the side;Return slowly|0.06
kb_swing_one|Single-arm Kettlebell Swing|glutes|hamstrings,core,forearms|kettlebell|hinge|c|2|db1|1|Hike the kettlebell back with one hand;Snap the hips forward;Let it float to chest height;Keep the shoulder packed|0.18
walking_lunge_bw|Bodyweight Walking Lunge|quads|glutes|bodyweight|lunge|c|1|bw|1|Stand tall;Step forward into a lunge;Lower the back knee toward the floor;Drive forward into the next step|
lateral_lunge|Dumbbell Lateral Lunge|quads|glutes,adductors|dumbbells|lunge|c|2|db1|1|Hold a dumbbell at the chest;Step wide to one side and sit back into that hip;Keep the other leg straight;Push back to the start|0.15
cossack_squat|Cossack Squat|adductors|quads,glutes|bodyweight|lunge|c|2|bw|1|Take a very wide stance;Shift into one hip, squatting deep on that leg;Keep the other leg straight with toes up;Shift across to the other side|
copenhagen_plank|Copenhagen Plank|adductors|core|flat_bench/adj_bench|core_anti|i|3|time|1|Lie on your side with the top leg on a bench;Lift the hips so the body forms a straight line;Hold;Switch sides|
`;

// Generic content by movement pattern (keeps per-exercise data compact but accurate).
export const PATTERNS = {
  h_push: { label: 'Horizontal push', breath: 'Inhale and brace as you lower; exhale as you press through the hardest part.', mistakes: ['Flaring elbows straight out to 90°', 'Bouncing the weight off the chest', 'Lifting the hips or losing upper-back tightness'], safety: ['Use a spotter or safeties for heavy barbell sets', 'Stop if you feel sharp shoulder pain'], bw: 0.65, rest: 'c' },
  close_push: { label: 'Close-grip push', breath: 'Inhale on the way down; exhale on the press.', mistakes: ['Grip too narrow, straining the wrists', 'Elbows flaring out'], safety: ['Keep wrists stacked over elbows', 'Use safeties with barbells'], bw: 0.65, rest: 'c' },
  incline_push: { label: 'Incline push', breath: 'Inhale as you lower; exhale as you press.', mistakes: ['Bench too steep, turning it into a shoulder press', 'Arching excessively off the bench'], safety: ['Keep a controlled tempo', 'Use a spotter for heavy sets'], bw: 0.7, rest: 'c' },
  v_push: { label: 'Vertical push', breath: 'Big breath and brace before each rep; exhale near the top.', mistakes: ['Leaning back excessively', 'Flaring ribs and arching the lower back', 'Partial range of motion'], safety: ['Brace the core and glutes', 'Avoid if overhead movements cause pain'], bw: 0.7, rest: 'c' },
  fly: { label: 'Chest fly', breath: 'Inhale during the stretch; exhale as you bring the arms together.', mistakes: ['Bending the elbows into a press', 'Going too heavy and losing control in the stretch'], safety: ['Only stretch to a comfortable range', 'Use controlled tempo at the bottom'], rest: 'i' },
  dip: { label: 'Dip', breath: 'Inhale on the way down; exhale as you press up.', mistakes: ['Going too deep for your shoulder mobility', 'Shrugging the shoulders up'], safety: ['Stop at a comfortable depth', 'Skip if you have front-shoulder pain'], bw: 0.9, rest: 'c' },
  h_pull: { label: 'Horizontal pull', breath: 'Exhale as you pull; inhale as you lower.', mistakes: ['Using momentum by jerking the torso', 'Rounding the lower back', 'Cutting the range of motion short'], safety: ['Keep a neutral spine', 'Reduce weight if your lower back takes over'], bw: 0.6, rest: 'c' },
  v_pull: { label: 'Vertical pull', breath: 'Exhale as you pull down or up; inhale on the return.', mistakes: ['Pulling with the arms only', 'Swinging or kipping', 'Not reaching full stretch at the top'], safety: ['Control the descent', 'Avoid behind-the-neck variations'], bw: 1.0, rest: 'c' },
  pullover: { label: 'Pullover', breath: 'Inhale as the arms go overhead; exhale as you pull.', mistakes: ['Bending the elbows too much', 'Arching the lower back'], safety: ['Stay within a pain-free shoulder range'], rest: 'i' },
  shrug: { label: 'Shrug', breath: 'Exhale as you shrug; inhale as you lower.', mistakes: ['Rolling the shoulders', 'Using a short range of motion'], safety: ['Keep the neck neutral'], rest: 'i' },
  rear_delt: { label: 'Rear delt', breath: 'Exhale as you pull back; inhale on the return.', mistakes: ['Using too much weight and swinging', 'Shrugging the shoulders'], safety: ['Use light, controlled weights'], rest: 'i' },
  lateral: { label: 'Lateral raise', breath: 'Exhale as you raise; inhale as you lower.', mistakes: ['Swinging the weight up', 'Shrugging the traps', 'Raising far above shoulder height'], safety: ['Use light weights with strict form'], rest: 'i' },
  upright: { label: 'Upright row', breath: 'Exhale as you pull; inhale as you lower.', mistakes: ['Pulling too high', 'Narrow grip causing shoulder discomfort'], safety: ['Stop at lower-chest height', 'Skip if it pinches the shoulder'], rest: 'i' },
  front_raise: { label: 'Front raise', breath: 'Exhale as you raise; inhale as you lower.', mistakes: ['Swinging the torso', 'Raising too high'], safety: ['Use light weights'], rest: 'i' },
  curl: { label: 'Curl', breath: 'Exhale as you curl; inhale as you lower.', mistakes: ['Swinging the torso', 'Moving the elbows forward', 'Dropping the weight quickly'], safety: ['Keep wrists neutral', 'Lower slowly to protect the elbows'], rest: 'i' },
  tri_ext: { label: 'Triceps extension', breath: 'Exhale as you extend; inhale as you bend.', mistakes: ['Letting the elbows drift', 'Using the shoulders to move the weight'], safety: ['Warm up the elbows', 'Avoid sudden heavy loads'], rest: 'i' },
  forearm: { label: 'Forearm / grip', breath: 'Breathe steadily throughout.', mistakes: ['Using too much weight with a short range'], safety: ['Stop if you feel wrist pain'], rest: 'i' },
  squat: { label: 'Squat', breath: 'Big breath and brace at the top, hold through the descent, exhale past the hardest point.', mistakes: ['Knees caving inward', 'Heels lifting', 'Rounding the lower back at the bottom'], safety: ['Use safeties or a spotter for barbell squats', 'Squat to a depth you can control'], bw: 0.7, rest: 'c' },
  lunge: { label: 'Lunge / split squat', breath: 'Inhale on the way down; exhale as you drive up.', mistakes: ['Front knee caving inward', 'Too short a stance', 'Leaning forward excessively'], safety: ['Use support for balance if needed', 'Start light'], bw: 0.7, rest: 'c' },
  hinge: { label: 'Hip hinge', breath: 'Brace before each rep; exhale at the top.', mistakes: ['Rounding the back', 'Bar drifting away from the legs', 'Squatting instead of hinging'], safety: ['Keep a neutral spine', 'Reduce load if your lower back fatigues first'], bw: 0.5, rest: 'c' },
  core_ext: { label: 'Back extension', breath: 'Breathe steadily; exhale as you lift.', mistakes: ['Hyperextending the lower back'], safety: ['Move slowly and stay pain-free'], rest: 'i' },
  leg_ext: { label: 'Knee extension', breath: 'Exhale as you extend; inhale as you lower.', mistakes: ['Swinging the weight', 'Lifting the hips off the seat'], safety: ['Avoid if knee pain flares', 'Control the lowering'], rest: 'i' },
  leg_curl: { label: 'Knee flexion', breath: 'Exhale as you curl; inhale as you return.', mistakes: ['Lifting the hips', 'Using momentum'], safety: ['Control the eccentric', 'Warm up the hamstrings'], bw: 0.5, rest: 'i' },
  hip_thrust: { label: 'Hip thrust / bridge', breath: 'Exhale as you drive up; inhale as you lower.', mistakes: ['Overarching the lower back at the top', 'Feet too far forward or back'], safety: ['Pad the bar', 'Keep ribs down at lockout'], bw: 0.6, rest: 'c' },
  kickback: { label: 'Glute kickback', breath: 'Exhale as you kick back.', mistakes: ['Arching the lower back'], safety: ['Keep the movement slow'], rest: 'i' },
  abduction: { label: 'Hip abduction', breath: 'Exhale as you push out.', mistakes: ['Using momentum'], safety: ['Stay within a comfortable range'], rest: 'i' },
  adduction: { label: 'Hip adduction', breath: 'Exhale as you squeeze.', mistakes: ['Letting the weight slam'], safety: ['Start light to protect the groin'], rest: 'i' },
  calf: { label: 'Calf raise', breath: 'Breathe steadily; exhale as you rise.', mistakes: ['Bouncing at the bottom', 'Short range of motion'], safety: ['Pause in the stretch', 'Build load gradually'], bw: 1.0, rest: 'i' },
  core_flex: { label: 'Core flexion', breath: 'Exhale as you curl up; inhale as you lower.', mistakes: ['Pulling on the neck', 'Using hip flexors only'], safety: ['Stop if you feel lower-back pain'], bw: 0.3, rest: 'i' },
  core_anti: { label: 'Core stability', breath: 'Breathe steadily without losing the brace.', mistakes: ['Sagging or piking the hips', 'Holding the breath'], safety: ['Stop when form breaks'], bw: 0.3, rest: 'i' },
  core_rot: { label: 'Core rotation', breath: 'Exhale through the effort.', mistakes: ['Rotating from the lower back only', 'Moving too fast'], safety: ['Keep the movement controlled'], bw: 0.3, rest: 'i' },
  carry: { label: 'Loaded carry', breath: 'Short steady breaths while staying braced.', mistakes: ['Leaning to one side', 'Shrugging the shoulders'], safety: ['Clear the walking path', 'Set weights down by hinging'], rest: 'c' },
  cardio: { label: 'Cardio machine', breath: 'Breathe rhythmically; you should be able to talk in short sentences at moderate effort.', mistakes: ['Holding the rails heavily', 'Starting too fast'], safety: ['Warm up and cool down gradually', 'Stop if you feel dizzy or chest pain'], rest: 'x' },
  cardio_bw: { label: 'Bodyweight conditioning', breath: 'Breathe rhythmically.', mistakes: ['Landing heavily', 'Losing form when tired'], safety: ['Use a soft surface', 'Scale down if joints hurt'], bw: 0.5, rest: 'x' },
};

// Muscles. "group" lists are what a selection expands to.
export const MUSCLES = ['chest', 'upper_chest', 'back', 'lats', 'traps', 'shoulders', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'core', 'quads', 'hamstrings', 'glutes', 'calves'];
export const MUSCLE_EXPAND = {
  chest: ['chest', 'upper_chest'], back: ['back', 'lats', 'traps'], shoulders: ['front_delts', 'side_delts', 'rear_delts'], core: ['core', 'abs'],
};
export const MUSCLE_SIZE = { chest: 3, upper_chest: 2, back: 3, lats: 3, traps: 1, front_delts: 1, side_delts: 1.8, rear_delts: 1.5, biceps: 1.5, triceps: 1.5, forearms: 0.7, abs: 1, core: 1, quads: 3, hamstrings: 2.5, glutes: 2.5, calves: 1, adductors: 1, cardio: 0 };
// Approx. recovery time constant in hours (larger muscles recover more slowly).
export const MUSCLE_RECOVERY_H = { chest: 48, upper_chest: 48, back: 48, lats: 48, traps: 36, front_delts: 36, side_delts: 30, rear_delts: 30, biceps: 36, triceps: 36, forearms: 24, abs: 24, core: 24, quads: 60, hamstrings: 60, glutes: 54, calves: 30, adductors: 48 };

export const EQUIPMENT = ['dumbbells', 'barbell', 'adj_bench', 'flat_bench', 'smith', 'cable', 'chest_press', 'pec_deck', 'lat_pulldown', 'seated_row', 'shoulder_press', 'leg_press', 'leg_ext', 'leg_curl', 'hack_squat', 'squat_rack', 'pullup_bar', 'bands', 'cardio', 'bodyweight', 'dip_station', 'assisted_pullup', 'ez_bar', 'kettlebell', 'preacher_bench', 'calf_machine', 'abductor_machine', 'hyper_bench', 'ab_wheel'];

function parseEquip(s) {
  return s.split('+').map(g => g.split('/').map(x => x.trim()).filter(Boolean)).filter(g => g.length);
}

export function parseLine(line) {
  const p = line.split('|');
  const [id, name, prim, sec, equip, pattern, mech, diff, load, uni, cues, r] = p;
  return {
    id, name,
    primary: prim.split(',').filter(Boolean),
    secondary: (sec || '').split(',').filter(Boolean),
    equip: parseEquip(equip),
    pattern, mech, diff: +diff, load, uni: uni === '1',
    cues: (cues || '').split(';').filter(Boolean),
    ratio: r ? +r : null,
  };
}

export const EXERCISES = RAW.trim().split('\n').filter(l => l.trim()).map(parseLine);
export const EX_BY_ID = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

export function allExercises(custom = []) {
  return custom.length ? EXERCISES.concat(custom) : EXERCISES;
}
export function getExercise(id, custom = []) {
  return EX_BY_ID[id] || custom.find(e => e.id === id) || null;
}
export function isCardio(ex) { return ex.pattern === 'cardio' || ex.pattern === 'cardio_bw' || ex.primary.includes('cardio'); }
export function isTimed(ex) { return ex.load === 'time' || ex.load === 'cardio'; }

// Does a gym's equipment list satisfy an exercise?
export function canDo(ex, equipSet) {
  return ex.equip.every(group => group.some(opt => opt === 'bodyweight' || equipSet.has(opt)));
}

// Full detail for library display.
export function details(ex) {
  const pat = PATTERNS[ex.pattern] || {};
  return {
    steps: ex.cues,
    breathing: ex.breath || pat.breath || '',
    mistakes: ex.mistakes || pat.mistakes || [],
    safety: ex.safety || pat.safety || [],
    patternLabel: pat.label || ex.pattern,
  };
}

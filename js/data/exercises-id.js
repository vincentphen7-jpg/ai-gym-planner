// Indonesian for the exercise library. Same ids and the same number of steps as js/data/exercises.js (tests/v19-lang.mjs checks that).
// id | what the movement is, in plain Indonesian | steps (; separated)
// The gym name ("Leg Press") stays: it is what machines, trainers and videos use. The Indonesian name is shown under it.
const RAW = `
bb_bench|Dorong barbell sambil berbaring|Berbaring dengan mata di bawah bar, kaki menapak rata;Pegang bar sedikit lebih lebar dari bahu, rapatkan tulang belikat;Turunkan bar ke tengah dada, siku sekitar 45-70° dari badan;Dorong ke atas dan sedikit ke belakang sampai lengan lurus di atas bahu
db_bench|Dorong dumbbell sambil berbaring|Angkat dumbbell dengan bantuan paha saat kamu merebah;Mulai dengan dumbbell di atas dada, telapak menghadap depan atau sedikit miring;Turunkan sampai dumbbell di samping dada dan terasa regangan yang nyaman;Dorong ke atas sambil sedikit mendekatkan kedua dumbbell
smith_bench|Dorong dada di mesin Smith|Atur bangku supaya bar menyentuh tengah dada;Lepaskan bar dengan memutar pengaitnya;Turunkan perlahan ke dada;Dorong sampai lengan lurus, lalu kaitkan lagi dengan memutar bar
machine_chest_press|Dorong dada di mesin|Atur kursi supaya pegangan sejajar tengah dada;Tempelkan tulang belikat ke sandaran;Dorong ke depan tanpa mengunci siku keras-keras;Kembali perlahan sampai dada terasa meregang
pushup|Dorong badan dari lantai|Tangan sedikit lebih lebar dari bahu, badan satu garis lurus;Kencangkan perut dan bokong;Turunkan sampai dada hampir menyentuh lantai;Dorong lantai sampai lengan lurus
knee_pushup|Push-up dengan lutut di lantai|Berlutut dengan tangan sedikit lebih lebar dari bahu;Jaga garis lurus dari lutut ke kepala;Turunkan dada ke arah lantai;Dorong kembali tanpa menurunkan pinggul
deficit_pushup|Push-up dengan tangan di tempat lebih tinggi|Letakkan tangan di dua alas tinggi yang stabil (plat atau pegangan);Turunkan dada melewati tinggi tangan supaya regangannya lebih dalam;Jaga siku sekitar 45° dari badan;Dorong kembali dengan badan tetap kaku
cable_chest_press|Dorong dada berdiri dengan kabel|Atur kedua katrol setinggi dada, lalu maju dengan satu kaki di depan;Mulai dengan tangan di samping dada;Dorong ke depan sambil sedikit merapat;Kembali perlahan dengan badan tetap diam
band_chest_press|Dorong dada dengan karet|Pasang karet di belakangmu setinggi dada;Pegang ujungnya di samping dada, satu kaki di depan;Dorong ke depan sampai lengan lurus;Kembali perlahan sambil menahan tarikan karet
close_grip_bench|Bench press pegangan sempit|Pegang bar kira-kira selebar bahu;Jaga siku tetap dekat badan;Turunkan ke dada bagian bawah;Dorong ke atas, fokus meluruskan siku dengan triceps
db_floor_press|Dorong dumbbell sambil berbaring di lantai|Berbaring di lantai, lutut ditekuk, dumbbell di atas dada;Turunkan sampai lengan atas menyentuh lantai dengan ringan;Berhenti sebentar tanpa memantul;Dorong kembali ke atas
decline_bb_bench|Bench press di bangku menurun|Kaitkan kaki di bawah bantalan;Lepaskan bar dengan lengan lurus di atas bahu;Turunkan ke dada bagian bawah;Dorong kembali sampai lengan lurus
decline_db_bench|Dorong dumbbell di bangku menurun|Atur bangku sedikit menurun dan kaitkan kaki;Mulai dengan dumbbell di atas dada bagian bawah;Turunkan ke samping dada;Dorong ke atas sambil sedikit merapat
neutral_db_press|Dorong dumbbell, telapak saling berhadapan|Pegang dumbbell dengan telapak saling berhadapan;Jaga siku dekat badan;Turunkan ke samping dada;Dorong ke atas tanpa membenturkan dumbbell
incline_bb_bench|Bench press di bangku miring|Atur bangku sekitar 30°;Lepaskan bar dengan lengan lurus di atas bahu;Turunkan ke dada atas, tepat di bawah tulang selangka;Dorong ke atas sampai lengan lurus
incline_db_bench|Dorong dumbbell di bangku miring|Atur bangku 30-45°;Mulai dengan dumbbell di atas dada bagian atas;Turunkan ke samping dada atas;Dorong ke atas dan sedikit ke dalam
incline_smith|Dorong dada atas di mesin Smith|Atur bangku sekitar 30° di bawah jalur bar;Sejajarkan bar dengan dada atas;Turunkan perlahan;Dorong sampai lengan lurus
decline_pushup|Push-up dengan kaki di bangku|Letakkan kaki di bangku, tangan di lantai;Jaga badan satu garis lurus;Turunkan kepala dan dada ke arah lantai;Dorong kembali ke atas
landmine_press|Dorong ujung barbell dengan satu tangan|Tahan satu ujung barbell di sudut ruangan atau di landmine;Pegang ujung lainnya setinggi bahu dengan satu tangan;Dorong ke atas dan ke depan mengikuti lengkungannya;Turunkan perlahan ke bahu
low_high_cable_fly|Rapatkan tangan dengan kabel, bawah ke atas|Atur katrol di posisi paling bawah;Maju selangkah dengan siku sedikit ditekuk;Ayun tangan ke atas dan rapatkan setinggi dada atas;Kembali perlahan sampai terasa regangan
incline_db_fly|Buka-tutup lengan di bangku miring|Atur bangku sekitar 30°;Pegang dumbbell di atas dada dengan siku sedikit ditekuk;Buka lengan melebar sampai regangannya nyaman;Rapatkan lagi dumbbell di atas dada
incline_cable_fly|Buka-tutup lengan dengan kabel di bangku miring|Letakkan bangku miring di antara dua katrol bawah;Mulai dengan lengan terbuka dan siku sedikit ditekuk;Rapatkan pegangan di atas dada bagian atas;Kembali perlahan sampai terasa regangan
pec_deck|Rapatkan lengan di mesin dada|Atur kursi supaya pegangan setinggi dada;Jaga siku sedikit ditekuk;Rapatkan pegangan di depan dada;Kembali perlahan sampai terasa regangan
cable_fly|Rapatkan tangan di depan dada dengan kabel|Atur katrol setinggi bahu;Maju selangkah dengan satu kaki di depan;Rapatkan pegangan seperti sedang memeluk;Kembali perlahan sampai terasa regangan
high_low_cable_fly|Rapatkan tangan dengan kabel, atas ke bawah|Atur katrol di atas kepala;Condong sedikit ke depan dengan siku sedikit ditekuk;Ayun pegangan ke bawah dan rapatkan ke arah pinggul;Kembali perlahan ke atas dan ke luar
db_fly|Buka-tutup lengan dengan dumbbell|Berbaring di bangku datar dengan dumbbell di atas dada;Jaga siku sedikit ditekuk dan jangan berubah;Buka lengan sampai regangannya nyaman;Rapatkan lagi dumbbell
band_fly|Rapatkan tangan di depan dada dengan karet|Pasang karet di belakangmu setinggi dada;Mulai dengan lengan terbuka dan siku lentur;Rapatkan tangan di depan;Kembali perlahan
single_cable_crossover|Tarik kabel menyilang dada, satu tangan|Berdiri menyamping dari katrol setinggi bahu;Ayun pegangan melewati badan ke sisi seberang;Berhenti sebentar dan kencangkan dada;Kembali perlahan sampai terasa regangan
chest_dip|Naik-turun di palang sejajar, fokus dada|Pegang palang dan angkat badan sampai lengan lurus;Condongkan badan sedikit ke depan;Turun sampai bahu sedikit di bawah siku, atau sedalam yang nyaman;Dorong kembali ke atas
assisted_dip|Dip dengan bantuan mesin|Pilih beban bantuan, lalu berlutut atau berdiri di bantalan;Pegang palang dengan lengan lurus;Turun dengan badan sedikit condong ke depan;Dorong kembali sampai lengan lurus
triceps_dip|Naik-turun di palang sejajar, badan tegak|Tahan badan di palang dengan posisi tegak;Jaga siku tetap ke belakang;Turun sampai siku menekuk sekitar 90°;Dorong kembali sampai lengan lurus
bench_dip|Dip dengan tangan di bangku|Letakkan tangan di tepi bangku di belakangmu;Jaga pinggul dekat bangku;Turun sampai siku menekuk sekitar 90°;Dorong kembali ke atas
bb_row|Tarik barbell sambil membungkuk|Bungkukkan badan dari pinggul sekitar 45° dengan punggung rata;Pegang bar sedikit di luar lutut;Tarik bar ke rusuk bagian bawah;Turunkan perlahan tanpa membulatkan punggung
db_bent_row|Tarik dumbbell sambil membungkuk|Pegang dumbbell dan bungkukkan badan sekitar 45° dengan punggung rata;Biarkan lengan menggantung di bawah bahu;Tarik kedua dumbbell ke arah pinggul;Turunkan perlahan tanpa membulatkan punggung
pendlay_row|Tarik barbell dari lantai setiap repetisi|Bungkukkan badan sampai hampir sejajar lantai;Mulai setiap repetisi dengan bar di lantai;Tarik dengan cepat ke dada bagian bawah;Kembalikan bar ke lantai setiap repetisi
db_row|Tarik dumbbell satu tangan|Tumpukan satu tangan dan satu lutut di bangku;Biarkan dumbbell menggantung di bawah bahu;Tarik dumbbell ke arah pinggul;Turunkan sampai meregang penuh
chest_supported_db_row|Tarik dumbbell dengan dada bersandar|Tengkurap di bangku miring 30-45°;Biarkan dumbbell menggantung lurus ke bawah;Tarik dumbbell ke atas sambil merapatkan tulang belikat;Turunkan perlahan
seated_cable_row|Tarik kabel ke perut sambil duduk|Duduk dengan kaki di pijakan dan lutut sedikit ditekuk;Pegang gagang dengan dada tegak;Tarik ke perut sambil merapatkan tulang belikat;Kembali sampai lengan lurus tanpa membulatkan punggung
machine_row|Tarik ke badan di mesin|Atur bantalan dada supaya tanganmu pas menjangkau pegangan;Tarik pegangan ke arah badan;Rapatkan tulang belikat;Kembali perlahan sampai meregang penuh
tbar_row|Tarik ujung barbell ke dada|Berdiri mengangkangi barbell landmine dengan gagang sempit;Bungkukkan badan dengan punggung rata;Tarik gagang ke dada;Turunkan perlahan
inverted_row|Tarik badan ke bar dari bawah|Pasang bar setinggi pinggang dan bergantung di bawahnya;Jaga badan lurus dari tumit sampai kepala;Tarik dada ke bar;Turun sampai lengan lurus
band_row|Tarik karet ke badan|Pasang karet setinggi dada;Mundur sampai karet kencang;Tarik pegangan ke samping badan;Kembali perlahan
single_cable_row|Tarik kabel satu tangan|Atur katrol setinggi pinggang sampai dada;Berdiri atau berlutut menghadapnya, pegang satu gagang;Tarik siku ke belakang ke arah pinggul;Biarkan bahu maju saat kembali
meadows_row|Tarik ujung barbell dari samping|Berdiri menyamping dari barbell landmine, satu kaki di depan;Pegang ujung bar dengan punggung tangan di atas;Tarik siku ke atas dan ke belakang;Turunkan sampai meregang penuh
smith_row|Tarik bar di mesin Smith|Atur bar kira-kira setinggi lutut;Bungkukkan badan dengan punggung rata;Tarik bar ke rusuk bagian bawah;Turunkan perlahan
wide_cable_row|Tarik kabel dengan pegangan lebar|Pakai bar lebar di alat seated row;Tarik bar ke dada bagian bawah dengan siku melebar;Kencangkan punggung atas;Kembali perlahan
renegade_row|Tarik dumbbell dari posisi push-up|Tahan posisi push-up di atas dua dumbbell;Kencangkan perut, lalu tarik satu dumbbell ke pinggul;Jaga pinggul supaya tidak berputar;Bergantian sisi
seal_row|Tarik beban sambil tengkurap di bangku|Tengkurap di bangku datar yang ditinggikan;Biarkan barbell atau dumbbell menggantung di bawah;Tarik sampai beban menyentuh bangku;Turunkan sampai meregang penuh
lat_pulldown|Tarik bar dari atas ke dada|Kunci paha di bawah bantalan;Pegang bar sedikit lebih lebar dari bahu;Tarik bar ke dada atas sambil menurunkan siku;Kembali perlahan sampai lengan lurus
close_pulldown|Tarik dari atas, pegangan sempit|Pakai gagang V atau pegangan sempit;Condong sedikit ke belakang dengan dada tegak;Tarik gagang ke dada atas;Kembali sampai meregang penuh
reverse_pulldown|Tarik dari atas, telapak menghadap badan|Pegang bar selebar bahu dengan telapak menghadapmu;Tarik ke arah dada atas;Jaga siku dekat dengan badan;Kembali ke atas perlahan
pullup|Tarik badan ke atas palang|Bergantung dengan punggung tangan menghadapmu, sedikit lebih lebar dari bahu;Tarik dada ke arah palang;Naik sampai dagu melewati palang;Turun perlahan sampai lengan lurus
chinup|Pull-up dengan telapak menghadap badan|Bergantung dengan telapak menghadapmu, selebar bahu;Tarik sampai dagu melewati palang;Jaga badan tetap diam;Turun sampai lengan lurus
neutral_pullup|Pull-up dengan telapak saling berhadapan|Pakai pegangan sejajar dengan telapak saling berhadapan;Tarik dada ke arah pegangan;Naik sampai dagu melewati pegangan;Turun sepenuhnya
assisted_pullup|Pull-up dengan bantuan mesin|Pilih beban bantuan dan berlutut di bantalan;Pegang gagang di atas kepala;Tarik sampai dagu melewati pegangan;Turun perlahan
band_pullup|Pull-up dengan bantuan karet|Lingkarkan karet di palang, lalu masukkan lutut atau kaki;Pegang sedikit lebih lebar dari bahu;Tarik sampai dagu melewati palang;Turun perlahan
negative_pullup|Latihan turun perlahan dari palang|Lompat atau naik ke posisi atas;Tahan dagu di atas palang sebentar;Turunkan badan selama 3-5 detik;Naik lagi dan ulangi
single_cable_pulldown|Tarik kabel dari atas, satu tangan|Atur katrol di atas, lalu berlutut atau duduk di bawahnya;Tarik gagang ke bawah ke samping dada;Arahkan siku ke pinggul;Kembali sampai meregang penuh
band_pulldown|Tarik karet dari atas|Pasang karet di tempat tinggi;Berlutut dan pegang karet di atas kepala;Tarik tangan ke bawah ke arah bahu;Kembali perlahan
straight_arm_pulldown|Tekan kabel ke bawah dengan lengan lurus|Pasang bar atau tali di katrol atas;Bungkuk sedikit dengan lengan hampir lurus;Ayun bar ke bawah sampai paha;Kembali perlahan ke atas kepala
db_pullover|Ayun dumbbell dari belakang kepala ke dada|Berbaring di bangku sambil memegang satu dumbbell di atas dada;Turunkan ke belakang kepala dengan siku sedikit ditekuk;Berhenti saat regangannya masih nyaman;Tarik kembali ke atas dada
bb_shrug|Angkat bahu dengan barbell|Pegang bar dengan lengan lurus di depan paha;Angkat bahu lurus ke arah telinga;Berhenti sebentar di atas;Turunkan perlahan
db_shrug|Angkat bahu dengan dumbbell|Pegang dumbbell di samping badan;Angkat bahu lurus ke atas;Berhenti sebentar di atas;Turunkan sampai meregang penuh
smith_shrug|Angkat bahu di mesin Smith|Atur bar setinggi tengah paha;Lepaskan bar dan berdiri tegak;Angkat bahu lurus ke atas;Turunkan perlahan
cable_shrug|Angkat bahu dengan kabel|Pasang bar di katrol bawah;Berdiri dekat dan pegang dengan lengan lurus;Angkat bahu ke arah telinga;Turunkan perlahan
face_pull|Tarik tali ke arah wajah|Pasang tali setinggi dada atas sampai wajah;Tarik tali ke arah wajah sambil merenggangkan tangan;Akhiri dengan siku tinggi dan tangan di samping telinga;Kembali perlahan
band_face_pull|Tarik karet ke arah wajah|Pasang karet setinggi wajah;Tarik ke arah wajah sambil merenggangkan tangan;Kencangkan bahu belakang;Kembali perlahan
farmer_carry|Jalan membawa dumbbell berat|Angkat dumbbell berat dengan punggung lurus;Berdiri tegak dengan bahu ke belakang;Jalan dengan langkah pendek dan terkendali;Letakkan beban dengan menekuk pinggul, bukan membulatkan punggung
suitcase_carry|Jalan membawa beban di satu sisi|Pegang satu dumbbell berat di samping badan;Berdiri tegak tanpa miring ke arah beban;Jalan dengan langkah terkendali;Ganti tangan setiap set
rack_pull|Deadlift dari setinggi lutut|Letakkan bar di penahan tepat di bawah lutut;Pegang sedikit di luar kaki dan kencangkan perut;Dorong pinggul ke depan sampai berdiri tegak;Turunkan perlahan ke penahan
deadlift|Angkat barbell dari lantai|Berdiri dengan tengah telapak kaki di bawah bar;Bungkuk dari pinggul dan pegang bar sedikit di luar kaki;Kencangkan perut, jaga bar tetap dekat, lalu dorong lantai dengan kaki;Berdiri tegak, lalu turunkan dengan mendorong pinggul ke belakang
sumo_deadlift|Deadlift dengan kaki lebar|Buka kaki lebar dengan ujung kaki mengarah ke luar;Pegang bar di sisi dalam lutut;Dorong lutut ke luar dan tekan lantai dengan kaki;Luruskan pinggul, lalu turunkan perlahan
rdl|Turunkan barbell dengan mendorong pinggul ke belakang|Pegang bar setinggi pinggul dengan lutut lentur;Dorong pinggul ke belakang, jaga bar tetap dekat kaki;Turunkan sampai paha belakang terasa sangat meregang;Dorong pinggul ke depan untuk berdiri
db_rdl|Turunkan dumbbell dengan mendorong pinggul ke belakang|Pegang dumbbell di depan paha;Dorong pinggul ke belakang dengan punggung rata;Turunkan menyusuri kaki sampai tengah tulang kering atau sampai terasa meregang;Berdiri dengan mengencangkan bokong
single_leg_rdl|Romanian deadlift dengan satu kaki|Pegang dumbbell dan berdiri dengan satu kaki;Bungkuk ke depan sambil kaki satunya lurus ke belakang;Jaga pinggul tetap rata;Kembali berdiri
smith_rdl|Romanian deadlift di mesin Smith|Lepaskan bar setinggi pinggul;Dorong pinggul ke belakang, jaga bar dekat kaki;Berhenti saat paha belakang terasa sangat meregang;Berdiri tegak
good_morning|Bungkuk dengan barbell di punggung|Letakkan bar di punggung atas;Lenturkan lutut dan dorong pinggul ke belakang;Turunkan badan sampai hampir sejajar lantai atau regangannya nyaman;Kembali berdiri
back_extension|Angkat badan di bangku punggung|Atur bantalan tepat di bawah pinggul;Silangkan lengan atau pegang plat di dada;Turunkan badan dengan punggung lurus;Naik sampai badan satu garis lurus
cable_pull_through|Tarik kabel lewat sela kaki|Membelakangi katrol bawah, pegang tali di antara kaki;Dorong pinggul ke belakang dan biarkan tali lewat di sela kaki;Dorong pinggul ke depan sampai berdiri tegak;Kencangkan bokong di atas
kb_swing|Ayun kettlebell dengan tenaga pinggul|Ayun kettlebell ke belakang di antara kaki;Hentakkan pinggul ke depan supaya beban melayang setinggi dada;Biarkan turun ke ayunan berikutnya;Jaga punggung rata dan lengan rileks
band_good_morning|Bungkuk dengan karet di bahu|Injak karet dan lingkarkan di belakang leher atau bahu;Bungkuk ke depan dengan lutut lentur;Berdiri lagi dengan mendorong pinggul ke depan;Jaga tulang belakang tetap lurus
superman|Tengkurap, angkat lengan dan kaki|Tengkurap dengan lengan lurus di atas kepala;Angkat lengan, dada, dan kaki sedikit dari lantai;Tahan sambil bernapas teratur;Turunkan dan ulangi
ohp|Dorong barbell ke atas kepala|Lepaskan bar setinggi tulang selangka, pegang sedikit di luar bahu;Kencangkan perut dan bokong;Dorong bar ke atas sambil sedikit memundurkan kepala;Akhiri dengan bar tepat di atas tengah telapak kaki
seated_db_press|Dorong dumbbell ke atas sambil duduk|Tegakkan sandaran bangku;Mulai dengan dumbbell setinggi bahu;Dorong ke atas kepala tanpa membenturkannya;Turunkan sampai setinggi telinga
standing_db_press|Dorong dumbbell ke atas sambil berdiri|Berdiri tegak dengan dumbbell setinggi bahu;Kencangkan perut;Dorong ke atas kepala;Turunkan perlahan
machine_shoulder_press|Dorong ke atas di mesin bahu|Atur kursi supaya pegangan setinggi bahu;Dorong ke atas tanpa mengunci siku keras-keras;Jaga punggung menempel di sandaran;Turunkan perlahan
smith_ohp|Dorong ke atas di mesin Smith|Letakkan bangku tegak di bawah bar;Lepaskan bar setinggi dagu;Dorong sampai lengan lurus;Turunkan sampai setinggi dagu
arnold_press|Dorong dumbbell ke atas sambil memutar|Mulai dengan dumbbell di depan bahu, telapak menghadapmu;Putar telapak ke luar sambil mendorong ke atas;Akhiri di atas kepala dengan telapak menghadap depan;Lakukan kebalikannya saat turun
pike_pushup|Push-up dengan pinggul tinggi|Mulai dari posisi V terbalik dengan pinggul tinggi;Tekuk siku untuk menurunkan kepala ke arah lantai;Jaga pinggul tetap tinggi;Dorong kembali ke atas
band_ohp|Dorong karet ke atas kepala|Injak karet dan pegang ujungnya setinggi bahu;Dorong ke atas kepala;Jaga rusuk tetap turun;Turunkan perlahan
single_db_press|Dorong dumbbell ke atas, satu tangan|Pegang satu dumbbell setinggi bahu;Kencangkan perut tanpa miring;Dorong ke atas kepala;Turunkan perlahan
hspu|Push-up sambil berdiri tangan di dinding|Naik ke posisi berdiri tangan menghadap dinding;Turunkan kepala ke arah lantai perlahan;Jaga perut tetap kencang;Dorong kembali sampai lengan lurus
db_lateral|Angkat dumbbell ke samping|Berdiri dengan dumbbell di samping badan;Angkat lengan ke samping dengan siku sedikit ditekuk;Berhenti kira-kira setinggi bahu;Turunkan perlahan
seated_lateral|Angkat dumbbell ke samping sambil duduk|Duduk di ujung bangku;Angkat dumbbell ke samping;Naikkan dengan siku sebagai penggerak sampai setinggi bahu;Turunkan perlahan
cable_lateral|Angkat kabel ke samping|Berdiri menyamping dari katrol bawah;Angkat gagang ke samping sampai setinggi bahu;Jaga badan tetap diam;Turunkan perlahan
leaning_lateral|Angkat dumbbell ke samping sambil miring|Pegang tiang dan miringkan badan menjauh;Angkat dumbbell ke samping;Berhenti kira-kira setinggi bahu;Turunkan perlahan
band_lateral|Angkat karet ke samping|Injak karet dan pegang kedua ujungnya;Angkat lengan ke samping;Berhenti setinggi bahu;Turunkan perlahan
cable_upright_row|Tarik kabel ke atas menyusuri badan|Pegang bar di katrol bawah selebar bahu;Tarik ke atas menyusuri badan dengan siku memimpin;Berhenti setinggi dada bagian bawah;Turunkan perlahan
db_upright_row|Tarik dumbbell ke atas menyusuri badan|Pegang dumbbell di depan paha;Tarik ke atas dengan siku memimpin;Berhenti setinggi dada bagian bawah;Turunkan perlahan
db_front_raise|Angkat dumbbell ke depan|Pegang dumbbell di depan paha;Angkat satu atau dua lengan ke depan sampai setinggi bahu;Jaga siku sedikit ditekuk;Turunkan perlahan
cable_front_raise|Angkat kabel ke depan|Membelakangi katrol bawah, pegang gagang di antara kaki;Angkat ke depan sampai setinggi bahu;Jangan mengayun badan;Turunkan perlahan
plate_front_raise|Angkat plat ke depan|Pegang plat beban di kedua tepinya;Angkat ke depan sampai setinggi mata;Jaga perut tetap kencang;Turunkan perlahan
band_front_raise|Angkat karet ke depan|Injak karet;Angkat pegangan ke depan sampai setinggi bahu;Jaga badan tetap diam;Turunkan perlahan
reverse_pec_deck|Buka lengan ke belakang di mesin|Menghadap bantalan dengan pegangan setinggi bahu;Ayun lengan ke belakang dengan lengkungan lebar;Kencangkan bahu belakang;Kembali perlahan
db_rear_fly|Buka lengan ke samping sambil membungkuk|Bungkukkan badan dengan punggung rata;Angkat dumbbell ke samping;Gerakkan dari siku, sedikit ditekuk;Turunkan perlahan
cable_rear_fly|Buka lengan ke belakang dengan kabel|Atur katrol setinggi bahu dan silangkan kabelnya;Tarik pegangan ke luar dan ke belakang;Jaga lengan hampir lurus;Kembali perlahan
band_pull_apart|Renggangkan karet di depan dada|Pegang karet di depan setinggi bahu;Renggangkan tangan sampai karet menyentuh dada;Rapatkan tulang belikat;Kembali perlahan
incline_rear_fly|Buka lengan ke samping sambil tengkurap|Tengkurap di bangku miring;Biarkan dumbbell menggantung;Angkat ke samping;Turunkan perlahan
bb_curl|Tekuk siku dengan barbell|Berdiri, pegang bar selebar bahu dengan telapak menghadap atas;Jaga siku di samping badan;Tekuk siku, bawa bar ke arah bahu;Turunkan sepenuhnya dengan perlahan
ez_curl|Tekuk siku dengan bar EZ|Pegang bagian miring dari bar EZ;Jaga siku tetap menempel;Angkat tanpa mengayun badan;Turunkan sampai lengan lurus
db_curl|Tekuk siku dengan dumbbell|Pegang dumbbell di samping badan, telapak menghadap depan;Angkat dengan siku tetap diam;Kencangkan biceps di atas;Turunkan perlahan
hammer_curl|Tekuk siku, telapak saling berhadapan|Pegang dumbbell dengan telapak saling berhadapan;Angkat dengan posisi tangan tetap sama;Jangan mengayun badan;Turunkan perlahan
incline_db_curl|Tekuk siku di bangku miring|Bersandar di bangku miring 45-60°;Biarkan lengan menggantung di belakang badan;Angkat tanpa memajukan siku;Turunkan sampai meregang penuh
preacher_curl|Tekuk siku dengan lengan di bantalan|Duduk di bangku preacher dengan ketiak menempel di bantalan;Angkat beban;Berhenti sebelum lengan bawah tegak lurus;Turunkan sampai lengan hampir lurus
cable_curl|Tekuk siku dengan kabel|Pasang bar di katrol bawah;Angkat bar dengan siku tetap diam;Kencangkan biceps di atas;Turunkan perlahan
concentration_curl|Tekuk siku satu tangan sambil duduk|Duduk dan tahan siku di paha bagian dalam;Angkat dumbbell;Kencangkan biceps di atas;Turunkan sepenuhnya
spider_curl|Tekuk siku sambil tengkurap di bangku miring|Tengkurap di bangku miring;Biarkan lengan menggantung lurus ke bawah;Angkat dengan lengan atas tetap tegak lurus;Turunkan perlahan
band_curl|Tekuk siku dengan karet|Injak karet dan pegang ujungnya;Angkat dengan siku di samping badan;Kencangkan biceps di atas;Turunkan perlahan
rope_hammer_curl|Tekuk siku dengan tali kabel|Pasang tali di katrol bawah;Angkat dengan telapak saling berhadapan;Jaga siku tetap diam;Turunkan perlahan
bayesian_curl|Tekuk siku membelakangi kabel|Membelakangi katrol bawah, pegang gagang di belakangmu;Maju selangkah sampai lengan meregang di belakang badan;Angkat ke depan dan ke atas;Kembali ke posisi meregang perlahan
reverse_curl|Tekuk siku, telapak menghadap bawah|Pegang bar dengan telapak menghadap bawah;Angkat dengan pergelangan tangan lurus;Jaga siku di samping badan;Turunkan perlahan
zottman_curl|Tekuk siku, putar telapak saat turun|Angkat dumbbell dengan telapak menghadap atas;Putar telapak ke bawah saat di atas;Turunkan perlahan dengan telapak menghadap bawah;Putar kembali di posisi bawah
cable_pushdown|Tekan kabel ke bawah untuk triceps|Pasang bar lurus atau miring di katrol atas;Jaga siku menempel di samping badan;Tekan ke bawah sampai lengan lurus;Kembali sampai lengan bawah sedikit di atas sejajar lantai
rope_pushdown|Tekan tali ke bawah untuk triceps|Pasang tali di katrol atas;Tekan ke bawah dan renggangkan ujung tali di bawah;Jaga siku tetap diam;Kembali perlahan
overhead_cable_ext|Luruskan siku di atas kepala dengan kabel|Membelakangi katrol dengan tali di atas kepala;Jaga siku mengarah ke depan;Luruskan lengan di atas kepala;Kembali perlahan sampai meregang dalam
skullcrusher|Luruskan siku sambil berbaring, bar EZ|Berbaring di bangku dan pegang bar di atas dada;Tekuk siku untuk menurunkan bar ke arah dahi atau belakang kepala;Jaga lengan atas tetap diam;Luruskan kembali
db_skullcrusher|Luruskan siku sambil berbaring, dumbbell|Berbaring di bangku, dumbbell di atas dada, telapak saling berhadapan;Tekuk siku untuk menurunkan ke samping kepala;Jaga lengan atas tetap diam;Luruskan kembali
overhead_db_ext|Luruskan siku di atas kepala dengan dumbbell|Pegang satu dumbbell di atas kepala dengan dua tangan;Turunkan ke belakang kepala dengan menekuk siku;Jaga siku mengarah ke atas;Luruskan kembali ke atas
db_kickback|Luruskan siku ke belakang|Bertumpu di bangku dengan punggung rata;Tahan lengan atas sejajar badan;Luruskan siku sampai lengan lurus;Turunkan perlahan
diamond_pushup|Push-up dengan tangan rapat|Rapatkan kedua tangan di bawah dada;Jaga badan tetap lurus;Turunkan dada ke arah tangan;Dorong kembali ke atas
band_pushdown|Tekan karet ke bawah untuk triceps|Pasang karet di tempat tinggi;Jaga siku di samping badan;Tekan ke bawah sampai lengan lurus;Kembali perlahan
jm_press|Gabungan bench press sempit dan skull crusher|Berbaring di bangku dengan pegangan sempit;Turunkan bar ke arah dagu dengan menekuk siku ke depan;Berhenti di atas dada bagian atas;Dorong kembali ke atas
single_pushdown|Tekan kabel ke bawah, satu tangan|Pakai satu gagang di katrol atas;Jaga siku menempel di samping badan;Luruskan lengan sepenuhnya;Kembali perlahan
band_overhead_ext|Luruskan siku di atas kepala dengan karet|Pasang karet rendah di belakangmu;Pegang di atas kepala dengan siku ditekuk;Luruskan lengan di atas kepala;Kembali perlahan
wrist_curl|Tekuk pergelangan tangan ke atas|Letakkan lengan bawah di bangku atau paha, telapak menghadap atas;Biarkan beban bergulir ke jari;Tekuk pergelangan ke atas;Turunkan perlahan
reverse_wrist_curl|Tekuk pergelangan, telapak menghadap bawah|Letakkan lengan bawah di bangku, telapak menghadap bawah;Turunkan tangan ke bawah bangku;Angkat punggung tangan ke atas;Turunkan perlahan
dead_hang|Bergantung diam di palang|Pegang palang selebar bahu;Bergantung dengan lengan lurus dan bahu sedikit aktif;Bernapas teratur;Tahan selama waktu target
back_squat|Jongkok dengan barbell di punggung|Letakkan bar di punggung atas lalu angkat dari rak;Berdiri selebar bahu dengan ujung kaki sedikit ke luar;Turun seperti duduk ke belakang dengan dada tegak;Dorong naik dari tengah telapak kaki
front_squat|Jongkok dengan barbell di depan bahu|Letakkan bar di depan bahu dengan siku tinggi;Kencangkan perut dan jongkok lurus ke bawah;Jaga badan tetap tegak;Dorong naik dengan siku tetap tinggi
goblet_squat|Jongkok sambil memegang dumbbell di dada|Pegang satu dumbbell tegak di depan dada;Jongkok di antara kedua lutut;Jaga dada tetap tegak;Berdiri dengan menekan seluruh telapak kaki
heel_goblet_squat|Goblet squat dengan tumit terangkat|Letakkan tumit di plat kecil atau ganjalan;Pegang dumbbell di dada;Jongkok dalam dengan lutut maju ke depan;Berdiri perlahan
smith_squat|Jongkok di mesin Smith|Atur bar setinggi bahu dan masuk ke bawahnya;Letakkan kaki sedikit di depan bar;Jongkok perlahan;Dorong kembali ke atas
hack_squat|Jongkok di mesin miring|Letakkan bahu di bawah bantalan dan kaki di tengah pijakan;Buka pengaman;Turun sampai paha kira-kira sejajar pijakan atau lebih dalam;Dorong kembali tanpa mengunci lutut keras-keras
leg_press|Dorong beban dengan kaki|Duduk dengan kaki selebar bahu di pijakan;Buka pengaman;Turunkan sampai lutut sekitar 90° tanpa punggung bawah terangkat;Dorong kembali tanpa mengunci lutut
single_leg_press|Leg press satu kaki|Letakkan satu kaki di tengah pijakan;Turunkan perlahan;Jaga pinggul tetap menempel di kursi;Dorong kembali ke atas
bw_squat|Jongkok tanpa beban|Berdiri selebar bahu dengan lengan ke depan;Turun seperti duduk ke belakang;Turun sedalam yang nyaman dengan punggung rata;Berdiri kembali
band_squat|Jongkok dengan karet|Injak karet dan pegang ujungnya di bahu;Jongkok dengan dada tegak;Dorong naik melawan karet;Turun perlahan
box_squat|Jongkok sampai menyentuh kotak|Letakkan kotak atau bangku di belakangmu kira-kira setinggi lutut;Jongkok ke belakang sampai menyentuh kotak dengan ringan;Berhenti sebentar tanpa mengendur;Dorong naik
jump_squat|Jongkok lalu lompat|Berdiri selebar bahu;Turun seperempat sampai setengah jongkok;Lompat dengan kuat;Mendarat lembut dan lanjut ke repetisi berikutnya
wall_sit|Duduk bersandar di dinding tanpa kursi|Sandarkan punggung di dinding;Turun sampai lutut sekitar 90°;Tahan posisinya;Bernapas teratur
sissy_squat|Jongkok dengan badan rebah ke belakang|Pegang tumpuan untuk keseimbangan;Naik ke ujung kaki dan rebahkan badan ke belakang;Tekuk lutut ke depan saat turun;Kembali dengan meluruskan lutut
bulgarian_split_squat|Jongkok satu kaki, kaki belakang di bangku|Letakkan kaki belakang di bangku di belakangmu;Pegang dumbbell di samping badan;Turun sampai paha depan kira-kira sejajar lantai;Dorong naik dengan kaki depan
walking_lunge|Melangkah sambil menekuk lutut, dengan dumbbell|Pegang dumbbell di samping badan;Melangkah ke depan dan turunkan lutut belakang ke arah lantai;Dorong dengan kaki depan ke langkah berikutnya;Jaga badan tetap tegak
bw_reverse_lunge|Melangkah mundur sambil menekuk lutut|Berdiri tegak;Melangkah mundur dan turunkan lutut belakang;Jaga lutut depan tetap di atas telapak kaki;Dorong kembali berdiri
db_reverse_lunge|Melangkah mundur dengan dumbbell|Pegang dumbbell di samping badan;Melangkah mundur sambil menekuk lutut;Turun sampai kedua lutut sekitar 90°;Kembali berdiri
step_up|Naik-turun bangku dengan dumbbell|Berdiri menghadap bangku yang kokoh sambil memegang dumbbell;Letakkan satu kaki sepenuhnya di bangku;Dorong naik sampai berdiri di bangku;Turun perlahan
smith_split_squat|Jongkok satu kaki di mesin Smith|Letakkan bar di punggung atas, satu kaki di depan dan satu di belakang;Turunkan lutut belakang ke arah lantai;Jaga badan tetap tegak;Dorong kembali ke atas
leg_ext|Luruskan lutut di mesin|Sejajarkan sendi lutut dengan poros mesin;Letakkan bantalan di atas pergelangan kaki;Luruskan kaki sepenuhnya;Turunkan perlahan
single_leg_ext|Luruskan lutut satu kaki|Atur posisi seperti leg extension;Luruskan satu kaki bergantian;Berhenti sebentar di atas;Turunkan perlahan
lying_leg_curl|Tekuk lutut sambil tengkurap|Tengkurap dengan lutut sedikit di luar bantalan;Letakkan bantalan di atas tumit;Tekuk lutut, bawa tumit ke arah bokong;Turunkan perlahan
seated_leg_curl|Tekuk lutut sambil duduk|Duduk dengan lutut sejajar poros mesin;Kunci bantalan paha;Tekuk kaki ke bawah dan ke belakang;Kembali perlahan
nordic_curl|Turunkan badan ke depan dari posisi berlutut|Berlutut dengan pergelangan kaki tertahan kuat;Jaga pinggul tetap lurus;Turunkan badan ke depan sepelan mungkin;Tahan dengan tangan, lalu dorong kembali
band_leg_curl|Tekuk lutut dengan karet|Pasang karet di bawah dan lingkarkan di pergelangan kaki;Tengkurap;Tekuk lutut, bawa tumit ke arah bokong;Kembali perlahan
db_leg_curl|Tekuk lutut dengan dumbbell|Tengkurap di bangku dengan dumbbell dijepit kedua kaki;Tekuk lutut, bawa tumit ke arah bokong;Jaga pinggul tetap menempel;Turunkan perlahan
hip_thrust|Dorong pinggul ke atas dengan barbell|Duduk dengan punggung atas di bangku dan bar di atas pinggul;Tapakkan kaki supaya tulang kering tegak lurus saat di atas;Dorong pinggul ke atas sampai badan satu garis;Turunkan perlahan
db_hip_thrust|Dorong pinggul ke atas dengan dumbbell|Sandarkan punggung atas di bangku dengan dumbbell di pinggul;Dorong dengan tumit;Kencangkan bokong di atas;Turunkan perlahan
smith_hip_thrust|Dorong pinggul ke atas di mesin Smith|Letakkan bangku di bawah bar Smith;Posisikan bar di atas pinggul dengan bantalan;Dorong pinggul ke atas;Turunkan perlahan
glute_bridge|Angkat pinggul sambil berbaring|Berbaring telentang dengan lutut ditekuk;Tekan tumit untuk mengangkat pinggul;Kencangkan bokong di atas;Turunkan perlahan
single_glute_bridge|Angkat pinggul dengan satu kaki|Berbaring telentang dengan satu kaki menapak;Angkat kaki yang lain;Dorong pinggul ke atas dengan tumit yang menapak;Turunkan perlahan
frog_pump|Angkat pinggul dengan telapak kaki rapat|Berbaring telentang dengan kedua telapak kaki saling menempel;Biarkan lutut terbuka ke luar;Dorong pinggul ke atas;Kencangkan bokong, lalu turunkan
cable_kickback|Tendang ke belakang dengan kabel|Pasang tali pergelangan kaki di katrol bawah;Bungkuk sedikit sambil memegang rangka;Tendang kaki ke belakang dengan mengencangkan bokong;Kembali perlahan
donkey_kick|Angkat kaki ke belakang dari posisi merangkak|Mulai dengan tangan dan lutut di lantai;Jaga lutut tetap ditekuk dan angkat telapak kaki ke arah langit-langit;Kencangkan bokong tanpa melengkungkan punggung;Turunkan perlahan
hip_abduction|Buka paha di mesin|Duduk dengan bantalan di sisi luar lutut;Dorong lutut ke luar;Berhenti sebentar di titik terlebar;Kembali perlahan
hip_adduction|Rapatkan paha di mesin|Duduk dengan bantalan di sisi dalam lutut;Rapatkan kedua kaki;Berhenti sebentar;Kembali perlahan
band_walk|Jalan menyamping dengan karet|Pasang karet kecil di atas lutut atau di pergelangan kaki;Turun ke posisi setengah jongkok;Melangkah ke samping dengan karet tetap kencang;Jaga ujung kaki menghadap depan
sumo_squat|Jongkok kaki lebar dengan dumbbell|Buka kaki lebar dengan ujung kaki mengarah ke luar;Pegang satu dumbbell di antara kaki;Jongkok dengan dada tegak;Berdiri dengan mengencangkan bokong
standing_calf|Jinjit berdiri di mesin betis|Letakkan bahu di bawah bantalan dan ujung telapak kaki di pijakan;Turunkan tumit sampai meregang penuh;Jinjit setinggi mungkin;Berhenti sebentar, lalu turunkan perlahan
seated_calf|Jinjit sambil duduk|Duduk dengan bantalan di paha bagian bawah;Turunkan tumit sampai terasa regangan;Jinjit ke ujung kaki;Berhenti sebentar, lalu turunkan perlahan
smith_calf|Jinjit di mesin Smith|Berdiri di plat atau pijakan di bawah bar Smith;Turunkan tumit;Jinjit ke ujung kaki;Berhenti sebentar di atas
db_calf|Jinjit satu kaki dengan dumbbell|Pegang dumbbell dan berdiri dengan satu kaki di pijakan;Turunkan tumit;Jinjit sepenuhnya;Berhenti sebentar, lalu ulangi
leg_press_calf|Dorong dengan ujung kaki di leg press|Letakkan ujung telapak kaki di tepi bawah pijakan;Jaga lutut hampir lurus;Dorong dengan ujung kaki;Turunkan perlahan
bw_calf|Jinjit tanpa beban|Berdiri di tepi pijakan;Turunkan tumit melewati pijakan;Jinjit ke ujung kaki;Berhenti sebentar di atas
crunch|Angkat bahu dari lantai|Berbaring telentang dengan lutut ditekuk;Gulung rusuk ke arah pinggul;Angkat tulang belikat dari lantai;Turunkan perlahan
cable_crunch|Tekuk perut dengan kabel sambil berlutut|Berlutut menghadap katrol atas, pegang tali di samping kepala;Gulung tulang belakang, bawa siku ke arah lutut;Jaga pinggul tetap diam;Kembali perlahan
hanging_leg_raise|Angkat kaki sambil bergantung|Bergantung di palang dengan lengan lurus;Angkat kaki dengan menggulung panggul ke atas;Jangan mengayun;Turunkan perlahan
hanging_knee_raise|Angkat lutut sambil bergantung|Bergantung di palang;Bawa lutut ke arah dada;Gulung panggul ke atas saat di puncak;Turunkan perlahan
lying_leg_raise|Angkat kaki sambil berbaring|Berbaring dengan tangan di bawah pinggul;Angkat kaki lurus sampai tegak;Jaga punggung bawah menempel di lantai;Turunkan perlahan tanpa menyentuh lantai
reverse_crunch|Angkat pinggul ke arah dada|Berbaring telentang dengan lutut ditekuk 90°;Gulung pinggul dari lantai ke arah dada;Jangan mengayun;Turunkan perlahan
bicycle_crunch|Crunch menyilang seperti mengayuh|Berbaring telentang dengan tangan ringan di belakang kepala;Tarik satu lutut sambil memutar bahu seberang ke arahnya;Bergantian sisi;Bergerak dengan terkendali
decline_situp|Sit-up di bangku menurun|Kaitkan kaki di bangku menurun;Naik sampai badan tegak;Turunkan perlahan;Pegang plat kalau butuh beban tambahan
v_up|Angkat kaki dan badan bersamaan|Berbaring dengan lengan di atas kepala;Angkat kaki dan badan bersamaan sampai menyentuh ujung kaki;Jaga keseimbangan sebentar;Turunkan perlahan
flutter_kick|Kibaskan kaki naik-turun sambil berbaring|Berbaring telentang dengan kaki lurus dan sedikit terangkat;Gerakkan kaki naik-turun dengan ayunan kecil;Jaga punggung bawah menempel di lantai;Bernapas teratur
plank|Tahan badan lurus di atas lengan bawah|Bertumpu pada lengan bawah dan ujung kaki;Jaga garis lurus dari kepala sampai tumit;Kencangkan perut dan bokong;Bernapas teratur
side_plank|Plank menyamping|Berbaring menyamping dan bertumpu pada lengan bawah;Angkat pinggul sampai badan satu garis lurus;Tahan tanpa menurunkan pinggul;Ganti sisi
dead_bug|Turunkan lengan dan kaki berlawanan|Berbaring telentang dengan lengan ke atas dan lutut 90°;Turunkan lengan dan kaki yang berlawanan ke arah lantai;Jaga punggung bawah menempel di lantai;Kembali dan bergantian
bird_dog|Luruskan lengan dan kaki berlawanan|Mulai dengan tangan dan lutut di lantai;Luruskan lengan dan kaki yang berlawanan;Jaga pinggul tetap rata;Kembali dan bergantian
hollow_hold|Tahan badan melengkung seperti perahu|Berbaring telentang, lalu angkat bahu dan kaki;Tekan punggung bawah ke lantai;Luruskan lengan melewati kepala;Tahan sambil bernapas
ab_wheel|Gulirkan roda perut ke depan|Berlutut dengan roda di bawah bahu;Gulirkan ke depan dengan perut tetap kencang;Maju hanya sejauh punggung tidak melengkung;Tarik kembali ke awal
cable_pallof|Tahan putaran badan dengan kabel|Berdiri menyamping dari katrol setinggi dada;Pegang gagang di dada;Dorong lurus ke depan sambil menahan putaran;Kembali ke dada
band_pallof|Tahan putaran badan dengan karet|Pasang karet setinggi dada dan berdiri menyamping;Dorong karet lurus ke depan;Tahan supaya badan tidak berputar;Kembali perlahan
woodchopper|Tarik kabel menyilang seperti menebang|Atur katrol di atas dan berdiri menyamping;Tarik gagang menyilang ke bawah melewati badan;Putar dari pinggul dan badan;Kembali perlahan
russian_twist|Putar badan kiri-kanan sambil duduk|Duduk condong ke belakang dengan kaki terangkat atau di lantai;Putar badan ke kiri dan kanan;Sentuhkan tangan atau beban di samping pinggul;Jaga dada tetap tegak
mountain_climber|Lari di tempat dari posisi plank|Mulai dari posisi plank tinggi;Tarik satu lutut ke arah dada;Ganti kaki dengan cepat;Jaga pinggul tetap rendah
treadmill_walk|Jalan menanjak di treadmill|Atur kemiringan yang masih bisa kamu jalani dengan cepat;Jalan tanpa berpegangan;Jaga badan tetap tegak;Atur kecepatan supaya kamu masih bisa mengobrol
treadmill_run|Lari di treadmill|Pemanasan dengan jalan beberapa menit;Lari dengan kecepatan stabil;Mendarat lembut di bawah pinggul;Akhiri dengan jalan santai
bike|Sepeda statis|Atur sadel supaya lutut sedikit menekuk di posisi bawah;Kayuh dengan irama stabil;Atur hambatan sesuai target usaha;Jaga badan atas tetap rileks
bike_intervals|Sepeda cepat-lambat bergantian|Pemanasan beberapa menit;Kayuh sekuatnya selama 20-30 detik;Kayuh santai selama 60-90 detik;Ulangi sesuai jumlah ronde
rower|Mesin dayung|Dorong dengan kaki lebih dulu;Lalu condong sedikit ke belakang dan tarik gagang ke rusuk;Kembalikan lengan, badan, lalu kaki;Jaga irama tetap stabil
elliptical|Mesin langkah elips|Naik dan pegang gagang dengan ringan;Bergerak dengan langkah halus;Atur hambatan sesuai usaha;Jaga badan tetap tegak
stair_climber|Mesin tangga|Naik ke mesin dan mulai pelan;Injak setiap anak tangga dengan seluruh telapak kaki;Jangan bertumpu berat di pegangan;Jaga kecepatan tetap stabil
assault_bike|Sprint di sepeda angin|Dorong dan tarik gagang sambil mengayuh;Sprint selama waktu kerja;Pulihkan dengan kecepatan santai;Ulangi
jump_rope|Lompat tali|Pegang gagang setinggi pinggul;Putar tali dengan pergelangan tangan;Lompat kecil dan ringan;Jaga irama tetap stabil
burpee|Jongkok, plank, lalu lompat|Jongkok dan letakkan tangan di lantai;Lompatkan kaki ke belakang ke posisi plank;Lompatkan kaki kembali ke depan;Berdiri dan lompat dengan lengan di atas kepala
jumping_jack|Lompat buka-tutup|Berdiri dengan kaki rapat;Lompat membuka kaki sambil mengangkat lengan ke atas kepala;Lompat kembali ke posisi awal;Jaga irama tetap stabil
high_knees|Lari di tempat dengan lutut tinggi|Lari di tempat;Angkat lutut sampai setinggi pinggul;Ayunkan lengan;Mendarat dengan ringan
kb_goblet_squat|Jongkok sambil memegang kettlebell di dada|Pegang sisi gagang kettlebell di depan dada;Jongkok di antara kedua lutut;Jaga dada tetap tegak;Dorong naik dengan seluruh telapak kaki
kb_rdl|Romanian deadlift dengan kettlebell|Pegang kettlebell di depan paha;Dorong pinggul ke belakang, jaga beban tetap dekat;Turunkan sampai paha belakang meregang;Berdiri dengan mengencangkan bokong
kb_press|Dorong kettlebell ke atas kepala|Angkat kettlebell ke posisi depan bahu;Kencangkan perut dan dorong ke atas kepala;Akhiri dengan lengan atas di samping telinga;Turunkan kembali ke depan bahu
kb_row|Tarik kettlebell satu tangan|Tumpukan satu tangan di bangku;Tarik kettlebell ke arah pinggul;Kencangkan tulang belikat;Turunkan sampai meregang
landmine_row|Tarik ujung barbell satu tangan|Berdiri di samping barbell landmine, satu kaki di depan;Pegang ujung bar dengan satu tangan;Tarik siku ke belakang;Turunkan perlahan
db_squeeze_press|Dorong dumbbell sambil dirapatkan|Tekan kedua dumbbell rapat-rapat di atas dada;Turunkan ke dada sambil tetap dirapatkan;Dorong kembali ke atas;Tetap tekan sepanjang gerakan
svend_press|Jepit plat dan dorong ke depan|Jepit satu atau dua plat di antara telapak tangan di dada;Dorong lurus ke depan;Tetap jepit platnya;Kembali ke dada
cable_y_raise|Angkat kabel membentuk huruf Y|Silangkan kabel dari dua katrol bawah;Angkat tangan ke atas dan ke luar membentuk huruf Y;Berhenti sedikit di atas bahu;Turunkan perlahan
db_y_raise|Angkat dumbbell membentuk huruf Y|Tengkurap di bangku miring;Angkat dumbbell ringan ke atas dan ke luar membentuk huruf Y;Berhenti sebentar dengan jempol ke atas;Turunkan perlahan
rear_delt_row|Tarik dumbbell dengan siku lebar|Bertumpu di bangku;Tarik dumbbell dengan siku melebar;Tarik ke arah dada atas;Turunkan perlahan
cable_lateral_y|Tarik tali ke wajah dengan siku lebar|Pasang tali setinggi dada;Tarik ke arah wajah dengan siku melebar;Kencangkan bahu belakang;Kembali perlahan
pullup_wide|Pull-up pegangan lebar|Pegang lebih lebar dari bahu;Tarik dada ke arah palang;Jaga badan tetap diam;Turun sampai lengan lurus
machine_pullover|Ayun tali ke paha sambil berlutut|Berlutut menghadap katrol atas sambil memegang tali;Ayun lengan ke bawah ke arah paha, hampir lurus;Kencangkan otot sayap (lats);Kembali perlahan
smith_close_bench|Bench press sempit di mesin Smith|Pegang bar Smith selebar bahu;Turunkan ke dada bagian bawah dengan siku dekat badan;Dorong sampai lengan lurus;Kaitkan lagi dengan memutar bar
db_close_press|Dorong dumbbell yang dirapatkan|Rapatkan dumbbell dengan telapak saling berhadapan;Turunkan ke dada dengan siku dekat badan;Dorong kembali ke atas;Jaga dumbbell tetap bersentuhan
cable_hip_abduction|Angkat kaki ke samping dengan kabel|Pasang tali pergelangan di katrol bawah, pada kaki sisi luar;Berdiri tegak sambil memegang rangka;Angkat kaki ke samping;Kembali perlahan
kb_swing_one|Ayun kettlebell satu tangan|Ayun kettlebell ke belakang dengan satu tangan;Hentakkan pinggul ke depan;Biarkan beban melayang setinggi dada;Jaga bahu tetap stabil
walking_lunge_bw|Melangkah sambil menekuk lutut, tanpa beban|Berdiri tegak;Melangkah ke depan sambil menekuk lutut;Turunkan lutut belakang ke arah lantai;Dorong ke depan ke langkah berikutnya
lateral_lunge|Melangkah ke samping dengan dumbbell|Pegang dumbbell di dada;Melangkah lebar ke satu sisi dan duduk ke pinggul itu;Jaga kaki yang lain tetap lurus;Dorong kembali ke posisi awal
cossack_squat|Jongkok ke samping dengan kaki sangat lebar|Buka kaki sangat lebar;Pindahkan berat ke satu sisi dan jongkok dalam di kaki itu;Jaga kaki lain tetap lurus dengan ujung kaki ke atas;Pindah ke sisi satunya
copenhagen_plank|Plank menyamping dengan kaki di bangku|Berbaring menyamping dengan kaki atas di bangku;Angkat pinggul sampai badan satu garis lurus;Tahan;Ganti sisi
`;
export const EX_ID = Object.fromEntries(RAW.trim().split('\n').map(l => { const [id, name, steps] = l.split('|'); return [id, { name, steps: steps.split(';') }]; }));

// Breathing, common mistakes and safety per movement pattern: js/data/exercises.js PATTERNS in Indonesian, in the same order.
export const PATTERN_ID = {
  h_push: ['Dorong mendatar', 'Tarik napas dan kencangkan perut saat turun; buang napas saat mendorong bagian terberat.', ['Siku terbuka lurus ke samping 90°', 'Memantulkan beban dari dada', 'Pinggul terangkat atau punggung atas mengendur'], ['Pakai pendamping atau pengaman untuk set barbell berat', 'Berhenti kalau bahu terasa nyeri tajam']],
  close_push: ['Dorong pegangan sempit', 'Tarik napas saat turun; buang napas saat mendorong.', ['Pegangan terlalu sempit sehingga pergelangan tertekan', 'Siku melebar ke luar'], ['Jaga pergelangan tangan tepat di atas siku', 'Pakai pengaman kalau memakai barbell']],
  incline_push: ['Dorong miring', 'Tarik napas saat turun; buang napas saat mendorong.', ['Bangku terlalu tegak sehingga jadi latihan bahu', 'Punggung terlalu melengkung dari bangku'], ['Jaga tempo tetap terkendali', 'Pakai pendamping untuk set berat']],
  v_push: ['Dorong ke atas', 'Tarik napas dalam dan kencangkan perut sebelum tiap repetisi; buang napas menjelang posisi atas.', ['Badan terlalu condong ke belakang', 'Rusuk terbuka dan punggung bawah melengkung', 'Gerakan tidak penuh'], ['Kencangkan perut dan bokong', 'Hindari kalau gerakan di atas kepala terasa sakit']],
  fly: ['Buka-tutup dada', 'Tarik napas saat meregang; buang napas saat merapatkan lengan.', ['Menekuk siku sehingga jadi gerakan mendorong', 'Terlalu berat dan hilang kendali saat meregang'], ['Regangkan sebatas yang nyaman', 'Jaga tempo terkendali di posisi bawah']],
  dip: ['Dip', 'Tarik napas saat turun; buang napas saat mendorong naik.', ['Turun terlalu dalam untuk kelenturan bahumu', 'Bahu terangkat ke telinga'], ['Berhenti di kedalaman yang nyaman', 'Lewati kalau bahu depan sakit']],
  h_pull: ['Tarik mendatar', 'Buang napas saat menarik; tarik napas saat menurunkan.', ['Menyentak badan untuk mengangkat', 'Punggung bawah membulat', 'Gerakan dipotong pendek'], ['Jaga tulang belakang tetap lurus', 'Kurangi beban kalau punggung bawah yang bekerja']],
  v_pull: ['Tarik dari atas', 'Buang napas saat menarik; tarik napas saat kembali.', ['Menarik hanya dengan lengan', 'Mengayun badan', 'Tidak meregang penuh di atas'], ['Turunkan dengan terkendali', 'Hindari menarik ke belakang leher']],
  pullover: ['Pullover', 'Tarik napas saat lengan ke atas kepala; buang napas saat menarik.', ['Siku terlalu banyak menekuk', 'Punggung bawah melengkung'], ['Bergerak hanya sejauh bahu tidak sakit']],
  shrug: ['Angkat bahu', 'Buang napas saat mengangkat bahu; tarik napas saat turun.', ['Memutar bahu', 'Gerakan terlalu pendek'], ['Jaga leher tetap lurus']],
  rear_delt: ['Bahu belakang', 'Buang napas saat menarik ke belakang; tarik napas saat kembali.', ['Beban terlalu berat lalu mengayun', 'Bahu terangkat'], ['Pakai beban ringan dan terkendali']],
  lateral: ['Angkat ke samping', 'Buang napas saat mengangkat; tarik napas saat turun.', ['Mengayun beban ke atas', 'Bahu terangkat ke telinga', 'Mengangkat jauh di atas bahu'], ['Pakai beban ringan dengan teknik rapi']],
  upright: ['Tarik tegak', 'Buang napas saat menarik; tarik napas saat turun.', ['Menarik terlalu tinggi', 'Pegangan terlalu sempit sehingga bahu tidak nyaman'], ['Berhenti setinggi dada bagian bawah', 'Lewati kalau bahu terasa terjepit']],
  front_raise: ['Angkat ke depan', 'Buang napas saat mengangkat; tarik napas saat turun.', ['Mengayun badan', 'Mengangkat terlalu tinggi'], ['Pakai beban ringan']],
  curl: ['Tekuk siku', 'Buang napas saat mengangkat; tarik napas saat turun.', ['Mengayun badan', 'Siku bergerak ke depan', 'Menjatuhkan beban dengan cepat'], ['Jaga pergelangan tangan tetap lurus', 'Turunkan perlahan untuk melindungi siku']],
  tri_ext: ['Luruskan siku', 'Buang napas saat meluruskan; tarik napas saat menekuk.', ['Siku bergeser ke mana-mana', 'Memakai bahu untuk menggerakkan beban'], ['Panaskan siku dulu', 'Hindari beban berat mendadak']],
  forearm: ['Lengan bawah / genggaman', 'Bernapas teratur sepanjang gerakan.', ['Beban terlalu berat dengan gerakan pendek'], ['Berhenti kalau pergelangan tangan sakit']],
  squat: ['Jongkok', 'Tarik napas dalam dan kencangkan perut di atas, tahan saat turun, buang napas setelah titik terberat.', ['Lutut masuk ke dalam', 'Tumit terangkat', 'Punggung bawah membulat di posisi bawah'], ['Pakai pengaman atau pendamping untuk squat barbell', 'Turun sebatas yang bisa kamu kendalikan']],
  lunge: ['Lunge / jongkok satu kaki', 'Tarik napas saat turun; buang napas saat naik.', ['Lutut depan masuk ke dalam', 'Langkah terlalu pendek', 'Badan terlalu condong ke depan'], ['Pegang tumpuan kalau perlu keseimbangan', 'Mulai dengan ringan']],
  hinge: ['Bungkuk dari pinggul', 'Kencangkan perut sebelum tiap repetisi; buang napas di atas.', ['Punggung membulat', 'Bar menjauh dari kaki', 'Jongkok, bukan membungkuk dari pinggul'], ['Jaga tulang belakang tetap lurus', 'Kurangi beban kalau punggung bawah lelah duluan']],
  core_ext: ['Punggung bawah', 'Bernapas teratur; buang napas saat naik.', ['Punggung bawah melengkung berlebihan'], ['Bergerak pelan dan tanpa rasa sakit']],
  leg_ext: ['Luruskan lutut', 'Buang napas saat meluruskan; tarik napas saat turun.', ['Mengayun beban', 'Pinggul terangkat dari kursi'], ['Hindari kalau lutut sedang sakit', 'Turunkan dengan terkendali']],
  leg_curl: ['Tekuk lutut', 'Buang napas saat menekuk; tarik napas saat kembali.', ['Pinggul terangkat', 'Memakai ayunan'], ['Turunkan dengan terkendali', 'Panaskan paha belakang dulu']],
  hip_thrust: ['Dorong pinggul', 'Buang napas saat naik; tarik napas saat turun.', ['Punggung bawah terlalu melengkung di atas', 'Kaki terlalu maju atau terlalu mundur'], ['Beri bantalan pada bar', 'Jaga rusuk tetap turun di posisi atas']],
  kickback: ['Tendang ke belakang', 'Buang napas saat menendang ke belakang.', ['Punggung bawah melengkung'], ['Lakukan dengan pelan']],
  abduction: ['Buka paha', 'Buang napas saat mendorong ke luar.', ['Memakai ayunan'], ['Bergerak sebatas yang nyaman']],
  adduction: ['Rapatkan paha', 'Buang napas saat merapatkan.', ['Membiarkan beban terbanting'], ['Mulai ringan untuk melindungi selangkangan']],
  calf: ['Jinjit', 'Bernapas teratur; buang napas saat naik.', ['Memantul di bawah', 'Gerakan terlalu pendek'], ['Berhenti sebentar saat meregang', 'Tambah beban sedikit demi sedikit']],
  core_flex: ['Tekuk perut', 'Buang napas saat naik; tarik napas saat turun.', ['Menarik leher', 'Hanya memakai otot pinggul'], ['Berhenti kalau punggung bawah sakit']],
  core_anti: ['Stabilitas perut', 'Bernapas teratur tanpa mengendurkan perut.', ['Pinggul turun atau terlalu naik', 'Menahan napas'], ['Berhenti saat posisi mulai rusak']],
  core_rot: ['Putar badan', 'Buang napas saat bagian terberat.', ['Hanya memutar punggung bawah', 'Bergerak terlalu cepat'], ['Jaga gerakan tetap terkendali']],
  carry: ['Jalan membawa beban', 'Napas pendek dan teratur dengan perut tetap kencang.', ['Miring ke satu sisi', 'Bahu terangkat'], ['Pastikan jalurnya kosong', 'Letakkan beban dengan menekuk pinggul']],
  cardio: ['Mesin kardio', 'Bernapas berirama; di usaha sedang kamu masih bisa bicara dengan kalimat pendek.', ['Bertumpu berat di pegangan', 'Mulai terlalu cepat'], ['Mulai dan akhiri secara bertahap', 'Berhenti kalau pusing atau dada sakit']],
  cardio_bw: ['Kardio tanpa alat', 'Bernapas berirama.', ['Mendarat dengan keras', 'Teknik berantakan saat lelah'], ['Pakai alas yang empuk', 'Kurangi intensitas kalau sendi sakit']],
};

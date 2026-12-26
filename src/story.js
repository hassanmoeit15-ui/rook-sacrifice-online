// ---------- opening and ending scenes ----------
let cine = null;
function cineSet(kind) {
  const set = new THREE.Group(); set.position.set(-60, 0, 0); scene.add(set);
  const wallM = new THREE.MeshPhongMaterial({ map: wallTex }), floorM = new THREE.MeshPhongMaterial({ map: woodTex });
  set.add(box(8, 0.1, 10, floorM, 0, -0.05, 0), box(8, 4, 0.1, wallM, 0, 2, -4), box(0.1, 4, 10, wallM, -4, 2, 0), box(0.1, 4, 10, wallM, 4, 2, 0));
  const light = new THREE.PointLight(0x8899cc, 0.5, 14); light.position.set(1, 3, 1); set.add(light);
  const u = { set, light };
  // the streaming desk
  const dark = mat(0x151214);
  set.add(box(2.2, 0.08, 0.9, new THREE.MeshPhongMaterial({ map: woodTex }), 0, 0.8, -2.2), box(0.09, 0.8, 0.8, dark, -1, 0.4, -2.2), box(0.09, 0.8, 0.8, dark, 1, 0.4, -2.2));
  set.add(box(1.04, 0.64, 0.06, dark, 0, 1.3, -2.45), box(0.1, 0.2, 0.1, dark, 0, 0.93, -2.45));
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 152;
  const screenTex = new THREE.CanvasTexture(cv);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.57), new THREE.MeshBasicMaterial({ map: screenTex, fog: false })); scr.position.set(0, 1.3, -2.415); set.add(scr);
  u.paint = (bg, fg, a, b) => { const c = cv.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, 256, 152); c.fillStyle = fg; c.textAlign = 'center'; c.font = 'bold 30px sans-serif'; c.fillText(tr(a), 128, 70); c.font = '18px sans-serif'; c.fillText(tr(b), 128, 108); screenTex.needsUpdate = true; };
  u.glow = new THREE.PointLight(0x6688ff, 0.9, 5); u.glow.position.set(0, 1.4, -1.9); set.add(u.glow);
  for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) set.add(box(0.09, 0.012, 0.09, mat((x + z) % 2 ? 0x6b4a30 : 0xc9b48c), -0.78 + x * 0.09, 0.846, -2.3 + z * 0.09));
  const rook = makeRook(0xffd54a, 0x553300); rook.scale.setScalar(0.3); rook.position.set(-0.6, 0.85, -2.04); set.add(rook);
  const mic = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), dark); mic.position.set(0.7, 1.2, -2.1); set.add(mic, box(0.025, 0.35, 0.025, dark, 0.7, 0.98, -2.1));
  u.monster = makeCaster(); u.monster.position.set(1.8, 0, -3.4); u.monster.rotation.y = -0.45; u.monster.visible = false; set.add(u.monster);
  if (kind === 'out') {
    u.door = box(1.6, 3, 0.05, new THREE.MeshBasicMaterial({ color: 0xffe6b8, fog: false }), 0, 1.5, 5); set.add(u.door);
    u.dawn = new THREE.PointLight(0xffcc88, 0, 14); u.dawn.position.set(0, 2, 4); set.add(u.dawn);
  }
  return u;
}
const look3 = (px, py, pz, tx, ty, tz) => { camera.position.set(px - 60, py, pz); camera.lookAt(tx - 60, ty, tz); };
const mix = (a, b, k) => a + (b - a) * k;
// each shot: [seconds, caption, what happens on start, camera per frame (k goes 0..1)]
const INTRO = [
  [5, '3:00 AM. The last stream of the night.', s => { s.paint('#123', '#9cf', 'LIVE', 'Waiting for an opponent...'); }, k => look3(mix(2.6, 1, k), mix(2.4, 1.6, k), mix(2.5, 0.4, k), 0, 1.1, -2.3)],
  [5, 'A guest sends a challenge. No name. No rating.', s => { s.paint('#111', '#fff', '?????', 'wants to play'); play('paper', 0.6); }, k => look3(0, 1.45, mix(0, -1, k), 0, 1.28, -2.4)],
  [5, 'He offered his rook. It was the worst move of his life.', s => { s.paint('#300', '#f66', 'YOUR MOVE', 'now it is my turn to look'); s.glow.color.set(0xff2010); play('growl', 0.6); }, k => look3(mix(-1.2, -0.9, k), 1.25, mix(-1, -1.4, k), -0.5, 0.95, -2.1)],
  [5, 'The stream never ended.', s => { s.monster.visible = true; play('scream', 0.8); }, k => look3(mix(-0.6, 0.6, k), 1.6, mix(0.6, -0.8, k), 1.5, mix(1.8, 2.4, k), -3.4)]
];
const OUTRO = [
  [5, 'The last lock opens. Morning light.', s => { s.paint('#000', '#444', 'OFFLINE', ''); s.glow.intensity = 0; s.dawn.intensity = 1.6; s.door.visible = true; play('creak', 0.8); }, k => look3(0, 1.65, mix(-0.5, 2.8, k), 0, 1.5, 5)],
  [5, 'Behind you, the stream ends for the first time.', s => { s.door.visible = false; }, k => look3(mix(1.5, 0.3, k), 1.6, mix(1, -0.6, k), 0, 1.2, -2.4)],
  [4, '', s => { s.paint('#200', '#f55', 'ONE MORE GAME?', 'Y / Y'); s.glow.intensity = 1.2; s.glow.color.set(0xff2010); s.dawn.intensity = 0.2; play('laugh', 0.9); }, k => look3(0, 1.32, mix(-1.2, -1.75, k), 0, 1.3, -2.4)]
];
function playCine(kind, done) {
  audioInit(); closePuzzle(); state = 'cine'; hudVisible(false); show(null); clearInput();
  if (document.pointerLockElement) document.exitPointerLock();
  cine = { shots: kind === 'out' ? OUTRO : INTRO, i: -1, t: 0, set: cineSet(kind), done };
  $('cine').style.display = 'block';
  nextShot();
}
function nextShot() {
  if (++cine.i >= cine.shots.length) return endCine();
  const [, caption, start] = cine.shots[cine.i];
  cine.t = 0; $('caption').textContent = caption; start(cine.set);
}
function endCine() {
  if (!cine) return;
  const done = cine.done; scene.remove(cine.set.set);
  cine.set.set.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  cine = null; $('cine').style.display = 'none'; done();
}
function updateCine(dt) {
  const [len, , , cam] = cine.shots[cine.i];
  cine.t += dt;
  const k = Math.min(1, cine.t / len);
  cam(k * k * (3 - 2 * k));
  const m = cine.set.monster;
  if (m.visible) { m.userData.jaw.scale.y = 1.4 + Math.sin(cine.t * 9) * 0.6; m.userData.fingers.forEach((f, i) => f.rotation.x = Math.sin(cine.t * 8 + i) * 0.4); }
  if (cine.t >= len) nextShot();
}

// ---------- Arabic ----------
const AR = {
  'Find the cursed score sheets on three floors and solve each chess lock.': 'ابحث عن أوراق المباراة الملعونة في ثلاثة طوابق وحل قفل الشطرنج في كل منها.', 'He cannot resist a free rook.': 'لا يستطيع مقاومة رخ مجاني.', 'Enter the Studio': 'ادخل الاستوديو',
  'Sound: On': 'الصوت: يعمل', 'Sound: Off': 'الصوت: متوقف', 'Move Buttons': 'تحريك الأزرار', 'Drag any button where you like.': 'اسحب أي زر إلى المكان الذي تريده.', 'Reset': 'استعادة', 'Done': 'تم', 'mute': 'كتم',
  "Survival": "البقاء", "Play Chess": "العب شطرنج", "Piece skin": "شكل القطع", "Gold": "ذهبي", "Bone": "عظمي", "Blood": "دموي", "Ghost": "شبحي", "map": "خريطة", "Level": "المستوى", "Your color": "لونك", "White": "أبيض", "Black": "أسود", "New Match": "مباراة جديدة", "Your turn.": "دورك.", "He is thinking...": "إنه يفكر...", "CHECK!": "كش ملك!", "Checkmate. You win!": "كش مات. لقد فزت!", "Checkmate. He wins.": "كش مات. لقد فاز.", "Stalemate. A draw.": "تعادل: لا نقلات متاحة.", "Fifty moves. A draw.": "تعادل: خمسون نقلة.", "Not enough pieces. A draw.": "تعادل: القطع لا تكفي.", "Three repeats. A draw.": "تعادل بالتكرار.", "Sit down. One game.": "اجلس. مباراة واحدة.", "You gave me a rook?": "أهديتني رخا؟", "I saw that.": "رأيت ذلك.", "Your king is shaking.": "ملكك يرتجف.", "Interesting... very interesting.": "مثير... مثير جدا.", "The stream is watching you.": "المشاهدون يراقبونك.", "No. That was not in the script.": "لا. لم يكن هذا في الخطة.", "Stay with me forever.": "ابق معي للأبد.", "Stream Slayer": "قاهر البث", "Beat The Caster at chess": "اهزم المذيع في الشطرنج", "Survivor": "الناجي", "Reach wave 3 in Survival": "صل للموجة 3 في طور البقاء", "Take the map": "خذ الخريطة", "You found a map. It drains the battery.": "وجدت خريطة. إنها تستهلك البطارية.", "The battery is too low for the map.": "البطارية أضعف من تشغيل الخريطة.", "Something else is down here. It only moves when you do not look.": "شيء آخر هنا. لا يتحرك إلا وأنت لا تنظر إليه.", "The pawn got you.": "أمسك بك البيدق.", "Survive. The sheets keep coming.": "اصمد. الأوراق لا تنتهي.", "Run saved.": "تم الحفظ.",
  'Midnight Stream': 'بث منتصف الليل', 'ROOK SACRIFICE': 'تضحية الرخ', 'Continue': 'متابعة', 'New Game': 'لعبة جديدة', 'Daily Maze': 'متاهة اليوم', 'Tutorial': 'التدريب', 'Trophies': 'الجوائز', 'How to Play': 'طريقة اللعب', 'Settings': 'الإعدادات', 'Back': 'رجوع',
  'Paused': 'إيقاف مؤقت', 'Resume': 'استئناف', 'Skip Tutorial': 'تخطي التدريب', 'Restart': 'إعادة', 'Main Menu': 'القائمة الرئيسية', 'Play Again': 'العب مجددا', 'Retry Floor': 'أعد الطابق', 'Stop the tape': 'أوقف الشريط', 'Back away': 'تراجع', 'Skip': 'تخطي',
  'Difficulty': 'الصعوبة', 'Easy': 'سهل', 'Normal': 'عادي', 'Nightmare': 'كابوس', 'Graphics': 'الرسوميات', 'Low': 'منخفض', 'Medium': 'متوسط', 'High': 'عالي', 'Volume': 'الصوت', 'Music': 'الموسيقى', 'Brightness': 'السطوع', 'Look speed': 'سرعة النظر', 'Invert look': 'عكس النظر', 'Off': 'إيقاف', 'On': 'تشغيل', 'Button size': 'حجم الأزرار', 'Button opacity': 'شفافية الأزرار', 'Controls': 'التحكم', 'Right hand': 'اليد اليمنى', 'Left hand': 'اليد اليسرى', 'Flicker effects': 'الوميض', 'Calm': 'هادئ', 'Intense': 'قوي', 'Vibration': 'الاهتزاز', 'Show FPS': 'عرض الإطارات', 'Language': 'اللغة / Language',
  'Goal': 'الهدف', 'Mobile': 'الهاتف', 'PC': 'الكمبيوتر', 'Pieces': 'القطع', 'Hiding': 'الاختباء', 'Careful': 'احذر',
  'Find the sheets on the floor, then solve the lock at the exit. A red ?? is a fake.': 'ابحث عن الأوراق على الأرض ثم حل قفل المخرج. العلامة الحمراء ?? تعني ورقة مزيفة.',
  'Left stick moves. Drag the right side to look.': 'العصا اليسرى للحركة. اسحب الجانب الأيمن للنظر.',
  'WASD, mouse, Shift run, E use, F light, P pause.': 'WASD للحركة، الفأرة للنظر، Shift للجري، E للاستخدام، F للمصباح، P للإيقاف.',
  'R throws, Q or 1-4 swaps. Rook lures, knight flies over walls, bishop lights, queen stuns.': 'R للرمي وQ أو 1-4 للتبديل. الرخ يستدرجه، الحصان يقفز فوق الجدران، الفيل يضيء، الوزير يشله.',
  'If he saw you get in, you are caught. Hold SPACE or HOLD when he is near.': 'إذا رآك تدخل الخزانة أمسك بك. احبس أنفاسك بالمسافة أو زر النفس عندما يقترب.',
  'Running is loud. Batteries run out. The lock does not pause the game.': 'الجري يصدر ضجيجا. البطارية تنفد. القفل لا يوقف اللعبة.',
  'Locksmith': 'فاتح الأقفال', 'Solve an exit lock': 'حل قفل مخرج', 'Fooled': 'مخدوع', 'Take a fake score sheet': 'خذ ورقة مزيفة', 'Royal Sacrifice': 'تضحية ملكية', 'Give up your queen': 'ضح بوزيرك', 'Archivist': 'أمين الأرشيف', 'Play all three tapes': 'شغل الأشرطة الثلاثة', 'Escaped': 'الهارب', 'Get out of all three floors': 'اخرج من الطوابق الثلاثة', 'Brilliant !!': 'عبقرية !!', 'Escape without any sacrifice': 'اهرب دون أي تضحية',
  'use': 'استخدم', 'run': 'اجر', 'rook': 'رخ', 'knight': 'حصان', 'bishop': 'فيل', 'queen': 'وزير', 'light': 'ضوء', 'hold': 'نفس', 'swap': 'بدل', 'Battery': 'البطارية', 'Stamina': 'الطاقة',
  'Floor 1: The Studio': 'الطابق 1: الاستوديو', 'Floor 2: Tournament Hall': 'الطابق 2: قاعة البطولة', 'Floor 3: The Basement Board': 'الطابق 3: رقعة القبو',
  'Learn his habits before he learns yours.': 'تعلم عاداته قبل أن يتعلم عاداتك.', 'Silence rule: he hears you run from ANYWHERE.': 'قانون الصمت: يسمع جريك من أي مكان.', 'No lamps. Only your flashlight.': 'لا مصابيح. مصباحك فقط.',
  'Leave locker': 'اخرج من الخزانة', 'Hide in locker': 'اختبئ في الخزانة', 'Take score sheet': 'خذ الورقة', 'Take battery': 'خذ البطارية', 'Play tape': 'شغل الشريط', 'Door is opening': 'الباب يفتح', 'Solve the lock': 'حل القفل', 'Finish the tutorial first': 'أنه التدريب أولا',
  'Battery +60%': 'البطارية +60%', 'Get to the EXIT and solve the lock.': 'اذهب إلى المخرج وحل القفل.', 'A FAKE! It screams. He knows where you are.': 'ورقة مزيفة! إنها تصرخ. إنه يعرف مكانك.', 'He has noticed you like lockers.': 'لاحظ أنك تحب الخزائن.', 'HE SAW YOU GET IN.': 'رآك وأنت تدخل.',
  'Hold BREATH when he is close': 'اضغط زر النفس عندما يقترب', 'Hold SPACE when he is close': 'اضغط المسافة عندما يقترب', 'HE SEES YOU': 'إنه يراك', 'The lights...': 'الأنوار...', '...your move...': '...دورك...', '...I can hear you...': '...أنا أسمعك...', '...behind you...': '...خلفك...',
  'Your light is dead. Find a battery.': 'انطفأ مصباحك. ابحث عن بطارية.', 'He is still studying the last one.': 'ما زال يدرس القطعة السابقة.', 'The bishop lights the way.': 'الفيل يضيء الطريق.', 'QUEEN SACRIFICE!! He is stunned. RUN!': 'تضحية بالوزير!! لقد شل. اهرب!', 'He has seen you. No sacrifice will save you.': 'لقد رآك. لن تنقذك أي تضحية.', 'A knight clatters beyond the wall...': 'الحصان يقرقع خلف الجدار...', 'THE ROOK!!! He cannot resist the sacrifice.': 'الرخ!!! لا يستطيع مقاومة التضحية.',
  'CHECKMATE. The door opens.': 'كش مات. الباب يفتح.', 'Wrong move. He heard the buzzer!': 'نقلة خاطئة. سمع الجرس!', 'Click the game to capture the mouse': 'انقر على اللعبة للتحكم بالفأرة',
  'WHITE to move. Mate in one.': 'دور الأبيض. كش مات في نقلة.', 'BLACK to move. Mate in one.': 'دور الأسود. كش مات في نقلة.',
  'TAPE 1: "Last game of the night"': 'الشريط 1: "آخر مباراة الليلة"', 'TAPE 2: "The sacrifice"': 'الشريط 2: "التضحية"', 'TAPE 3: "Do not resign"': 'الشريط 3: "لا تستسلم"',
  'Chat, some guest just challenged me. No name, no rating, no country. His clock already says zero. Whatever. One more game, then bed.': 'يا جماعة، ضيف ما تحداني الآن. بلا اسم ولا تصنيف ولا بلد. ساعته تشير إلى الصفر. لا يهم. مباراة أخيرة ثم أنام.',
  'I gave him my rook. I thought it was brilliant. He did not take it. He just typed: NOW IT IS MY TURN TO LOOK. My camera light turned red and it will not turn off.': 'قدمت له رخي. ظننتها نقلة عبقرية. لم يأخذه، بل كتب: الآن دوري أنا لأنظر. صار ضوء الكاميرا أحمر ولا ينطفئ.',
  'I found out who he is. Every player who ever rage-quit left something behind, and it all moved into one opponent. If you hear this, do not resign. Finish the game. I did not.': 'عرفت من هو. كل لاعب انسحب غاضبا ترك شيئا خلفه، واجتمع كل ذلك في خصم واحد. إن سمعت هذا فلا تستسلم. أكمل المباراة. أنا لم أفعل.',
  'You Escaped': 'لقد هربت', 'CHECKMATE': 'كش مات', 'BLUNDER ??': 'خطأ فادح ??', 'Inaccuracy ?!': 'نقلة غير دقيقة ?!', 'BRILLIANT !! (no sacrifices)': 'عبقرية !! (بلا تضحيات)', 'Great move !': 'نقلة رائعة !', 'Good move': 'نقلة جيدة',
  '3:00 AM. The last stream of the night.': 'الساعة 3:00 فجرا. آخر بث الليلة.', 'A guest sends a challenge. No name. No rating.': 'ضيف يرسل تحديا. بلا اسم ولا تصنيف.', 'He offered his rook. It was the worst move of his life.': 'ضحى برخه. كانت أسوأ نقلة في حياته.', 'The stream never ended.': 'ولم ينته البث أبدا.',
  'The last lock opens. Morning light.': 'انفتح القفل الأخير. ضوء الصباح.', 'Behind you, the stream ends for the first time.': 'خلفك، ينتهي البث لأول مرة.',
  'LIVE': 'مباشر', 'Waiting for an opponent...': 'في انتظار خصم...', 'wants to play': 'يريد اللعب', 'YOUR MOVE': 'دورك', 'now it is my turn to look': 'الآن دوري لأنظر', 'OFFLINE': 'غير متصل', 'ONE MORE GAME?': 'مباراة أخرى؟', 'Y / Y': 'نعم / نعم', 'EXIT': 'خروج',
  'Move with the left stick. Drag the right side to look.': 'تحرك بالعصا اليسرى. اسحب الجانب الأيمن للنظر.', 'Move with WASD. Look with the mouse.': 'تحرك بأزرار WASD وانظر بالفأرة.',
  'CHECK': 'كش', 'DO NOT RUN': 'لا تجر', 'ONE MORE GAME': 'مباراة أخيرة', 'RESIGN': 'استسلم', 'HE SEES YOU ': 'إنه يراك'
};
const AR_RULES = [
  [/^Wave (\d+)\. He is faster\.$/, m => `الموجة ${m[1]}. صار أسرع.`],
  [/^Survival: wave (\d+), sheets (\d+\/\d+)$/, m => `البقاء: الموجة ${m[1]}، الأوراق ${m[2]}`],
  [/^You survived ([\d.]+)s, wave (\d+), (\d+) sheets\. Best: (\d+) sheets\.$/, m => `صمدت ${m[1]} ث، الموجة ${m[2]}، ${m[3]} ورقة. أفضل رقم: ${m[4]} ورقة.`],
  [/^Tutorial (\d+)\/(\d+): (.*)$/, m => `التدريب ${m[1]}/${m[2]}: ${tr(m[3])}`],
  [/^Look DOWN\. Take the clean score sheet \((.*)\)\. A red \?\? means FAKE\.$/, m => `انظر للأسفل وخذ الورقة السليمة (${tr(m[1].toLowerCase())}). العلامة ?? تعني مزيفة.`],
  [/^Turn your light off, then on again \((.*)\)\. Batteries die, so save them\.$/, m => `أطفئ المصباح ثم أشعله (${tr(m[1].toLowerCase())}). البطارية تنفد فوفرها.`],
  [/^Throw your (\w+) \((.*)\)\. (\w+) changes piece\.$/, m => `ارم ${tr(m[1])} (${m[2] === 'the piece button' ? 'زر القطعة' : 'R أو النقر'}). ${m[3] === 'SWAP' ? 'زر بدل' : 'Q'} يغير القطعة.`],
  [/^Find the blue locker and get in \((.*)\)\.$/, m => `ابحث عن الخزانة الزرقاء وادخلها (${tr(m[1].toLowerCase())}).`],
  [/^Hold your breath \(hold (.*)\) until this goes away\.$/, m => `احبس أنفاسك (${m[1] === 'BREATH' ? 'زر النفس' : 'المسافة'}) حتى تختفي هذه الرسالة.`],
  [/^(Floor \d: [^.]+)\. (.*)$/, m => `${tr(m[1])}. ${tr(m[2])}`],
  [/^(Daily\. )?Floor (\d) sheets (\d+\/\d+)$/, m => `${m[1] ? 'اليومية. ' : ''}الطابق ${m[2]} - الأوراق ${m[3]}`],
  [/^Trophy: (.*)$/, m => `جائزة: ${tr(m[1])}`],
  [/^([★☆]) (.*)$/, m => `${m[1]} ${tr(m[2])}`],
  [/^(\d+) left\. He heard the paper\.\.\.$/, m => `بقي ${m[1]}. لقد سمع صوت الورقة...`],
  [/^Locked: need all (\d+) sheets$/, m => `مقفل: تحتاج ${m[1]} أوراق`],
  [/^No (\w+) left\.$/, m => `لم يبق ${tr(m[1])}.`],
  [/^\[E\] (.*)$/, m => `[E] ${tr(m[1])}`],
  [/^Best escape: (.*)s$/, m => `أسرع هروب: ${m[1]} ث`],
  [/^(Stream ended\. Time: ([\d.]+)s\.|The Caster found you on floor (\d)\.)( Today's best: ([\d.]+)s\.)? Game review: (.*)$/, m => `${m[2] ? `انتهى البث. الوقت: ${m[2]} ث.` : `وجدك المذيع في الطابق ${m[3]}.`}${m[5] ? ` أفضل وقت اليوم: ${m[5]} ث.` : ''} تقييم المباراة: ${tr(m[6])}`]
];
function tr(text) {
  if (!cfg.lang) return text;
  const s = text.trim();
  if (AR[s] !== undefined) return text.replace(s, () => AR[s]);
  for (const [re, fn] of AR_RULES) { const m = s.match(re); if (m) return fn(m); }
  return text;
}
// translate whatever appears on screen, and remember the English for switching back
function translateNode(n) {
  if (n.nodeType === 3) {
    if (n.data === n.ar && cfg.lang) return;
    const en = n.data === n.ar ? n.en : n.data, out = tr(en);
    n.en = en; n.ar = out !== en ? out : undefined;
    if (n.data !== out) n.data = out;
  } else if (n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') n.childNodes.forEach(translateNode);
}
new MutationObserver(list => list.forEach(r => r.type === 'characterData' ? translateNode(r.target) : r.addedNodes.forEach(translateNode)))
  .observe(document.body, { subtree: true, childList: true, characterData: true });
function applyLanguage() {
  document.body.classList.toggle('ar', !!cfg.lang);
  document.documentElement.lang = cfg.lang ? 'ar' : 'en';
  translateNode(document.body);
}

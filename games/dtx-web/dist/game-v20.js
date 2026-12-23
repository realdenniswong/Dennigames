import { adjacentLane, chartTouch, nearestNote, horizontalTouchEdge, verticalTouchEdge } from './touch-v20.js';
import { parseDTX, unzip, decodeText } from './parser-v20.js';
import easyChartText from './songs/quiet-horizon-chart.js';
const $ = (id)=>document.getElementById(id);
const labels = [
    'Left crash',
    'Hi-hat',
    'Pedal',
    'Snare',
    'High tom',
    'Kick',
    'Low tom',
    'Floor tom',
    'Crash',
    'Ride'
];
const short = [
    'LC',
    'HH',
    'LP',
    'SN',
    'HT',
    'BD',
    'LT',
    'FT',
    'CY',
    'RD'
];
const colors = [
    '#FFE100',
    '#00DFFF',
    '#EEF2FF',
    '#FF414E',
    '#74EB23',
    '#B46CFF',
    '#FF8D27',
    '#FF64C6',
    '#4688FF',
    '#08A88C'
];
const defaults = [
    'a',
    's',
    'd',
    'f',
    'g',
    ' ',
    'h',
    'j',
    'k',
    'l'
];
let keys = [
    ...defaults
], speed = 1, offset = 0, kickAssist = false, drumLevel = 1, musicLevel = .55, hitSound = true, horizontal = false, casual = false, pedalAssist = false, touchAssist = true;
try {
    const s = JSON.parse(localStorage.getItem('pulse-config') || '{}');
    if (Array.isArray(s.keys) && s.keys.length === 10) keys = s.keys;
    speed = s.speed || 1;
    offset = s.offset || 0;
    kickAssist = !!s.kickAssist;
    if (typeof s.drumLevel === 'number') drumLevel = Math.max(0, Math.min(1, s.drumLevel));
    if (typeof s.musicLevel === 'number') musicLevel = Math.max(0, Math.min(1, s.musicLevel));
    if (typeof s.hitSound === 'boolean') hitSound = s.hitSound;
    horizontal = !!s.horizontal;
    casual = !!s.casual;
    pedalAssist = typeof s.autoPedal === 'boolean' ? s.autoPedal : casual && s.pedalAssist !== false;
    if (typeof s.touchAssist === 'boolean') touchAssist = s.touchAssist;
} catch  {}
const save = ()=>{
    try {
        localStorage.setItem('pulse-config', JSON.stringify({
            keys,
            speed,
            offset,
            kickAssist,
            wide: !horizontal,
            drumLevel,
            musicLevel,
            hitSound,
            horizontal,
            casual,
            autoPedal: pedalAssist,
            touchAssist
        }));
    } catch  {}
};
const kit = $('kit'), laneLabels = $('lanes');
let keyboardHints = matchMedia('(any-pointer: fine)').matches;
const keyLabel = (i, compact = false)=>keys[i] === ' ' ? compact ? '␣' : 'Space' : keys[i].toUpperCase();
function renderKeyboardGuide() {
    const guide = $('keyboard-guide');
    const list = $('keyboard-guide-list');
    list.replaceChildren(...labels.map((label, i)=>{
        const item = document.createElement('div');
        item.style.setProperty('--lane-color', colors[i]);
        const key = document.createElement('kbd');
        key.textContent = keyLabel(i);
        const name = document.createElement('span');
        name.textContent = label;
        item.append(key, name);
        return item;
    }));
}
if (keyboardHints) $('keyboard-guide').setAttribute('open', '');
function renderKit() {
    renderKeyboardGuide();
    kit.classList.add('pads');
    document.body.classList.toggle('wide-mode', !horizontal);
    document.body.classList.toggle('horizontal-mode', horizontal);
    $('view-mode').value = horizontal ? 'horizontal' : 'vertical';
    kit.innerHTML = '';
    laneLabels.innerHTML = '';
    labels.forEach((label, i)=>{
        const sides = horizontal ? [
            'left',
            'right'
        ] : [
            'single'
        ];
        for (const side of sides){
            const b = document.createElement('button');
            b.className = 'drum ' + ([
                0,
                1,
                8,
                9
            ].includes(i) ? 'cymbal' : [
                2,
                5
            ].includes(i) ? 'pedal' : '');
            b.style.cssText = '--c:' + colors[i] + ';--pad-row:' + (3 + i) + ';--pad-col:' + (side === 'right' ? 3 : 1);
            b.style.background = colors[i];
            b.style.borderColor = colors[i];
            b.style.color = '#10131A';
            b.setAttribute('aria-label', label + (horizontal ? ' (' + side + ')' : ''));
            b.dataset.lane = String(i);
            b.dataset.side = side;
            b.innerHTML = '<b></b><small></small>';
            b.querySelector('b').textContent = horizontal ? short[i] : label;
            b.title = label;
            b.querySelector('small').textContent = keys[i] === ' ' ? 'SPACE' : keys[i].toUpperCase();
            b.addEventListener('pointerdown', (e)=>{
                e.preventDefault();
                const r = b.getBoundingClientRect();
                const neighbor = touchAssist && e.pointerType === 'touch' ? adjacentLane(i, horizontal ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width, !horizontal && matchMedia('(orientation:portrait) and (max-width:700px)').matches ? 5 : 10) : undefined;
                strike(i, e.timeStamp, false, neighbor);
            });
            b.addEventListener('click', (e)=>{
                if (e.detail === 0) strike(i, e.timeStamp);
            });
            kit.append(b);
        }
        const span = document.createElement('span');
        span.style.setProperty('--c', colors[i]);
        span.textContent = short[i];
        laneLabels.append(span);
    });
}
renderKit();
$('view-mode').onchange = (e)=>{
    const v = e.target.value;
    horizontal = v === 'horizontal';
    save();
    renderKit();
};
let ctx = null, sounds = [], confirmation = null, mix = null;
let imported = new Map(), rawFiles = new Map();
let activeSources = new Set();
const isKick = (n)=>n.lane === 5 || n.kick === true;
function audio() {
    if (!ctx) {
        ctx = new AudioContext({
            latencyHint: 'interactive'
        });
        sounds = labels.map((_, i)=>synth(i));
        mix = ctx.createDynamicsCompressor();
        mix.threshold.value = -6;
        mix.knee.value = 10;
        mix.ratio.value = 4;
        mix.attack.value = .003;
        mix.release.value = .12;
        mix.connect(ctx.destination);
        confirmation = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .045), ctx.sampleRate);
        const d = confirmation.getChannelData(0);
        for(let j = 0; j < d.length; j++){
            const t = j / ctx.sampleRate;
            d[j] = .22 * Math.sin(2 * Math.PI * 1050 * t) * Math.min(1, t / .0015) * Math.exp(-t * 100);
        }
    }
    if (ctx.state !== 'running') void ctx.resume();
    return ctx;
}
function synth(i) {
    const a = ctx, rate = a.sampleRate, duration = [
        0,
        8,
        9
    ].includes(i) ? .55 : i === 1 ? .13 : .28, buffer = a.createBuffer(1, Math.ceil(rate * duration), rate), d = buffer.getChannelData(0);
    let prev = 0;
    for(let n = 0; n < d.length; n++){
        const t = n / rate, noise = Math.random() * 2 - 1, high = noise - prev;
        prev = noise;
        if (i === 5 || i === 2) {
            const f = i === 5 ? 48 : 75;
            d[n] = .82 * Math.sin(2 * Math.PI * (f * t + 4 * (1 - Math.exp(-t * 35)))) * Math.exp(-t * 18) + noise * .05 * Math.exp(-t * 85);
        } else if (i === 3) d[n] = (.55 * noise + .3 * Math.sin(2 * Math.PI * 175 * t)) * Math.exp(-t * 23);
        else if ([
            0,
            1,
            8,
            9
        ].includes(i)) {
            const decay = i === 1 ? 35 : 8;
            d[n] = .24 * high * Math.exp(-t * decay) + .09 * Math.sin(t * 2 * Math.PI * (i === 9 ? 870 : 1320)) * Math.exp(-t * decay);
        } else {
            const f = i === 4 ? 175 : i === 6 ? 125 : 85;
            d[n] = (.65 * Math.sin(2 * Math.PI * (f * t + 1.6 * (1 - Math.exp(-t * 22)))) + .13 * noise) * Math.exp(-t * 17);
        }
    }
    return buffer;
}
function playBuffer(b, when, gain = .8) {
    const a = audio(), s = a.createBufferSource(), g = a.createGain();
    s.buffer = b;
    g.gain.value = gain;
    s.connect(g);
    g.connect(mix || a.destination);
    s.start(Math.max(a.currentTime, when));
    activeSources.add(s);
    s.onended = ()=>{
        activeSources.delete(s);
        s.disconnect();
        g.disconnect();
    };
    return s;
}
function stopAudio() {
    for (const s of activeSources){
        try {
            s.stop();
        } catch  {}
    }
    activeSources.clear();
}
function demo() {
    const bpm = 110, beat = 60 / bpm, notes = [], backing = [];
    for(let bar = 0; bar < 12; bar++){
        for(let k = 0; k < 8; k++){
            const t = (bar * 4 + k * .5) * beat;
            notes.push({
                time: t,
                lane: bar % 4 === 3 ? 9 : 1,
                sample: ''
            });
            if (k === 0 || k === 4 || bar > 3 && k === 5) notes.push({
                time: t,
                lane: 5,
                sample: ''
            });
            if (k === 2 || k === 6) notes.push({
                time: t,
                lane: 3,
                sample: ''
            });
            if (bar % 4 === 3 && k >= 5) notes.push({
                time: t,
                lane: [
                    4,
                    6,
                    7
                ][k - 5],
                sample: ''
            });
            if (k === 0 && bar % 4 === 0) notes.push({
                time: t,
                lane: 8,
                sample: ''
            });
        }
    }
    notes.sort((a, b)=>a.time - b.time);
    return {
        title: 'Neon Circuit',
        artist: 'Original demo',
        bpm,
        notes,
        backing,
        samples: {},
        volume: {},
        duration: 12 * 4 * beat + 1,
        path: ''
    };
}
const easyChart = parseDTX(easyChartText, 'quiet-horizon.dtx');
let builtinFiles = null;
let charts = [
    easyChart,
    demo()
], chart = charts[0], notes = [], mode = 'idle', startAt = 0, score = 0, combo = 0, best = 0, hits = 0, judged = 0, weighted = 0, auto = false, token = 0, flashUntil = 0, assistedRun = false, assistedHits = 0, runCasual = false, runPedal = false;
const seconds = ()=>ctx ? ctx.currentTime - startAt : 0;
const windowSize = ()=>runCasual ? .28 : .18;
const isAssisted = (n)=>assistedRun && isKick(n) || runPedal && n.lane === 2;
function heardSeconds(stamp = performance.now()) {
    const ts = ctx?.getOutputTimestamp?.();
    return ts && ts.performanceTime > 0 && Math.abs(stamp - ts.performanceTime) < 1000 ? ts.contextTime + (stamp - ts.performanceTime) / 1000 - startAt : seconds();
}
function lockRunSettings(locked) {
    for (const id of [
        'kick-assist',
        'auto-pedal',
        'difficulty'
    ])$(id).toggleAttribute('disabled', locked);
}
function timeStr(t) {
    t = Math.max(0, Math.floor(t));
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
function updateHud() {
    $('score').textContent = String(score).padStart(6, '0');
    $('combo').textContent = String(combo);
    $('accuracy').textContent = judged ? Math.round(weighted / judged * 100) + '%' : '—';
}
function announce(s) {
    $('judgement').textContent = s;
    flashUntil = performance.now() + 600;
}
function status(s) {
    $('status').textContent = s;
}
function showOverlay(title, sub) {
    const o = $('overlay');
    o.hidden = false;
    o.querySelector('strong').textContent = title;
    o.querySelector('span').textContent = sub;
}
function stop() {
    document.body.classList.remove('playing', 'free-playing');
    $('result').hidden = true;
    token++;
    stopAudio();
    mode = 'idle';
    lockRunSettings(false);
    $('start').textContent = '▶ Play';
    $('free').textContent = 'Free play';
    showOverlay('Ready to play?', 'Tap Play, then hit the drums as notes reach the line.');
}
async function loadSamples() {
    imported.clear();
    if (!chart.path) return;
    const a = audio();
    let files = rawFiles;
    if (chart === easyChart) {
        if (!builtinFiles) {
            const response = await fetch('./songs/quiet-horizon.zip');
            if (!response.ok) throw Error('Could not load the built-in song pack.');
            builtinFiles = await unzip(await response.arrayBuffer());
        }
        files = builtinFiles;
    }
    const dir = chart.path.slice(0, chart.path.lastIndexOf('/') + 1), lookup = new Map([
        ...files
    ].map(([k, v])=>[
            k.toLowerCase(),
            v
        ]));
    let missing = 0;
    const used = new Set([
        ...chart.notes,
        ...chart.backing
    ].map((n)=>n.sample));
    await Promise.all(Object.entries(chart.samples).filter(([id])=>used.has(id)).map(async ([id, name])=>{
        const clean = name.replace(/\\/g, '/').replace(/^\.\//, '');
        const bytes = lookup.get((dir + clean).toLowerCase()) || lookup.get(clean.toLowerCase());
        if (!bytes) {
            missing++;
            return;
        }
        try {
            imported.set(id, await a.decodeAudioData(bytes.slice().buffer));
        } catch  {
            missing++;
        }
    }));
    const missingBacking = chart.backing.filter((e)=>!imported.has(e.sample));
    if (missingBacking.length === chart.backing.length && chart.backing.length) throw Error('Backing audio could not be decoded. This browser may not support the audio format (such as OGG).');
    if (missing) status(missing + ' sample(s) unavailable; drum hits use synthesized fallback.');
}
async function start() {
    const my = ++token;
    stopAudio();
    mode = 'idle';
    document.body.classList.remove('free-playing');
    $('result').hidden = true;
    lockRunSettings(true);
    $('start').textContent = 'Loading…';
    $('start').setAttribute('disabled', '');
    showOverlay('Loading sounds…', 'Preparing the chart.');
    try {
        const a = audio();
        await a.resume();
        await loadSamples();
        if (my !== token) return;
        notes = chart.notes.map((n)=>({
                ...n
            }));
        score = combo = best = hits = judged = weighted = assistedHits = 0;
        assistedRun = kickAssist;
        runCasual = casual;
        runPedal = pedalAssist;
        updateHud();
        startAt = a.currentTime + 2;
        mode = 'play';
        document.body.classList.add('playing');
        $('start').textContent = '■ Stop';
        $('free').textContent = 'Free play';
        $('overlay').hidden = true;
        announce('Get ready');
        if (assistedRun || runPedal) {
            for (const n of notes){
                if (isAssisted(n)) {
                    const b = imported.get(n.sample) || sounds[n.lane];
                    if (b) playBuffer(b, startAt + n.time, (chart.volume[n.sample] ?? .72) * drumLevel);
                }
            }
        }
        for (const e of chart.backing){
            const b = imported.get(e.sample);
            if (b) playBuffer(b, startAt + e.time, (chart.volume[e.sample] ?? .8) * musicLevel);
        }
        if (!chart.path) {
            const beat = 60 / chart.bpm;
            for(let i = 0; i < 48; i++){
                const t = startAt + i * beat;
                const b = a.createBuffer(1, Math.floor(a.sampleRate * .12), a.sampleRate);
                const d = b.getChannelData(0);
                for(let j = 0; j < d.length; j++){
                    const p = j / a.sampleRate;
                    d[j] = Math.sin(2 * Math.PI * (i % 4 === 0 ? 880 : 440) * p) * Math.exp(-p * 47) * .22;
                }
                playBuffer(b, t, .48 * musicLevel);
            }
        }
        status(auto ? 'Autoplay is active.' : runCasual ? 'Casual mode · relaxed timing.' : assistedRun || runPedal ? 'Auto drums enabled · dim notes play automatically.' : 'Hit the matching drum at the bright line.');
    } catch (e) {
        stop();
        status('Audio error: ' + String(e));
    } finally{
        $('start').removeAttribute('disabled');
    }
}
$('mobile-stop').onclick = ()=>stop();
$('start').onclick = ()=>{
    if (mode === 'play') stop();
    else void start();
};
$('free').onclick = ()=>{
    const wasFree = mode === 'free';
    stop();
    if (wasFree) return;
    audio();
    mode = 'free';
    document.body.classList.add('free-playing');
    $('free').textContent = 'Free mode';
    showOverlay('Free play', 'Try any drum, or use the keyboard.');
    status('Free play · tap multiple drums together.');
};
$('auto').onclick = ()=>{
    auto = !auto;
    $('auto').textContent = 'Auto: ' + (auto ? 'on' : 'off');
};
function updateKickButton() {
    $('kick-assist').textContent = 'Auto Kick: ' + (kickAssist ? 'on' : 'off');
    $('kick-assist').setAttribute('aria-pressed', String(kickAssist));
    kit.classList.toggle('kick-assisted', kickAssist);
    kit.classList.toggle('pedal-assisted', pedalAssist);
    laneLabels.classList.toggle('kick-assisted', kickAssist);
    laneLabels.classList.toggle('pedal-assisted', pedalAssist);
    $('auto-pedal').textContent = 'Auto Pedal: ' + (pedalAssist ? 'on' : 'off');
    $('auto-pedal').setAttribute('aria-pressed', String(pedalAssist));
    $('difficulty').value = casual ? 'casual' : 'standard';
}
$('kick-assist').onclick = ()=>{
    kickAssist = !kickAssist;
    save();
    updateKickButton();
    status(kickAssist ? 'Auto Kick enabled for your next run.' : 'Manual kick enabled.');
};
updateKickButton();
$('difficulty').onchange = (e)=>{
    casual = e.target.value === 'casual';
    if (casual) {
        kickAssist = true;
        pedalAssist = true;
    }
    save();
    updateKickButton();
    status(casual ? 'Casual: relaxed timing; Auto Kick and Pedal enabled.' : 'Standard timing. Auto Kick and Pedal remain separately adjustable.');
};
$('auto-pedal').onclick = ()=>{
    pedalAssist = !pedalAssist;
    save();
    updateKickButton();
    status(pedalAssist ? 'Auto Pedal enabled for your next run.' : 'Manual pedal enabled.');
};
$('touch-assist').checked = touchAssist;
$('touch-assist').onchange = (e)=>{
    touchAssist = e.target.checked;
    save();
};
function judge(n, delta) {
    n.hit = true;
    hits++;
    judged++;
    combo++;
    best = Math.max(best, combo);
    let w = 1, word = 'PERFECT';
    if (delta > (runCasual ? .09 : .055)) {
        w = .7;
        word = 'GOOD';
    }
    if (delta > (runCasual ? .18 : .11)) {
        w = .35;
        word = 'OK';
    }
    weighted += w;
    score += Math.round(1000 * w + Math.min(100, combo));
    announce(word);
    updateHud();
}
const flashTimers = new Map();
function flash(i) {
    const buttons = kit.querySelectorAll('[data-lane="' + i + '"]');
    buttons.forEach((b)=>b.classList.add('hit'));
    clearTimeout(flashTimers.get(i));
    flashTimers.set(i, setTimeout(()=>{
        buttons.forEach((b)=>b.classList.remove('hit'));
        flashTimers.delete(i);
    }, 105));
}
function strike(i, stamp = performance.now(), automatic = false, neighbor) {
    const a = audio();
    let n, delta = Infinity;
    if (mode === 'play') {
        const t = automatic ? seconds() : heardSeconds(stamp) - offset / 1000;
        const exact = nearestNote(notes, i, t, windowSize(), isAssisted);
        n = exact.note;
        delta = exact.delta;
        if (!n && touchAssist && neighbor !== undefined && !automatic) {
            const rescue = nearestNote(notes, neighbor, t, Math.min(windowSize(), runCasual ? .20 : .16), isAssisted);
            if (rescue.note) {
                n = rescue.note;
                delta = rescue.delta;
                i = n.lane;
            }
        }
        if (n) {
            judge(n, delta);
            if (!automatic && hitSound && confirmation) playBuffer(confirmation, a.currentTime, .65 * drumLevel);
        } else if (t >= 0 && !auto && !(assistedRun && i === 5 || runPedal && i === 2)) announce('EARLY / LATE');
    }
    flash(i);
    const buf = n && imported.get(n.sample) || sounds[i];
    if (buf) playBuffer(buf, a.currentTime, (n ? chart.volume[n.sample] ?? .85 : .72) * drumLevel);
}
window.addEventListener('keydown', (e)=>{
    if ($('config').open || $('info').open || e.repeat || [
        'INPUT',
        'SELECT',
        'TEXTAREA'
    ].includes(e.target?.tagName)) return;
    const i = keys.indexOf(e.key.toLowerCase());
    if (i >= 0 && (mode === 'play' || mode === 'free') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        keyboardHints = true;
        e.preventDefault();
        strike(i, e.timeStamp);
    }
});
const canvas = $('canvas'), g = canvas.getContext('2d');
function strikeChart(e, assist) {
    const r = canvas.getBoundingClientRect();
    const hit = chartTouch(e.clientX - r.left, e.clientY - r.top, r.width, r.height, horizontal, assist);
    if (hit) strike(hit.lane, e.timeStamp, false, hit.neighbor);
}
canvas.addEventListener('pointerdown', (e)=>{
    if (mode !== 'play' && mode !== 'free') return;
    e.preventDefault();
    strikeChart(e, touchAssist && e.pointerType === 'touch');
});
const gameSurface = document.querySelector('.game');
gameSurface.addEventListener('pointerdown', (ev)=>{
    const e = ev;
    if (!touchAssist || e.pointerType !== 'touch' || mode !== 'play') return;
    const target = e.target;
    if (target.closest('button,canvas,.hud,.kit-foot')) return;
    strikeChart(e, true);
});
const suppressGesture = (e)=>{
    if (e.cancelable) e.preventDefault();
};
for (const type of [
    'contextmenu',
    'selectstart',
    'dblclick',
    'gesturestart',
    'gesturechange'
]){
    gameSurface.addEventListener(type, suppressGesture, {
        passive: false
    });
}
gameSurface.addEventListener('touchend', (e)=>{
    const target = e.target;
    if (target?.closest('.drum, canvas') && e.cancelable) e.preventDefault();
}, {
    passive: false
});
function draw() {
    const rect = canvas.getBoundingClientRect(), ratio = Math.min(2, devicePixelRatio || 1), w = rect.width, h = rect.height;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    const lw = (horizontal ? h : w) / 10, extent = horizontal ? w : h, line = horizontal ? horizontalTouchEdge(w) : h - verticalTouchEdge(h), t = mode === 'play' ? heardSeconds() : 0, pps = Math.max(90, extent * .58) * speed * (mode === 'play' && runCasual ? .8 : 1);
    for(let i = 0; i < 10; i++){
        g.fillStyle = i % 2 ? '#1b2330' : '#141c27';
        if (horizontal) g.fillRect(0, i * lw, w, lw - 1);
        else g.fillRect(i * lw, 0, lw - 1, h);
        g.fillStyle = colors[i];
        const laneAuto = mode === 'play' && (assistedRun && i === 5 || runPedal && i === 2);
        const active = kit.querySelector('[data-lane="' + i + '"]')?.classList.contains('hit');
        g.globalAlpha = laneAuto ? .08 : active ? .75 : .30;
        if (horizontal) {
            g.fillRect(0, i * lw, line, lw - 1);
            g.fillRect(w - line, i * lw, line, lw - 1);
        } else g.fillRect(i * lw, line, lw - 1, h - line);
        g.globalAlpha = laneAuto ? .34 : 1;
        g.fillStyle = colors[i];
        g.font = '800 ' + Math.min(15, Math.max(9, lw * .48)) + 'px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = laneAuto ? 'AUTO ' + short[i] : keyboardHints ? keyLabel(i, true) + ' · ' + short[i] : short[i];
        if (horizontal) {
            g.fillText(label, line * .5, (i + .5) * lw, line - 4);
            g.fillText(label, w - line * .5, (i + .5) * lw, line - 4);
        } else g.fillText(label, (i + .5) * lw, line + (h - line) * .5, lw - 3);
        g.globalAlpha = 1;
    }
    const beat = 60 / chart.bpm;
    for(let k = Math.floor(t / beat) - 2; k < Math.ceil((t + extent / pps) / beat) + 1; k++){
        const pos = line + (horizontal ? 1 : -1) * (k * beat - t) * pps;
        if (pos < 0 || pos > extent) continue;
        g.strokeStyle = k % 4 === 0 ? '#526273' : '#293545';
        g.lineWidth = k % 4 === 0 ? 1.5 : 1;
        g.beginPath();
        if (horizontal) {
            g.moveTo(pos, 0);
            g.lineTo(pos, h);
        } else {
            g.moveTo(0, pos);
            g.lineTo(w, pos);
        }
        g.stroke();
    }
    if (mode === 'play') {
        for (const n of notes){
            if (n.hit || n.miss) continue;
            if (isAssisted(n) && n.time <= t) {
                n.hit = true;
                assistedHits++;
                flash(n.lane);
                continue;
            }
            if (auto && n.time <= t) {
                judge(n, 0);
                flash(n.lane);
                const b = imported.get(n.sample) || sounds[n.lane];
                if (b) playBuffer(b, audio().currentTime, (chart.volume[n.sample] ?? .72) * drumLevel);
                continue;
            }
            if (t - offset / 1000 - n.time > windowSize()) {
                n.miss = true;
                judged++;
                combo = 0;
                announce('MISS');
                updateHud();
                continue;
            }
            const pos = line + (horizontal ? 1 : -1) * (runCasual ? Math.max(0, n.time - t) : n.time - t) * pps;
            if (pos < -16 || pos > extent + 16) continue;
            g.fillStyle = colors[n.lane];
            if (isAssisted(n)) g.globalAlpha = .22;
            const thick = horizontal ? Math.min(26, Math.max(18, w * .045)) : Math.min(24, Math.max(17, h * .095));
            g.beginPath();
            if (horizontal) g.roundRect(pos - thick / 2, n.lane * lw + 1, thick, Math.max(2, lw - 2), 3);
            else g.roundRect(n.lane * lw + 1, pos - thick / 2, Math.max(2, lw - 2), thick, 3);
            g.fill();
            if (lw >= 17) {
                g.globalAlpha = isAssisted(n) ? .7 : 1;
                g.fillStyle = isAssisted(n) ? '#a5afbf' : '#10131A';
                g.font = '800 ' + Math.min(horizontal ? 10 : 14, Math.max(8, lw / 2.35)) + 'px system-ui';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(isAssisted(n) ? '·' : keyboardHints ? keyLabel(n.lane, true) : short[n.lane], horizontal ? pos : (n.lane + .5) * lw, horizontal ? (n.lane + .5) * lw : pos, horizontal ? thick - 2 : Math.max(2, lw - 3));
            }
            g.globalAlpha = 1;
        }
        $('progress').style.width = Math.max(0, Math.min(100, t / chart.duration * 100)) + '%';
        $('time').textContent = timeStr(t) + ' / ' + timeStr(chart.duration);
        if (t > chart.duration) {
            stopAudio();
            mode = 'done';
            document.body.classList.remove('playing');
            lockRunSettings(false);
            $('start').textContent = '▶ Replay';
            $('result').hidden = false;
            $('result-text').textContent = (runCasual ? 'Casual · ' : 'Standard · ') + score.toLocaleString() + ' points · ' + (judged ? Math.round(weighted / judged * 100) : 0) + '% accuracy · ' + best + ' best combo' + (assistedRun || runPedal ? ' · ' + assistedHits + ' assisted notes' : '');
            status('Track complete. Play again or select another chart.');
        }
    }
    g.fillStyle = '#d7ffab';
    g.shadowColor = '#b9ff64';
    g.shadowBlur = 8;
    if (horizontal) g.fillRect(line, 0, 2, h);
    else g.fillRect(0, line, w, 2);
    g.shadowBlur = 0;
    requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
function selectChart(i) {
    stop();
    chart = charts[i] || charts[0];
    $('title').textContent = chart.title;
    $('artist').textContent = chart.artist + ' · ' + chart.bpm + ' BPM';
    $('time').textContent = '0:00 / ' + timeStr(chart.duration);
    $('progress').style.width = '0';
    score = combo = judged = weighted = 0;
    updateHud();
    status(chart.notes.length + ' drum notes · ' + timeStr(chart.duration));
}
const tracks = $('tracks');
tracks.onchange = ()=>selectChart(+tracks.value);
$('import').onclick = ()=>$('file').click();
$('file').onchange = async (e)=>{
    const f = e.target.files?.[0];
    if (!f) return;
    stop();
    status('Reading ' + f.name + '…');
    try {
        if (f.size > 1024 * 1024 * 1024) throw Error('Maximum archive size is 1 GB.');
        const files = f.name.toLowerCase().endsWith('.zip') ? await unzip(f) : new Map([
            [
                f.name,
                new Uint8Array(await f.arrayBuffer())
            ]
        ]);
        const found = [
            ...files
        ].filter(([p])=>/\.dtx$/i.test(p)).map(([p, b])=>parseDTX(decodeText(b), p)).filter((c)=>c.notes.length);
        if (!found.length) throw Error('No playable DTX drum chart found.');
        rawFiles = files;
        charts = [
            easyChart,
            demo(),
            ...found
        ];
        tracks.replaceChildren(...charts.map((c, i)=>{
            const o = document.createElement('option');
            o.value = String(i);
            o.textContent = c.title + (i ? ' · ' + c.path.split('/').pop() : '');
            return o;
        }));
        tracks.value = '2';
        selectChart(2);
        status('Imported ' + found.length + ' chart(s). Audio is decoded when you press Play.');
    } catch (err) {
        status('Import failed: ' + err.message);
    } finally{
        e.target.value = '';
    }
};
const config = $('config');
$('settings').onclick = ()=>{
    if (mode === 'play') stop();
    config.showModal();
};
$('about').onclick = ()=>{
    $('info').showModal();
};
function syncSettings() {
    $('drum-volume').value = String(drumLevel * 100);
    $('music-volume').value = String(musicLevel * 100);
    $('hit-sound').checked = hitSound;
    $('drum-volume-label').textContent = Math.round(drumLevel * 100) + '%';
    $('music-volume-label').textContent = Math.round(musicLevel * 100) + '%';
    $('speed').value = String(speed);
    $('offset').value = String(offset);
    $('speed-label').textContent = speed.toFixed(1) + '×';
    $('offset-label').textContent = offset + ' ms';
    $('mapping').replaceChildren(...labels.map((l, i)=>{
        const lab = document.createElement('label');
        lab.textContent = l;
        const input = document.createElement('input');
        input.value = keys[i] === ' ' ? 'Space' : keys[i].toUpperCase();
        input.readOnly = true;
        input.setAttribute('aria-label', 'Map ' + l + ' key');
        input.onkeydown = (e)=>{
            if (e.key === 'Tab') return;
            e.preventDefault();
            const key = e.key.toLowerCase();
            if (key.length !== 1) return;
            const old = keys.indexOf(key);
            if (old >= 0 && old !== i) keys[old] = keys[i];
            keys[i] = key;
            save();
            syncSettings();
            renderKit();
        };
        lab.append(input);
        return lab;
    }));
}
syncSettings();
$('drum-volume').oninput = (e)=>{
    drumLevel = +e.target.value / 100;
    $('drum-volume-label').textContent = Math.round(drumLevel * 100) + '%';
    save();
};
$('music-volume').oninput = (e)=>{
    musicLevel = +e.target.value / 100;
    $('music-volume-label').textContent = Math.round(musicLevel * 100) + '%';
    save();
};
$('hit-sound').onchange = (e)=>{
    hitSound = e.target.checked;
    save();
};
$('speed').oninput = (e)=>{
    speed = +e.target.value;
    $('speed-label').textContent = speed.toFixed(1) + '×';
    save();
};
$('offset').oninput = (e)=>{
    offset = +e.target.value;
    $('offset-label').textContent = offset + ' ms';
    save();
};
$('reset').onclick = ()=>{
    keys = [
        ...defaults
    ];
    save();
    syncSettings();
    renderKit();
};
let clicks = [], taps = [], calActive = false;
$('calibrate').onclick = ()=>{
    stopAudio();
    const a = audio();
    clicks = [];
    taps = [];
    calActive = true;
    const b = a.createBuffer(1, Math.floor(a.sampleRate * .04), a.sampleRate);
    const d = b.getChannelData(0);
    for(let i = 0; i < d.length; i++){
        const t = i / a.sampleRate;
        d[i] = Math.sin(2 * Math.PI * 1100 * t) * Math.exp(-t * 90) * .6;
    }
    for(let i = 0; i < 12; i++){
        const at = a.currentTime + 1 + i * .5;
        clicks.push(at);
        playBuffer(b, at, .8);
    }
    $('tap').removeAttribute('disabled');
    $('cal-message').textContent = 'Tap with eight clicks.';
};
$('tap').onclick = ()=>{
    if (!calActive || !ctx) return;
    const t = ctx.currentTime;
    const nearest = clicks.reduce((a, b)=>Math.abs(b - t) < Math.abs(a - t) ? b : a);
    const delta = (t - nearest) * 1000;
    if (Math.abs(delta) > 240) return;
    taps.push(delta);
    $('cal-message').textContent = taps.length + '/8 taps';
    if (taps.length >= 8) {
        taps.sort((a, b)=>a - b);
        offset = Math.max(-200, Math.min(200, Math.round((taps[3] + taps[4]) / 10) * 5));
        save();
        syncSettings();
        calActive = false;
        stopAudio();
        $('tap').setAttribute('disabled', '');
        $('cal-message').textContent = 'Applied ' + offset + ' ms. Fine-tune if needed.';
    }
};
config.addEventListener('close', ()=>{
    if (calActive) {
        calActive = false;
        stopAudio();
        $('tap').setAttribute('disabled', '');
    }
});
document.addEventListener('visibilitychange', ()=>{
    if (document.hidden && mode === 'play') {
        stop();
        status('Playback stopped while the page was hidden.');
    }
});
tracks.replaceChildren(...charts.map((c, i)=>{
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = c.title;
    return o;
}));
selectChart(0);

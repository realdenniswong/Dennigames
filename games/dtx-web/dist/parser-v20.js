export const channels = {
    '1A': 0,
    '11': 1,
    '18': 1,
    '1B': 2,
    '1C': 2,
    '12': 3,
    '14': 4,
    '13': 5,
    '15': 6,
    '17': 7,
    '16': 8,
    '19': 9
};
export function decodeText(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    if (bytes.length >= 8) {
        let even = 0, odd = 0, n = Math.min(bytes.length, 256);
        for(let i = 0; i < n; i++){
            if (bytes[i] === 0) {
                if (i % 2) odd++;
                else even++;
            }
        }
        if (odd > n / 5 && even < n / 20) return new TextDecoder('utf-16le').decode(bytes);
        if (even > n / 5 && odd < n / 20) return new TextDecoder('utf-16be').decode(bytes);
    }
    try {
        return new TextDecoder('utf-8', {
            fatal: true
        }).decode(bytes);
    } catch  {
        return new TextDecoder('shift_jis').decode(bytes);
    }
}
export function parseDTX(text, path = 'chart.dtx') {
    let title = path.split('/').pop() || 'Imported track', artist = 'Unknown artist', bpm = 120;
    const samples = {}, volume = {}, bpms = {}, lengths = {};
    const raw = [];
    for (const l of text.split(/\r?\n/)){
        const m = l.trim().match(/^#([^:\s]+)\s*[:\s]\s*(.*?)\s*$/);
        if (!m) continue;
        const key = m[1].toUpperCase(), val = m[2].split(';')[0].trim();
        if (key === 'TITLE') title = val;
        else if (key === 'ARTIST') artist = val;
        else if (key === 'BPM' && +val > 0) bpm = +val;
        else if (/^BPM[0-9A-Z]{2}$/.test(key)) bpms[key.slice(3)] = +val;
        else if (/^WAV[0-9A-Z]{2}$/.test(key)) samples[key.slice(3)] = val;
        else if (/^VOLUME[0-9A-Z]{2}$/.test(key)) volume[key.slice(6)] = Math.max(0, Math.min(1, +val / 100));
        else if (/^\d{3}[0-9A-Z]{2}$/.test(key)) {
            const bar = +key.slice(0, 3), channel = key.slice(3);
            if (channel === '02') {
                if (+val > 0 && +val < 100) lengths[bar] = +val;
                continue;
            }
            raw.push({
                bar,
                channel,
                data: val.replace(/\s/g, '').toUpperCase()
            });
        }
    }
    const max = Math.max(0, ...raw.map((r)=>r.bar), ...Object.keys(lengths).map(Number)), starts = [
        0
    ];
    let scale = 1;
    for(let i = 0; i <= max; i++){
        if (lengths[i]) scale = lengths[i];
        starts.push(starts[i] + 4 * scale);
    }
    const events = [];
    for (const { bar, channel, data } of raw){
        if (data.length % 2) continue;
        const n = data.length / 2;
        for(let i = 0; i < n; i++){
            const id = data.slice(i * 2, i * 2 + 2);
            if (id !== '00') events.push({
                beat: starts[bar] + (starts[bar + 1] - starts[bar]) * i / n,
                channel,
                id
            });
        }
    }
    events.sort((a, b)=>a.beat - b.beat || Number([
            '03',
            '08'
        ].includes(b.channel)) - Number([
            '03',
            '08'
        ].includes(a.channel)));
    let last = 0, seconds = 0, tempo = bpm;
    const notes = [], backing = [];
    for (const e of events){
        seconds += (e.beat - last) * 60 / tempo;
        last = e.beat;
        const t = seconds;
        if (e.channel === '03' || e.channel === '08') {
            const v = e.channel === '03' ? parseInt(e.id, 16) : bpms[e.id];
            if (v > 0 && Number.isFinite(v)) tempo = v;
        } else if (e.channel in channels) notes.push({
            time: t,
            lane: channels[e.channel],
            sample: e.id,
            kick: e.channel === '13' || e.channel === '1C'
        });
        else if (e.channel === '01' || /^6[1-9A-F]$/.test(e.channel) || /^7[0-9A-F]$/.test(e.channel)) backing.push({
            time: t,
            sample: e.id
        });
    }
    return {
        title,
        artist,
        bpm,
        notes,
        backing,
        samples,
        volume,
        duration: Math.max(1, seconds + 2),
        path
    };
}
function chartEntry(name) {
    return /\.(dtx|wav|mp3|ogg|m4a|aac|flac|opus)$/i.test(name);
}
export async function unzip(input, include = chartEntry) {
    const blob = input instanceof Blob ? input : new Blob([
        input
    ]), files = new Map();
    let total = 0;
    const tail = new DataView(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer());
    let end = -1;
    for(let p = tail.byteLength - 22; p >= 0; p--){
        if (tail.getUint32(p, true) === 0x06054b50 && p + 22 + tail.getUint16(p + 20, true) === tail.byteLength) {
            end = p;
            break;
        }
    }
    if (end < 0) throw Error('Not a supported ZIP archive.');
    const count = tail.getUint16(end + 10, true), dirSize = tail.getUint32(end + 12, true), dirOff = tail.getUint32(end + 16, true);
    if (count === 65535 || dirSize === 0xffffffff || dirOff === 0xffffffff) throw Error('ZIP64 archives are not supported yet.');
    if (count > 10000 || dirSize > 16 * 1024 * 1024 || dirOff + dirSize > blob.size) throw Error('ZIP directory too large or invalid.');
    const central = await blob.slice(dirOff, dirOff + dirSize).arrayBuffer(), d = new DataView(central), b = new Uint8Array(central);
    let pos = 0;
    for(let i = 0; i < count; i++){
        if (pos + 46 > d.byteLength || d.getUint32(pos, true) !== 0x02014b50) throw Error('Invalid ZIP directory.');
        const flags = d.getUint16(pos + 8, true), method = d.getUint16(pos + 10, true), size = d.getUint32(pos + 20, true), expanded = d.getUint32(pos + 24, true), nl = d.getUint16(pos + 28, true), xl = d.getUint16(pos + 30, true), cl = d.getUint16(pos + 32, true), off = d.getUint32(pos + 42, true);
        const name = decodeText(b.slice(pos + 46, pos + 46 + nl)).replace(/\\/g, '/');
        pos += 46 + nl + xl + cl;
        if (name.endsWith('/') || name.startsWith('__MACOSX/') || name.split('/').includes('..')) continue;
        if (!include(name, expanded)) continue;
        total += expanded;
        if (total > 240 * 1024 * 1024) throw Error('Chart and audio files exceed the 240 MB mobile memory limit.');
        if (flags & 1) throw Error('Encrypted ZIP archives are unsupported.');
        const head = new DataView(await blob.slice(off, off + 30).arrayBuffer());
        if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw Error('Invalid ZIP entry.');
        const start = off + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        if (start + size > blob.size) throw Error('ZIP entry is truncated.');
        const data = blob.slice(start, start + size);
        if (method === 0) {
            if (size !== expanded) throw Error('ZIP entry size mismatch.');
            files.set(name, new Uint8Array(await data.arrayBuffer()));
        } else if (method === 8) {
            const reader = data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
            const bytes = new Uint8Array(expanded);
            let offset = 0;
            while(true){
                const { done, value } = await reader.read();
                if (done) break;
                if (offset + value.length > expanded) {
                    await reader.cancel();
                    throw Error('ZIP entry size mismatch.');
                }
                bytes.set(value, offset);
                offset += value.length;
            }
            if (offset !== expanded) throw Error('ZIP entry size mismatch.');
            files.set(name, bytes);
        } else throw Error('Unsupported ZIP compression.');
    }
    return files;
}

export function adjacentLane(i, fraction, rowSize = 10) {
    if (fraction <= .35 && i % rowSize > 0) return i - 1;
    if (fraction >= .65 && i % rowSize < rowSize - 1 && i < 9) return i + 1;
}
export function horizontalTouchEdge(w) {
    return Math.min(w * .25, Math.max(44, Math.min(90, w * .11)));
}
export function verticalTouchEdge(h) {
    return Math.min(h * .32, Math.max(54, Math.min(96, h * .16)));
}
export function chartTouch(x, y, w, h, horizontal, assist) {
    if (w <= 0 || h <= 0 || x < 0 || x > w || y < 0 || y > h) return;
    const value = Math.max(0, Math.min(9.999999, (horizontal ? y / h : x / w) * 10));
    const lane = Math.floor(value);
    return {
        lane,
        neighbor: assist ? adjacentLane(lane, value - lane) : undefined
    };
}
export function nearestNote(notes, lane, t, window, assisted) {
    let note, delta = Infinity;
    for (const n of notes){
        if (n.time > t + window) break;
        if (n.lane === lane && !n.hit && !n.miss && !assisted(n)) {
            const d = Math.abs(n.time - t);
            if (d < delta && d <= window) {
                note = n;
                delta = d;
            }
        }
    }
    return {
        note,
        delta
    };
}

// The drawings of a game, kept until the next one starts. Actions are packed into short text, and
// an album never grows past MAX_ALBUM_BYTES: when it would, the biggest drawings lose detail.
//
// A packed drawing is a JSON list of
//   [0, colour, size, opacity, x, y, dx, dy, ...]     a stroke: its first point, then steps
//   [1, colour, size, opacity, shape, x1, y1, x2, y2]
//   [2, colour, x, y]                                 a fill
//   [3]                                               a clear
// with coordinates in tenths of a pixel. public/gallery.js unpacks them.
const SHAPE_TYPES = ['rectangle', 'circle', 'line', 'triangle', 'arrow', 'star'];
const STROKE = 0;
const SHAPE = 1;
const FILL = 2;
const CLEAR = 3;
const STROKE_HEADER = 4;

const MAX_DRAWING_BYTES = 100 * 1000;
const MAX_ALBUM_BYTES = 2 * 1000 * 1000;
const MAX_ALBUM_DRAWINGS = 300; // 30 players for 10 rounds; after that the oldest go

const tenths = value => Math.round(value * 10);
const hundredths = value => Math.round(value * 100) / 100;

function pack(actions) {
    const items = [];
    let last = null; // The stroke being put together: its last action and point
    for (const action of actions) {
        if (action.type === 'line') {
            const continues = last !== null && action.strokeId !== undefined &&
                ['strokeId', 'color', 'size', 'opacity'].every(key => action[key] === last.action[key]) &&
                action.x1 === last.action.x2 && action.y1 === last.action.y2;
            if (!continues) {
                last = { action, x: tenths(action.x1), y: tenths(action.y1) };
                items.push([STROKE, action.color, hundredths(action.size), hundredths(action.opacity) || 0.01, last.x, last.y]);
            }
            const x = tenths(action.x2);
            const y = tenths(action.y2);
            if (x !== last.x || y !== last.y) items[items.length - 1].push(x - last.x, y - last.y);
            last = { action, x, y };
            continue;
        }
        last = null;
        if (action.type === 'shape') {
            items.push([SHAPE, action.color, hundredths(action.size), hundredths(action.opacity) || 0.01, SHAPE_TYPES.indexOf(action.shapeType),
                ...[action.x1, action.y1, action.x2, action.y2].map(tenths)]);
        } else if (action.type === 'fill') {
            items.push([FILL, action.color, tenths(action.x), tenths(action.y)]);
        } else if (action.type === 'clear') {
            items.push([CLEAR]);
        }
    }
    return items;
}

// What is still visible: everything after the last clear
const visibleItems = items => items.slice(items.findLastIndex(item => item[0] === CLEAR) + 1);

const isBlank = actions => visibleItems(pack(actions)).length === 0;

// The same stroke with fewer points. keep(x, y, index) decides; the last point always stays.
function thinStroke(item, keep) {
    if (item[0] !== STROKE || item.length <= STROKE_HEADER + 4) return item;
    const thinned = item.slice(0, STROKE_HEADER + 2);
    let [x, y] = item.slice(STROKE_HEADER);
    let [keptX, keptY] = [x, y];
    for (let i = STROKE_HEADER + 2; i < item.length; i += 2) {
        x += item[i];
        y += item[i + 1];
        if (i + 2 < item.length && !keep(x - keptX, y - keptY, i / 2)) continue;
        thinned.push(x - keptX, y - keptY);
        [keptX, keptY] = [x, y];
    }
    return thinned;
}

// Take detail out of a packed drawing until it fits, starting with what is missed least
function shrink(text, maxBytes) {
    let items = visibleItems(JSON.parse(text));
    let packed = JSON.stringify(items);
    const tryItems = (next) => {
        items = next;
        packed = JSON.stringify(items);
    };
    // Points a few pixels from the one before
    for (let spacing = 10; packed.length > maxBytes && spacing <= 80; spacing *= 2) {
        tryItems(items.map(item => thinStroke(item, (dx, dy) => Math.hypot(dx, dy) >= spacing)));
    }
    // Every other point
    while (packed.length > maxBytes && items.some(item => item[0] === STROKE && item.length > STROKE_HEADER + 4)) {
        tryItems(items.map(item => thinStroke(item, (dx, dy, index) => index % 2 === 0)));
    }
    // Only the latest strokes
    if (packed.length > maxBytes) {
        let size = 2;
        let start = items.length;
        while (start > 0 && size + JSON.stringify(items[start - 1]).length + 1 <= maxBytes) {
            size += JSON.stringify(items[--start]).length + 1;
        }
        tryItems(items.slice(start));
    }
    return packed;
}

class Album {
    constructor() {
        this.clear();
    }
    
    clear() {
        this.drawings = [];
        this.bytes = 0;
        this.nextId = 1;
    }
    
    find(id) {
        return this.drawings.find(drawing => drawing.id === id);
    }
    
    // Add a drawing with whatever details the caller wants to keep, and return it. Blank sheets are
    // left out.
    add(actions, details) {
        const items = pack(actions);
        if (visibleItems(items).length === 0) return null;
        let data = JSON.stringify(items);
        if (data.length > MAX_DRAWING_BYTES) data = shrink(data, MAX_DRAWING_BYTES);
        const drawing = { ...details, id: this.nextId++, data };
        this.drawings.push(drawing);
        this.bytes += data.length;
        
        if (this.drawings.length > MAX_ALBUM_DRAWINGS) this.bytes -= this.drawings.shift().data.length;
        while (this.bytes > MAX_ALBUM_BYTES) {
            const biggest = this.drawings.reduce((a, b) => (b.data.length > a.data.length ? b : a));
            this.bytes -= biggest.data.length;
            biggest.data = shrink(biggest.data, Math.floor(biggest.data.length / 2));
            this.bytes += biggest.data.length;
        }
        return drawing;
    }
}

module.exports = { Album, SHAPE_TYPES, isBlank, MAX_ALBUM_BYTES, MAX_DRAWING_BYTES, MAX_ALBUM_DRAWINGS };

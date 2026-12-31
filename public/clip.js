/*
 * clip.js: turns a finished drawing into a short time-lapse video.
 *
 *   SketcherClip.record({ actions, topic, artist }, onProgress)
 *       resolves to { blob, extension }: a video, or a PNG with the same
 *       caption if this browser can't record one.
 *
 * Paints with createBoard() from game.js, on canvases that are never shown.
 */
const SketcherClip = (() => {
    'use strict';

    const DRAW_MS = 4800;
    const HOLD_MS = 1400; // The finished picture stays up
    const FRAME_MS = 1000 / 30;
    const WIDTH = 800; // Video encoders want even sizes
    const HEIGHT = 720;

    // MP4 plays nearly everywhere, but only with the usual H.264 inside. The plain types at the
    // end let the browser choose.
    const FORMATS = [
        'video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1.4D401F',
        'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'
    ];

    function supportedFormat() {
        if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
        return FORMATS.find(type => MediaRecorder.isTypeSupported(type)) || null;
    }

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    // Fails if the promise takes too long, so a stuck recorder can't leave the button busy for good
    const within = (ms, promise) => Promise.race([promise, sleep(ms).then(() => { throw new Error('Timed out'); })]);

    // The drawing on its desk, with the word and the artist underneath
    function createFrame(topic, artist) {
        const canvas = document.createElement('canvas');
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        const context = canvas.getContext('2d');
        const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        const ink = token('--ink');

        // One line, as large as fits; a very long one is cut short
        function writeLine(text, y, size, minSize, weight, font, paint) {
            const maxWidth = WIDTH - 60;
            const setSize = () => { context.font = `${weight} ${size}px ${font}`; };
            setSize();
            while (size > minSize && context.measureText(text).width > maxWidth) {
                size -= 2;
                setSize();
            }
            let line = text;
            const letters = Array.from(text);
            while (letters.length > 1 && context.measureText(line).width > maxWidth) {
                letters.pop();
                line = letters.join('').trimEnd() + '…';
            }
            paint(line, y);
        }

        function paintFrame(picture) {
            context.fillStyle = token('--mat');
            context.fillRect(0, 0, WIDTH, HEIGHT);
            context.fillStyle = ink;
            context.fillRect(30, 28, 752, 568);
            context.fillRect(22, 20, 752, 568);
            context.drawImage(picture, 26, 24, 744, 560);

            context.textAlign = 'center';
            context.textBaseline = 'alphabetic';
            context.lineJoin = 'round';
            writeLine(topic, 657, 54, 26, 400, token('--display'), (line, y) => {
                context.strokeStyle = ink;
                context.lineWidth = 11;
                context.strokeText(line, WIDTH / 2, y);
                context.fillStyle = token('--yellow');
                context.fillText(line, WIDTH / 2, y);
            });
            writeLine(`drawn by ${artist}`, 700, 27, 18, 700, token('--body'), (line, y) => {
                context.fillStyle = ink;
                context.fillText(line, WIDTH / 2, y);
            });
        }
        return { canvas, paint: paintFrame };
    }

    async function film(type, frame, board, actions, onProgress) {
        const stream = frame.canvas.captureStream(30);
        try {
            const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4000000 });
            const chunks = [];
            const stopped = new Promise((resolve, reject) => {
                recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data); };
                recorder.onstop = resolve;
                recorder.onerror = event => reject(event.error || new Error('Recording failed'));
            });
            stopped.catch(() => {}); // Handled below; it may fail before we get there
            recorder.start();

            // Paced by the clock, so a slow device or a hidden tab drops frames instead of taking longer
            const startedAt = performance.now();
            let painted = 0;
            let finishedAt = null;
            for (;;) {
                const now = performance.now();
                const due = Math.min(actions.length, Math.ceil(actions.length * (now - startedAt) / DRAW_MS));
                if (due > painted) board.apply(actions.slice(painted, due));
                painted = due;
                frame.paint(board.canvas); // Even if nothing changed: a still canvas sends no frames
                if (painted === actions.length && finishedAt === null) finishedAt = now;
                if (finishedAt !== null && now - finishedAt >= HOLD_MS) break;
                if (recorder.state === 'inactive') throw new Error('Recording stopped');
                onProgress(Math.min(1, (now - startedAt) / (DRAW_MS + HOLD_MS)));
                await sleep(FRAME_MS);
            }
            recorder.stop();
            await within(8000, stopped);

            const actualType = recorder.mimeType || type;
            const blob = new Blob(chunks, { type: actualType.split(';')[0] });
            if (blob.size === 0) throw new Error('Empty recording');
            return { blob, extension: actualType.includes('mp4') ? 'mp4' : 'webm' };
        } finally {
            stream.getTracks().forEach(track => track.stop());
        }
    }

    async function record({ actions, topic, artist }, onProgress = () => {}) {
        // Canvas text does not wait for web fonts
        await within(2000, Promise.all(['--display', '--body'].map(name =>
            document.fonts.load(`700 40px ${getComputedStyle(document.documentElement).getPropertyValue(name)}`, topic + artist)
        ))).catch(() => {});

        const board = createBoard(document.createElement('canvas'), CANVAS_SCALE);
        const frame = createFrame(topic, artist);
        frame.paint(board.canvas);

        const type = supportedFormat();
        if (type) {
            try {
                return await film(type, frame, board, actions, onProgress);
            } catch (e) {
                console.warn('Could not record a clip, saving a picture instead:', e);
            }
        }
        board.clear();
        board.apply(actions);
        frame.paint(board.canvas);
        const blob = await new Promise(resolve => frame.canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('Could not save the picture');
        return { blob, extension: 'png' };
    }

    return Object.freeze({ record, supportedFormat });
})();

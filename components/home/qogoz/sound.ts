/**
 * Qog'oz shitirlashi va qanot ovozi — fayl yuklanmaydi, shovqindan yasaladi.
 * Faqat foydalanuvchi tugmani bosganda yoqiladi.
 */

const TICK = 70;
const LOUDEST = 0.16;

/** `data-qogoz-scene` nomi → ovoz ohangi (Hz) */
const PITCH: Readonly<Record<string, number>> = { qogoz: 2600, qush: 3400, ipak: 900, sharcha: 420, daraxt: 1900, nom: 1100 };
/** Qanot qoqadigan sahnalar */
const WINGS = new Set(["ipak", "nom"]);

function sceneNow() {
    const middle = window.innerHeight / 2;
    return Array.from(document.querySelectorAll<HTMLElement>("[data-qogoz-scene]")).find((scene) => {
        const { top, bottom } = scene.getBoundingClientRect();
        return top <= middle && bottom > middle;
    })?.dataset.qogozScene;
}

/** Yoqadi va o'chiradigan funksiyani qaytaradi. */
export function playPaper(): () => void {
    const context = new AudioContext();
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    buffer.getChannelData(0).forEach((_, i, data) => {
        data[i] = Math.random() * 2 - 1;
    });
    const noise = new AudioBufferSourceNode(context, { buffer, loop: true });
    const filter = new BiquadFilterNode(context, { type: "bandpass", Q: 0.8, frequency: 2600 });
    const gain = new GainNode(context, { gain: 0 });
    noise.connect(filter).connect(gain).connect(context.destination);
    noise.start();

    let last = window.scrollY;
    const timer = window.setInterval(() => {
        const moved = Math.abs(window.scrollY - last) / window.innerHeight;
        last = window.scrollY;
        const scene = document.hidden ? undefined : sceneNow();
        const wings = scene && WINGS.has(scene) ? 0.05 * Math.max(0, Math.sin(performance.now() / 95)) : 0;
        // Shitirlash tekis emas: har lahzada kuchi boshqacha
        const rustle = scene ? Math.min(1, moved * 9) * (0.35 + Math.random() * 0.65) * LOUDEST : 0;
        const now = context.currentTime;
        filter.frequency.setTargetAtTime(scene ? PITCH[scene] ?? 2000 : 2000, now, 0.12);
        gain.gain.setTargetAtTime(Math.max(rustle, wings), now, 0.05);
    }, TICK);

    return () => {
        window.clearInterval(timer);
        void context.close();
    };
}

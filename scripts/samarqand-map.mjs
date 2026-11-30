/**
 * Samarqand viloyati tumanlari xaritasini yasaydi:
 * OpenStreetMap (Overpass) javobi → yengil SVG yo'llari → `components/home/district-map-data.ts`.
 *
 * Ma'lumotni olish (bir marta, ~1.3 MB):
 *   curl -s --data-urlencode 'data=[out:json][timeout:90];area["ISO3166-2"="UZ-SA"]->.r;rel(area.r)["boundary"="administrative"]["admin_level"="6"];out geom;' \
 *        https://overpass-api.de/api/interpreter -o samarqand.json
 *
 * Yasash:
 *   node scripts/samarqand-map.mjs samarqand.json
 *
 * Qo'shni tumanlar OSM'da bitta umumiy chiziqni (way) bo'lishadi. Shu sabab har
 * bir chiziq **bir marta** soddalashtiriladi va keyin halqaga yig'iladi —
 * chegaralar ustma-ust tushadi, orada tirqish qolmaydi.
 *
 * © OpenStreetMap ishtirokchilari, ODbL.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** OSM relation id → backenddagi `SamarqandDistrict` kaliti */
const DISTRICTS = {
    15589846: "samarqand_shahri",
    15596345: "kattaqorgon_shahri",
    15593551: "bulungur",
    15593552: "jomboy",
    15597882: "ishtixon",
    15600409: "kattaqorgon",
    15598196: "qoshrabot",
    15601409: "narpay",
    15601869: "nurobod",
    15594144: "oqdaryo",
    15590527: "pastdargom",
    12474376: "paxtachi",
    15596342: "payariq",
    15589850: "samarqand_tumani",
    15590675: "toyloq",
    15590676: "urgut",
};

/** Xarita kengligi (viewBox birligida) va chetdagi bo'sh joy */
const WIDTH = 600;
const PADDING = 8;
/** Soddalashtirish: shundan kichik og'ish tashlab yuboriladi (viewBox birligida) */
const TOLERANCE = 0.9;

const input = process.argv[2];
if (!input) {
    console.error("Ishlatish: node scripts/samarqand-map.mjs samarqand.json");
    process.exit(1);
}

const relations = JSON.parse(readFileSync(input, "utf8")).elements.filter(
    (element) => element.type === "relation" && DISTRICTS[element.id],
);
const missing = Object.keys(DISTRICTS).filter((id) => !relations.some((rel) => String(rel.id) === id));
if (missing.length) {
    console.error("Topilmadi:", missing.join(", "));
    process.exit(1);
}

/* ------------------------------------------------------------ proyeksiya */

const members = relations.flatMap((rel) => rel.members.filter((m) => m.type === "way" && m.geometry));
const lats = members.flatMap((m) => m.geometry.map((p) => p.lat));
const lons = members.flatMap((m) => m.geometry.map((p) => p.lon));
const [minLat, maxLat, minLon, maxLon] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
// Teng masofali proyeksiya: shu kenglikda uzunlik darajasi qisqaroq
const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
const scale = (WIDTH - PADDING * 2) / ((maxLon - minLon) * kx);
const HEIGHT = Math.ceil((maxLat - minLat) * scale + PADDING * 2);

const project = ({ lat, lon }) => [PADDING + (lon - minLon) * kx * scale, PADDING + (maxLat - lat) * scale];

/* ------------------------------------------------------ soddalashtirish */

function simplify(points) {
    if (points.length <= 2) return points;
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    while (stack.length) {
        const [first, last] = stack.pop();
        const [ax, ay] = points[first];
        const [bx, by] = points[last];
        const length = Math.hypot(bx - ax, by - ay) || 1;
        let worst = 0;
        let index = -1;
        for (let i = first + 1; i < last; i += 1) {
            const [px, py] = points[i];
            const distance = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
            if (distance > worst) {
                worst = distance;
                index = i;
            }
        }
        if (worst > TOLERANCE && index > 0) {
            keep[index] = 1;
            stack.push([first, index], [index, last]);
        }
    }
    return points.filter((_, i) => keep[i]);
}

// Har bir chiziq bir marta — qo'shni tumanlarda bir xil bo'lishi uchun
const ways = new Map();
for (const member of members) {
    if (!ways.has(member.ref)) ways.set(member.ref, simplify(member.geometry.map(project)));
}

/* --------------------------------------------------- halqalarga yig'ish */

const key = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`;

function rings(rel, role) {
    const pool = rel.members
        .filter((m) => m.type === "way" && m.role === role && ways.has(m.ref))
        .map((m) => ways.get(m.ref));
    const result = [];
    while (pool.length) {
        let ring = [...pool.shift()];
        let grown = true;
        while (key(ring[0]) !== key(ring.at(-1)) && grown) {
            grown = false;
            for (let i = 0; i < pool.length; i += 1) {
                const way = pool[i];
                const tail = key(ring.at(-1));
                if (key(way[0]) === tail) ring = [...ring, ...way.slice(1)];
                else if (key(way.at(-1)) === tail) ring = [...ring, ...[...way].reverse().slice(1)];
                else continue;
                pool.splice(i, 1);
                grown = true;
                break;
            }
        }
        if (ring.length >= 4) result.push(ring);
    }
    return result;
}

const round = (value) => Math.round(value * 10) / 10;

function pathOf(ringList) {
    return ringList
        .map((ring) => {
            const points = ring.slice(0, -1).map(([x, y]) => [round(x), round(y)]);
            return `M${points.map(([x, y]) => `${x} ${y}`).join("L")}Z`;
        })
        .join("");
}

/** Halqaning maydoni va og'irlik markazi — yozuv va nuqta shu yerga qo'yiladi. */
function centroid(ring) {
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < ring.length - 1; i += 1) {
        const [x0, y0] = ring[i];
        const [x1, y1] = ring[i + 1];
        const cross = x0 * y1 - x1 * y0;
        area += cross;
        cx += (x0 + x1) * cross;
        cy += (y0 + y1) * cross;
    }
    area /= 2;
    return { area: Math.abs(area), x: cx / (6 * area), y: cy / (6 * area) };
}

const shapes = relations
    .map((rel) => {
        const outer = rings(rel, "outer");
        const inner = rings(rel, "inner");
        if (!outer.length) throw new Error(`${DISTRICTS[rel.id]}: chegara yopilmadi`);
        const main = outer.map(centroid).sort((a, b) => b.area - a.area)[0];
        return {
            key: DISTRICTS[rel.id],
            d: pathOf([...outer, ...inner]),
            cx: round(main.x),
            cy: round(main.y),
            area: main.area,
        };
    })
    // Kattalari avval, shaharlar eng ustida chizilsin
    .sort((a, b) => b.area - a.area)
    .map(({ key, d, cx, cy }) => ({ key, d, cx, cy }));

/* ------------------------------------------------------------- yozish */

const output = `/**
 * Samarqand viloyati tumanlari — SVG yo'llari.
 *
 * AVTOMATIK YASALGAN: \`node scripts/samarqand-map.mjs samarqand.json\`.
 * Qo'lda o'zgartirmang.
 *
 * Manba: © OpenStreetMap ishtirokchilari (ODbL), ${new Date().toISOString().slice(0, 10)}.
 */

export const MAP_WIDTH = ${WIDTH};
export const MAP_HEIGHT = ${HEIGHT};

export type DistrictShape = {
    /** Backenddagi \`SamarqandDistrict\` kaliti */
    key: string;
    d: string;
    /** Tumanning markazi — nuqta va oyna shu yerdan chiqadi */
    cx: number;
    cy: number;
};

export const DISTRICT_SHAPES: DistrictShape[] = ${JSON.stringify(shapes, null, 4)};
`;

const target = fileURLToPath(new URL("../components/home/district-map-data.ts", import.meta.url));
writeFileSync(target, output);
console.log(`Yozildi: ${target}`);
console.log(`Hajmi: ${(Buffer.byteLength(output) / 1024).toFixed(1)} KB, ${WIDTH}×${HEIGHT}, ${shapes.length} ta hudud`);

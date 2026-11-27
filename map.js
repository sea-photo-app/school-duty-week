// Post coordinates use the same drawing grid as the floor outlines.
const locations = [
  ["f1-canteen", 1, "Столовая", 330, 77],
  ["f1-corridor", 1, "Длинный коридор", 456, 175],
  ["f1-primary", 1, "Начальные классы", 145, 314],
  ["f1-wc", 1, "У туалета", 274, 324],
  ["f1-hall", 1, "Холл", 483, 326],
  ["f1-stairs-up", 1, "Низ лестницы на 2-й этаж", 407, 281],
  ["f2-corridor", 2, "Длинный коридор", 456, 175],
  ["f2-wing", 2, "Левое крыло", 145, 314],
  ["f2-wc", 2, "У туалета", 274, 324],
  ["f2-landing", 2, "Площадка перед лестницей", 379, 329],
  ["f2-stairs-down", 2, "Верх лестницы с 1-го этажа", 346, 281],
  ["f2-stairs-up", 2, "Низ лестницы на 3-й этаж", 407, 281],
  ["f3-corridor", 3, "Длинный коридор", 456, 175],
  ["f3-wing", 3, "Левое крыло", 145, 314],
  ["f3-wc", 3, "У туалета", 274, 324],
  ["f3-landing", 3, "Площадка перед лестницей", 379, 329],
  ["f3-stairs-down", 3, "Верх лестницы со 2-го этажа", 346, 281],
];

export const posts = locations.map(([id, floor, name]) => ({ id, floor, name }));

const ink = "#304653";
const paper = "#eff3f2";
const room = "#dbe5e8";
const passage = "#fbfcf8";
const accent = "#245fad";

function label(x, y, value, angle = 0) {
  const transform = angle ? ` transform="rotate(${angle} ${x} ${y})"` : "";
  return `<text x="${x}" y="${y}"${transform} text-anchor="middle" fill="${ink}" font-weight="500" font-size="12">${value}</text>`;
}

function area(x, y, w, h, color = room) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" stroke="${ink}" stroke-width="2.4"/>`;
}

function stairs(x1, x2, y1, y2, step) {
  let steps = "";
  for (let x = x1; x < x2; x += step) steps += `M${x} ${y1}V${y2}`;
  return `<path d="${steps}" fill="none" stroke="#94a8b3" stroke-width="1.2"/>`;
}

function northWing(floor) {
  if (floor === 3) return area(429, 21, 80, 77) + label(469, 62, "Класс");
  return [
    area(247, 21, 182, 77), area(429, 21, 159, 77, passage),
    area(509, 21, 79, 26), area(588, 21, 179, 77),
    label(338, floor === 1 ? 50 : 65, floor === 1 ? "Столовая" : "Актовый зал"),
    label(677, 65, floor === 1 ? "Спортзал" : "Библиотека"),
  ].join("");
}

function lowerWing(floor) {
  const base = [
    area(24, 264, 64, 83), stairs(31, 80, 271, 301, 7),
    label(56, 318, "Пожарная"), label(56, 334, "лестница"),
    area(88, 264, 241, 83, passage), area(24, 347, 305, 47),
    label(170, 375, "Классы"), area(232, 264, 97, 35), label(279, 286, "WC"),
    area(329, 264, 100, 35, passage), stairs(334, 425, 265, 298, 8),
    label(145, 286, floor === 1 ? "Начальные классы" : "Левое крыло"),
  ];
  if (floor === 1) {
    base.push(area(329, 347, 91, 47), area(510, 350, 76, 44), area(586, 264, 48, 130),
      label(375, 375, "Раздевалка"), label(550, 376, "Раздевалка"),
      label(615, 330, "Раздевалка", -90), label(484, 303, "Холл"));
  } else {
    base.push(area(329, 299, 100, 48, passage), area(329, 347, 180, 47),
      label(419, 375, "Классы"), area(509, 264, 125, 130), label(571, 333, "Классы"));
  }
  return base.join("");
}

function marker([id, , name, x, y], counts) {
  const count = Math.max(0, Math.trunc(Number(counts[id]) || 0));
  const title = count ? `${name}. Назначено: ${count}` : `${name}. Свободный пост`;
  return `<g transform="translate(${x} ${y})" data-post="${id}" tabindex="0" role="button" aria-label="${title}" style="cursor:pointer">
    <title>${title}</title><circle r="21" fill="transparent"/>
    <circle class="marker-focus" r="16" fill="none" stroke="${accent}" stroke-width="2" opacity="0"/>
    <circle r="11" fill="${count ? accent : passage}" stroke="${accent}" stroke-width="2.6"/>
    ${count ? `<text y="4.5" text-anchor="middle" font-size="13" font-weight="700" fill="white">${count}</text>` : ""}
  </g>`;
}

export function mapSvg(floor, counts = {}) {
  const level = Number(floor);
  if (![1, 2, 3].includes(level)) throw new RangeError("Этаж должен быть от 1 до 3");
  const markers = locations.filter(([, n]) => n === level).map(post => marker(post, counts));
  const outline = level === 3 ? "M429 21H509V264H634V394H24V264H429Z"
    : "M247 21H767V98H509V264H634V394H24V264H429V98H247Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 790 420" width="100%" style="height:auto;display:block;background:${paper}" role="group" aria-label="Карта, этаж ${level}" font-family="Inter,system-ui,sans-serif">
    <defs><pattern id="floor-grid-${level}" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#b6c8cc"/></pattern></defs>
    <style>[data-post]:is(:hover,:focus-visible) .marker-focus{opacity:1}</style>
    <rect width="790" height="420" fill="url(#floor-grid-${level})"/>
    <path d="${outline}" fill="${passage}" stroke-linejoin="round" stroke="${ink}" stroke-width="3"/>
    ${northWing(level)}
    ${area(486, 98, 23, 166)}${label(501, 182, "Классы", -90)}${label(456, 227, "Коридор", -90)}
    ${lowerWing(level)}
    ${markers.join("")}
  </svg>`;
}

/**
 * The plate and what lies on it: the photos, who took each one and under which licence, and the covered lid. Apart from the
 * drawings (art.ts), because the front door shows one plate too (src/apps/list.ts).
 */
export const el = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
export const plate = el(166, 172, 150, 148, '#000', 'opacity=".2"') + '<circle cx="160" cy="160" r="150" fill="#fffdf8"/><circle cx="160" cy="160" r="145" fill="none" stroke="var(--rim)" stroke-width="9"/><circle cx="160" cy="160" r="112" fill="#f1ece2"/><circle cx="162" cy="163" r="109" fill="#fbf8f1"/>';

/**
 * Real photos, by dinner. All from Wikimedia Commons, each cropped to a square (lit: also brightened) and checked against its
 * page there on Dec 22, 2026: every licence allows reuse with credit. The ShareAlike ones ask that a crop keeps the same
 * licence, and the credits say it does. near: what the photo shows differently. A dinner without a photo shows its drawing (art.ts), or a
 * covered plate.
 */
export const PHOTO = {
  santafe: { src: 'src/dinner/photos/santafe.jpg', by: "Sharon Chen", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Grilled_Chicken_Burrito_Bowl_6_(28365051003).jpg", near: "The photo is a chicken burrito bowl, a close match." },
  wraps: { lit: 1, src: 'src/dinner/photos/wraps.jpg', by: "A Healthier Michigan", license: "CC BY-SA 2.0", licurl: "https://creativecommons.org/licenses/by-sa/2.0/", url: "https://commons.wikimedia.org/wiki/File:Slow_Cooker_Asian_Chicken_Lettuce_Wraps_(36167537862).jpg", near: "The photo has a different dipping sauce." },
  salmon: { lit: 1, src: 'src/dinner/photos/salmon.jpg', by: "Gatorfan252525", license: "CC BY-SA 4.0", licurl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/wiki/File:Salmon_baked_in_an_oven_with_lemons.jpg", near: "The photo shows a whole side of salmon, without the vegetables." },
  minestrone: { lit: 1, src: 'src/dinner/photos/minestrone.jpg', by: "HaJunkiyada", license: "CC BY-SA 4.0", licurl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/wiki/File:Liat_Portal_for_Foodie_Disorder_-_Homemade_minestrone_soup.jpg", near: "The photo has pasta in it, and this one doesn’t." },
  quesadilla: { lit: 1, src: 'src/dinner/photos/quesadilla.jpg', by: "Popo le Chien", license: "CC BY-SA 3.0", licurl: "https://creativecommons.org/licenses/by-sa/3.0/", url: "https://commons.wikimedia.org/wiki/File:Quesadilla_2.jpg", near: "The photo shows cheese ones, without the beans." },
  tacos: { lit: 1, src: 'src/dinner/photos/tacos.jpg', by: "Horacio Cambeiro", license: "CC BY-SA 4.0", licurl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/wiki/File:Tacos_caseros_bien_cargados_carne_molida_salteada_con_morr%C3%B3n,_cebolla_y_especias,_coronados_con_tomate_fresco_y_salsa_suave_de_aj%C3%AD.jpg", near: "The photo shows soft tacos. These bake up crisp." },
  fajitas: { src: 'src/dinner/photos/fajitas.jpg', by: "jeffreyw", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Chicken_fajitas.jpg" },
  pizza: { lit: 1, src: 'src/dinner/photos/pizza.jpg', by: "Meg H", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Homemade-french-bread-pizza_(48871984103).jpg" },
  friedrice: { src: 'src/dinner/photos/friedrice.jpg', by: "Gkm563", license: "CC0", licurl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en", url: "https://commons.wikimedia.org/wiki/File:Vegetable_fried_rice_with_green_peas_and_carrots.jpg" },
  meatballs: { lit: 1, src: 'src/dinner/photos/meatballs.jpg', by: "rob_rob2001", license: "CC BY-SA 2.0", licurl: "https://creativecommons.org/licenses/by-sa/2.0/", url: "https://commons.wikimedia.org/wiki/File:Spaghetti_with_meatballs.jpg" },
  mac: { src: 'src/dinner/photos/mac.jpg', by: "Sumeet Jain", license: "CC BY-SA 2.0", licurl: "https://creativecommons.org/licenses/by-sa/2.0/", url: "https://commons.wikimedia.org/wiki/File:Macaroni_and_cheese_(2)_(cropped).jpg", near: "The photo uses shells." },
  honeychicken: { src: 'src/dinner/photos/honeychicken.jpg', by: "jeffreyw", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Orange_chicken_(16018067800).jpg", near: "The photo is orange chicken, a close match." },
  tomatopasta: { src: 'src/dinner/photos/tomatopasta.jpg', by: "Siddharthagandhi26", license: "CC BY-SA 4.0", licurl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/wiki/File:Penne_Pasta_cooked_in_Red_Sauce_and_Vodka.jpg", near: "The photo leaves out the spinach." },
  lomein: { lit: 1, src: 'src/dinner/photos/lomein.jpg', by: "Shristi Kapali", license: "CC BY-SA 4.0", licurl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/wiki/File:Chow_mein.jpg", near: "The photo is chow mein, a close match." },
  soup: { lit: 1, src: 'src/dinner/photos/soup.jpg', by: "Michele Frazier", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Broccoli_cheese_soup_2.jpg" },
  burger: { src: 'src/dinner/photos/burger.jpg', by: "Michele Frazier", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Hamburger_on_a_Homemade_Bun_(10497766623).jpg", near: "The photo is a thicker, unsmashed burger." },
  bbburger: { src: 'src/dinner/photos/bbburger.jpg', by: "Bing", license: "CC BY 2.0", licurl: "https://creativecommons.org/licenses/by/2.0/", url: "https://commons.wikimedia.org/wiki/File:Black_bean_burger_with_home_fries.jpg" },
  potatoes: { lit: 1, src: 'src/dinner/photos/potatoes.jpg', by: "Guido Arnold", license: "CC BY-SA 4.0", licurl: "https://creativecommons.org/licenses/by-sa/4.0/", url: "https://commons.wikimedia.org/wiki/File:Potato-gratin.jpg" },
};
let clip = 0;
/** The inside of a 320x320 SVG: a photo on the enamel plate. @param p one of PHOTO */
export const photoPlate = (p: {src: string}) => { const n = ++clip; return `${plate}<clipPath id="ph${n}"><circle cx="160" cy="160" r="137"/></clipPath><image href="${p.src}" x="23" y="23" width="274" height="274" preserveAspectRatio="xMidYMid slice" clip-path="url(#ph${n})"/>`; };
/** The covered plate of the hand-over screen; on the results it lifts off the match. */
export const LID = '<g class="lid"><ellipse cx="166" cy="226" rx="142" ry="20" fill="#000" opacity=".18"/><path d="M26 214 C26 126 84 66 160 66 S294 126 294 214Z" fill="#c9d3dd"/><path d="M26 214 C26 126 84 66 160 66 C112 92 82 146 82 214Z" fill="#e6ecf1"/><path d="M232 214 C236 150 214 100 182 70 C246 82 294 136 294 214Z" fill="#a9b6c3"/><path d="M58 186 C64 142 88 110 118 94" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/><rect x="14" y="208" width="292" height="18" rx="9" fill="#93a1af"/><rect x="14" y="208" width="292" height="7" rx="3.5" fill="#dde4ea"/><circle cx="160" cy="52" r="17" fill="#a9b6c3"/><circle cx="155" cy="47" r="7" fill="#eef2f5"/></g>';
const near = id => PHOTO[id]?.near ? ' ' + PHOTO[id].near : '';
/** Who took the photo, its licence and what was done to it. */
export const credit = (id, note = near(id)) => PHOTO[id] ? ` Photo by <a href="${PHOTO[id].url}" target="_blank" rel="noopener">${PHOTO[id].by}</a>, <a href="${PHOTO[id].licurl}" target="_blank" rel="noopener">${PHOTO[id].license}</a>, cropped${PHOTO[id].lit ? ' and brightened' : ''}.${note && ' ' + note.trim()}` : '';

// ===== PIXEL ICONS — 12×12 bitmaps drawn to small canvases, scaled up with hard edges.
const C = { o: '#05060a', w: '#f1e4bd', g: '#d9a441', d: '#8a6a34', b: '#6f9fb5', n: '#7fb86a', r: '#c8604f' };
const ART = {
  log: ['............', '.oooooooooo.', '.oddddddddo.', '.odwwwwwwdo.', '.odwoooowdo.', '.odwwwwwwdo.', '.odwooowwdo.', '.odwwwwwwdo.', '.odddgddddo.', '.oooogooooo.', '.....g......', '............'],
  bag: ['............', '....oooo....', '...od..do...', '..oooooooo..', '.oddddddddo.', '.odggggggdo.', '.oddddddddo.', '.oddowwoddo.', '.oddowwoddo.', '.oddddddddo.', '..oooooooo..', '............'],
  map: ['............', '............', 'oooooooooooo', 'owwodwwdowwo', 'owwodwwdorwo', 'ownodwrdrwwo', 'owwndrwdrwwo', 'owwodnrdowwo', 'owwodrwdowbo', 'oooooooooooo', '............', '............'],
  sneak: ['............', '............', '....oooo....', '..oowwwwoo..', '.owwobbowwo.', 'owwobwobowwo', 'owwobbbbowwo', '.owwobbowwo.', '..oowwwwoo..', '....oooo....', '............', '............'],
  scout: ['............', '....gg.gg...', '....gg.gg...', '.gg.......gg', '.gg.......gg', '............', '....gggg....', '...gggggg...', '..gggggggg..', '..gggggggg..', '...gg..gg...', '............'],
  compass: ['....oooo....', '..oowwwwoo..', '.owwwrrwwwo.', '.owwwrrwwwo.', 'owwwwrrwwwwo', 'owwwwoowwwwo', 'owwwwbbwwwwo', 'owwwwbbwwwwo', '.owwwbbwwwo.', '.owwwwwwwwo.', '..oowwwwoo..', '....oooo....'],
  menu: ['............', '.....oo.....', '..oo.ww.oo..', '..owwwwwwo..', '...wwoowwo..', '.owwo..owwo.', '.owwo..owwo.', '..owwoowwo..', '..owwwwwwo..', '..oo.ww.oo..', '.....oo.....', '............'],
  question: ['............', '...oooooo...', '..oggggggo..', '..ogo..oggo.', '..oo...oggo.', '......oggo..', '.....oggo...', '.....ogo....', '.....ooo....', '.....oo.....', '.....ogo....', '.....ooo....'],
  mark: ['oooooooooooo', 'oggggggggggo', '.oggwwwwggo.', '.oggwwwwggo.', '..oggwwggo..', '..oggggggo..', '...oggggo...', '...oggggo...', '....oggo....', '....oggo....', '.....oo.....', '.....oo.....'],
};
const cache = {};
export function icon(name) {
  if (!cache[name]) {
    const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d');
    ART[name].forEach((row, y) => [...row].forEach((k, x) => { if (C[k]) { g.fillStyle = C[k]; g.fillRect(x, y, 1, 1); } }));
    cache[name] = c.toDataURL();
  }
  return `<img class="px" src="${cache[name]}" alt="">`;
}

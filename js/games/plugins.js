// Games that load on demand (their code, art and CSS arrive with import() only when the game starts, so the lobby stays light).
// One small registry so the shared screens (TV, phone, final results) treat them all the same way.
//   tv(stage, room)  -> { update(s), destroy() }       TV screen (the TV hosts the room and can read room.rt.sim)
//   phone(root, ctx) -> { update(s), onRt(m), destroy() } phone controller; ctx = { send, getState, top }
// Final-screen text: the sim's summary may carry p.detail[id], p.sub and p.again; otherwise the hooks below are used.
import { B4, lazyTV, lazyPhone } from './extra.js';
import { lazyMount } from '../flow.js';

const word = (file, fn) => () => import(file).then(m => m.ready.then(() => m));
export const PLUG = {
  golf: { ...B4.golf, tv: (st, room) => lazyTV('golf', st, room), phone: (root, ctx) => lazyPhone('golf', root, ctx) },
  hockey: { ...B4.hockey, tv: (st, room) => lazyTV('hockey', st, room), phone: (root, ctx) => lazyPhone('hockey', root, ctx) },
  doodle: { again: 'Play again', tv: (st, room) => lazyMount(word('../wordtv.js'), m => m.mountWordTV(st, room)),
    phone: (root, ctx) => lazyMount(word('../wordphone.js'), m => m.mountWordPhone(root, ctx)) },
  rope: { again: 'Rematch', tv: (st, room) => lazyMount(word('../ropeplay.js'), m => m.mountRopeTV(st, room)),
    phone: (root, ctx) => lazyMount(word('../ropeplay.js'), m => m.mountRopePhone(root, ctx)) },
  balloon: { again: 'Pump again', tv: (st, room) => lazyMount(word('../balloonplay.js'), m => m.mountBalloonTV(st, room)),
    phone: (root, ctx) => lazyMount(word('../balloonplay.js'), m => m.mountBalloonPhone(root, ctx)) },
  papertoss: { again: 'Toss again', tv: (st, room) => lazyMount(word('../papertossplay.js'), m => m.mountPaperTossTV(st, room)),
    phone: (root, ctx) => lazyMount(word('../papertossplay.js'), m => m.mountPaperTossPhone(root, ctx)) },
  quickdraw: { again: 'Draw again', tv: (st, room) => lazyMount(word('../quickdrawplay.js'), m => m.mountQuickDrawTV(st, room)),
    phone: (root, ctx) => lazyMount(word('../quickdrawplay.js'), m => m.mountQuickDrawPhone(root, ctx)) },
  swarm: { again: 'Play again', tv: (st, room) => lazyMount(word('../swarmplay.js'), m => m.mountSwarmTV(st, room)),
    phone: (root, ctx) => lazyMount(word('../swarmplay.js'), m => m.mountSwarmPhone(root, ctx)) },
};
export const plugDetail = (p, id) => p.detail?.[id] ?? PLUG[p.game]?.detail?.(p, id);
export const plugSub = (p) => p.sub ?? PLUG[p.game]?.sub?.(p);
export const plugAgain = (p) => p.again || PLUG[p.game]?.again;

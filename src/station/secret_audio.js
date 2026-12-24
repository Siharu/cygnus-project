// Original encounter motif and physical cues. Each voice is a finite,
// bus-routed layer; no AudioContext, timers or global volume changes here.
const noise = (at,len,hz,q,level,attack=.015) => ({at,len,hz,q,level,attack});
const tone = (at,len,hz,to,level,shape='sine',attack=.012) => ({at,len,hz,to,level,shape,attack});

// Three related intervals, decreasing space between phrases. The score has
// no predictive information about the next attack: honest tells always have
// distinct, physical sound in the effects bus (and a visual ground contour).
export const SECRET_MUSIC_CUES = Object.freeze({
  secretPulse1: [
    tone(0,.68,55,54,.034),tone(.04,.54,116.54,115.9,.016,'triangle',.08),
    tone(.28,.52,164.81,164.2,.010,'sine',.12)
  ],
  secretPulse2: [
    tone(0,.48,55,53,.036),tone(.035,.55,116.54,114.8,.015,'triangle',.045),
    tone(.18,.32,174.61,173.9,.015,'sine',.034),tone(.41,.38,164.81,164.2,.012)
  ],
  secretPulse3: [
    tone(0,.37,55,52,.036),tone(.018,.33,110,108.3,.019,'triangle',.025),
    tone(.20,.37,116.54,115.7,.019,'sine',.06),tone(.39,.31,155.56,154.4,.013),
    tone(.55,.27,164.81,162.7,.015,'triangle',.025)
  ],
  secretResolve: [tone(0,1.6,55,55,.021,'sine',.24),tone(.22,1.48,164.81,164.81,.009,'sine',.22),
    tone(.48,1.25,220,220,.006,'sine',.37)]
});

export const SECRET_EFFECT_CUES = Object.freeze({
  // Little sound before the descent; leave room for the ambient drop.
  secretOmen: [noise(0,.65,230,.9,.017,.20),tone(.12,.95,88,58,.022,'sine',.30)],
  secretLand: [
    tone(0,.65,108,30,.112,'sine',.018),noise(.02,.32,420,1.1,.067,.010),
    noise(.025,.45,1380,.7,.048,.012),noise(.14,.58,2300,.7,.023,.025),
    tone(.075,.53,162,71,.035,'triangle',.022)
  ],
  secretFeint: [noise(0,.16,710,1.2,.022,.028),noise(.08,.10,1150,1.4,.012,.027)],
  secretSweepTell: [
    noise(0,.28,650,1.0,.046,.035),
    tone(.035,.36,94,142,.048,'triangle',.038),noise(.19,.14,1950,2.1,.030,.014)
  ],
  secretLineTell: [
    noise(0,.16,1030,1.6,.034,.019),tone(.025,.22,140,76,.043,'triangle',.01),
    noise(.16,.15,1190,1.8,.027,.018),tone(.18,.23,152,76,.035,'triangle',.012)
  ],
  secretRingTell: [
    tone(0,.58,68,108,.053,'sine',.07),noise(.055,.34,460,1.4,.045,.08),
    noise(.16,.36,800,1.7,.036,.045),tone(.23,.30,211,234,.021,'triangle',.052)
  ],
  secretCircleTell: [
    noise(0,.41,1260,1.2,.041,.065),tone(.07,.43,182,86,.045,'triangle',.06),
    noise(.19,.28,2200,1.25,.029,.055)
  ],
  // Individual physical release sounds preserve the anticipation rhythm
  // even when chained. The dodge chime is short, clear, and only triggered
  // by the authoritative evasive contact (never by pressing roll alone).
  secretCommitSweep: [noise(0,.19,1650,1.05,.050,.008),tone(.022,.20,179,91,.031,'triangle',.008)],
  secretCommitLane: [noise(0,.22,820,.85,.050,.006),tone(.01,.21,89,130,.039,'triangle',.009)],
  secretCommitRing: [tone(0,.24,132,47,.052,'sine',.008),noise(.032,.22,510,1.2,.032,.009)],
  secretCommitLeap: [noise(0,.25,1970,.85,.047,.015),tone(.04,.20,218,96,.029,'triangle',.013)],
  secretRollCounter: [tone(0,.17,262,392,.032,'triangle',.009),tone(.055,.16,392,523,.023,'sine',.009)],
  secretImpact: [
    tone(0,.26,129,49,.090,'sine',.008),noise(.008,.19,690,1.3,.063,.008),
    noise(.032,.31,2040,.8,.035,.04),tone(.08,.18,188,89,.021,'triangle',.016)
  ],
  secretHurt: [noise(0,.15,540,1.3,.042,.01),tone(.008,.20,132,61,.046,'sine',.012)],
  secretRecover: [noise(0,.30,560,.9,.031,.04),tone(.09,.40,102,83,.028,'triangle',.072),
    noise(.11,.30,1290,.85,.020,.09)],
  secretGuard: [noise(0,.09,920,3,.027,.008),tone(0,.17,226,182,.038,'triangle',.011)],
  secretRiposte: [tone(0,.23,172,58,.081,'sine',.008),noise(.013,.18,1480,1.8,.061,.008),tone(.028,.13,329,155,.032,'triangle',.008)],
  secretStrike: [tone(0,.26,128,47,.078,'sine',.008),noise(.013,.26,610,.95,.068,.01),
    noise(.05,.25,1700,.7,.040,.018),tone(.06,.31,156,90,.025,'triangle',.02)],
  secretPhase: [
    noise(0,.63,570,.95,.047,.14),noise(.12,.56,1120,2,.043,.08),
    tone(0,.85,88,53,.060,'triangle',.12),tone(.21,.72,156,76,.034,'sine',.12),
    noise(.44,.37,380,1.1,.031,.04)
  ]
});

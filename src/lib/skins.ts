import { type Side, other } from '../../shared/board'
import { BOARDS, EFFECTS, type Look, shownColour } from '../../shared/catalog'
import type { GameState, Move } from '../../shared/rules'

type Layers = { light?: string; dark?: string; frame?: string }

const edges = (c: string, w: string) =>
  [
    `linear-gradient(${c} 0 0) 0 0 / 100% ${w} no-repeat`,
    `linear-gradient(${c} 0 0) 0 100% / 100% ${w} no-repeat`,
    `linear-gradient(${c} 0 0) 0 0 / ${w} 100% no-repeat`,
    `linear-gradient(${c} 0 0) 100% 0 / ${w} 100% no-repeat`,
  ].join(', ')

const TEXTURES: Record<string, Layers> = {
  pastel: {
    light: 'radial-gradient(circle, #ffffffb3 0 9%, #0000 10%) 0 0 / 50% 50%',
    dark: 'radial-gradient(circle at 30% 30%, #ffffff99 0 7%, #0000 8%), radial-gradient(circle at 70% 68%, #fff4b0cc 0 9%, #0000 10%)',
    frame: 'repeating-linear-gradient(45deg, #ffffff40 0 8px, #0000 8px 16px)',
  },
  chalk: {
    light: 'radial-gradient(ellipse at 30% 40%, #ffffff1f, #0000 60%), repeating-linear-gradient(170deg, #0000 0 9px, #ffffff0d 9px 10px)',
    dark: `${edges('#ffffff38', '1px')}, radial-gradient(ellipse at 65% 60%, #ffffff17, #0000 55%), linear-gradient(45deg, #0000 47%, #ffffff1a 48% 52%, #0000 53%)`,
    frame: 'linear-gradient(#0000 calc(100% - 7px), #e9e4d6 calc(100% - 7px) calc(100% - 4px), #0000 calc(100% - 4px)), repeating-linear-gradient(90deg, #0000 0 22px, #00000014 22px 24px)',
  },
  bamboo: {
    light: 'repeating-linear-gradient(90deg, #0000 0 20%, #9fbf6a33 20% 23%)',
    dark: 'linear-gradient(#0000 44%, #3f5f1f 44% 50%, #c7dc8a66 50% 53%, #0000 53%), repeating-linear-gradient(90deg, #0000 0 22%, #ffffff2e 22% 27%, #0000 27% 33%, #00000026 33% 35%)',
    frame: 'repeating-linear-gradient(90deg, #0000 0 46px, #2f4519 46px 49px, #8fb15a55 49px 51px)',
  },
  beach: {
    light: 'radial-gradient(#c9a86a 0.8px, #0000 1.2px) 0 0 / 7px 7px, radial-gradient(#fff8 0.8px, #0000 1.2px) 3px 4px / 9px 9px',
    dark: 'radial-gradient(ellipse 30% 22% at 50% 100%, #0000 62%, #ffffffaa 66% 76%, #0000 80%) 0 0 / 50% 34%, linear-gradient(#ffffff26, #0000 60%)',
    frame: 'repeating-linear-gradient(135deg, #0000 0 5px, #8a6630 5px 7px), linear-gradient(#e7c27f, #a87a36)',
  },
  marble: {
    light: 'linear-gradient(115deg, #0000 38%, #a9a9a466 40%, #0000 43%), linear-gradient(35deg, #0000 62%, #9b9b9655 63.5%, #0000 66%), linear-gradient(160deg, #0000 15%, #b5b5b044 17%, #0000 19%)',
    dark: 'linear-gradient(120deg, #0000 30%, #ffffff40 32%, #0000 35%), linear-gradient(50deg, #0000 58%, #ffffff33 59.5%, #0000 62%), linear-gradient(10deg, #0000 80%, #ffffff26 82%, #0000 84%)',
    frame: 'linear-gradient(125deg, #0000 40%, #ffffff1f 42%, #0000 45%), linear-gradient(60deg, #0000 70%, #ffffff17 72%, #0000 74%)',
  },
  neon: {
    light: 'linear-gradient(#ff2fd655 0 0) 0 0 / 100% 1px no-repeat, linear-gradient(#ff2fd655 0 0) 0 0 / 1px 100% no-repeat, radial-gradient(#ff2fd61a, #0000 70%)',
    dark: `${edges('#00e5ff', '2px')}, ${edges('#00e5ff55', '5px')}, radial-gradient(#00e5ff26, #0000 72%)`,
    frame: 'linear-gradient(90deg, #ff2fd6, #00e5ff 50%, #ff2fd6)',
  },
  sakura: {
    light: 'radial-gradient(ellipse 9% 6% at 25% 30%, #f4a3bccc 70%, #0000 100%), radial-gradient(ellipse 6% 9% at 72% 70%, #f7b9cccc 70%, #0000 100%)',
    dark: 'radial-gradient(circle at 50% 50%, #fff3a8 0 5%, #0000 6%), radial-gradient(circle at 50% 36%, #fff 0 9%, #0000 10%), radial-gradient(circle at 63% 46%, #fff 0 9%, #0000 10%), radial-gradient(circle at 58% 62%, #fff 0 9%, #0000 10%), radial-gradient(circle at 42% 62%, #fff 0 9%, #0000 10%), radial-gradient(circle at 37% 46%, #fff 0 9%, #0000 10%)',
    frame: 'radial-gradient(circle at 12% 30%, #ffd1dd 0 3px, #0000 4px) 0 0 / 34px 34px, linear-gradient(160deg, #0000 45%, #5a2d3a66 46% 49%, #0000 50%)',
  },
  thaigold: {
    light: 'linear-gradient(45deg, #0000 46%, #8f1d1d66 47% 53%, #0000 54%), linear-gradient(-45deg, #0000 46%, #8f1d1d66 47% 53%, #0000 54%), radial-gradient(circle, #8f1d1d88 0 8%, #0000 9%)',
    dark: `${edges('#f3d27a', '2px')}, radial-gradient(circle, #f3d27a 0 7%, #0000 8%), conic-gradient(from 45deg at 50% 50%, #f3d27a55 0 25%, #0000 0 50%, #f3d27a55 0 75%, #0000 0) 50% 50% / 46% 46% no-repeat, radial-gradient(#0000 55%, #f3d27a33 56% 60%, #0000 61%)`,
    frame: 'repeating-linear-gradient(90deg, #0000 0 10px, #8f1d1d 10px 12px, #0000 12px 22px), linear-gradient(#0000 30%, #8f1d1d 30% 34%, #0000 34% 66%, #8f1d1d 66% 70%, #0000 70%)',
  },
}

const layer = (texture: string | undefined, base: string) => (texture ? `${texture}, ${base}` : base)

export function boardVars(id: string): string {
  const b = BOARDS.find(x => x.id === id) ?? BOARDS[0]
  const t = TEXTURES[b.id] ?? {}
  return `--board-light: ${layer(t.light, b.light)}; --board-dark: ${layer(t.dark, b.dark)}; --frame: ${layer(t.frame, b.frame)}`
}

export function looksFor(me: Side, mine: Look, theirs: Look): Record<Side, Look> {
  return { [me]: mine, [other(me)]: { ...theirs, colour: shownColour(theirs, mine) } } as Record<Side, Look>
}

export function moverEffect(s: GameState, m: Move | null, looks: Record<Side, Look>): string | null {
  const owner = m && s.board[m.path[m.path.length - 1]]?.side
  if (!owner) return null
  return EFFECTS.find(e => e.id === looks[owner].effect)?.particle ?? null
}

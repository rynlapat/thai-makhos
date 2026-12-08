<script lang="ts">
  import { COLOURS, type Look, PIECES } from '../../shared/catalog'

  let { look, king = false }: { look: Look; king?: boolean } = $props()

  const skin = $derived(PIECES.find(p => p.id === look.piece) ?? PIECES[0])
  const colour = $derived(COLOURS[look.colour] ?? COLOURS.green)
</script>

<span class="piece {skin.shape}" class:gold={skin.goldRim} class:king style:--c={colour.fill} style:--r={colour.rim}>
  {#if skin.shape === 'disc' && skin.face}<span class="face">{skin.face}</span>{/if}
  {#if king}<span class="crown">👑</span>{/if}
</span>

<style>
  .piece {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    container-type: size;
  }

  .piece > span {
    grid-area: 1 / 1;
    line-height: 1;
  }

  .cap {
    background:
      radial-gradient(circle at 34% 28%, #ffffff66 0 7%, #ffffff00 30%),
      radial-gradient(circle at 50% 50%, var(--c) 0 49%, var(--r) 51% 56%, var(--c) 58% 70%, #0000 71%),
      repeating-conic-gradient(var(--c) 0 5deg, var(--r) 0 10deg);
    mask:
      radial-gradient(closest-side, #000 88%, #0000 89%),
      repeating-conic-gradient(#000 0 6deg, #0000 0 10deg);
  }

  .disc {
    --rim: var(--r);
    background:
      radial-gradient(ellipse 48% 34% at 40% 26%, #ffffff8c, #ffffff00 70%),
      radial-gradient(circle closest-side, var(--c) 0 64%, #00000026 70%, var(--c) 73% 80%, #0000 82%),
      radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--rim), #fff 35%), var(--rim) 60%, color-mix(in srgb, var(--rim), #000 30%));
    box-shadow: inset 0 -2px 2px #00000040;
  }

  .gold {
    --rim: #d4a12a;
  }

  .face {
    color: var(--r);
    font-size: 50cqi;
    font-weight: 800;
    filter: drop-shadow(0 1px 0 #0000004d);
  }

  .king .face {
    font-size: 32cqi;
    transform: translateY(55%);
  }

  .king .face + .crown {
    font-size: 40cqi;
    transform: translateY(-42%);
  }

  .crown {
    font-size: 48cqi;
    filter: drop-shadow(0 1px 0 #0006);
  }
</style>

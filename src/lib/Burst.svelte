<script lang="ts">
  import { colOf, rowOf } from '../../shared/board'

  let { particle, at, flip }: { particle: string; at: number[]; flip: boolean } = $props()

  const COUNT = 7
  const HOP = 200
  const dust = $derived(particle === 'gold dots')
  const spot = (s: number) => (flip ? 63 - s : s)
  const spark = (i: number, k: number) => {
    const a = ((k + i * 0.5) / COUNT) * 2 * Math.PI
    const d = 45 + ((k * 37 + i * 11) % 30)
    return `--dx: ${(Math.cos(a) * d).toFixed(1)}cqi; --dy: ${(Math.sin(a) * d).toFixed(1)}cqi; --spin: ${(k % 2 ? 1 : -1) * (40 + k * 15)}deg`
  }
</script>

<div class="burst" aria-hidden="true">
  {#each at as s, i (i)}
    <div
      class="square"
      style:left="{colOf(spot(s)) * 12.5}%"
      style:top="{rowOf(spot(s)) * 12.5}%"
      style:--delay="{(i + 1) * HOP - 60}ms"
    >
      {#each { length: COUNT }, k (k)}
        <span class="bit" class:dust style={spark(i, k)}>{dust ? '' : particle}</span>
      {/each}
    </div>
  {/each}
</div>

<style>
  .burst {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
    overflow: hidden;
  }

  .square {
    position: absolute;
    display: grid;
    place-items: center;
    width: 12.5%;
    height: 12.5%;
    container-type: size;
  }

  .bit {
    grid-area: 1 / 1;
    font-size: 34cqi;
    line-height: 1;
    opacity: 0;
    animation: spread 700ms ease-out var(--delay) both;
  }

  .dust {
    width: 14cqi;
    height: 14cqi;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff6c2, #f5c542 45%, #b8860b);
    box-shadow: 0 0 6px #ffd84dcc;
  }

  @keyframes spread {
    0% {
      opacity: 1;
      transform: translate(0, 0) scale(0.4) rotate(0);
    }

    25% {
      opacity: 1;
    }

    100% {
      opacity: 0;
      transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--spin));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .burst {
      display: none;
    }
  }
</style>

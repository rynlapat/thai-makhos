<script lang="ts">
  import type { Side } from '../../shared/board'

  let { side, king = false }: { side: Side; king?: boolean } = $props()
</script>

<span class="cap {side}">
  {#if king}<span class="crown">👑</span>{/if}
</span>

<style>
  .cap {
    --c: var(--cap-south);
    --r: var(--cap-south-rim);
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    container-type: size;
    background:
      radial-gradient(circle at 34% 28%, #ffffff66 0 7%, #ffffff00 30%),
      radial-gradient(circle at 50% 50%, var(--c) 0 49%, var(--r) 51% 56%, var(--c) 58% 70%, #0000 71%),
      repeating-conic-gradient(var(--c) 0 5deg, var(--r) 0 10deg);
    mask:
      radial-gradient(closest-side, #000 88%, #0000 89%),
      repeating-conic-gradient(#000 0 6deg, #0000 0 10deg);
  }

  .north {
    --c: var(--cap-north);
    --r: var(--cap-north-rim);
  }

  .crown {
    font-size: 48cqi;
    line-height: 1;
    filter: drop-shadow(0 1px 0 #0006);
  }
</style>

<script lang="ts">
  import { type Emote, EMOTES } from '../../shared/emotes'

  let { onemote }: { onemote: (e: Emote) => void } = $props()
</script>

<div class="emotes" role="group" aria-label="ท่าทาง">
  {#each EMOTES as e (e.id)}
    <button aria-label={e.label} title={e.label} onclick={() => onemote(e.id)}>{e.emoji}</button>
  {/each}
</div>

<style>
  .emotes {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 6px;
  }

  button {
    height: 44px;
    border: 0;
    border-radius: 12px;
    background: #ffffff1f;
    box-shadow:
      inset 0 1px 0 #ffffff1a,
      0 2px 0 #00000033;
    font-size: 22px;
    line-height: 1;
    transition: transform 0.12s, background 0.12s;
  }

  button:hover {
    background: #ffffff2e;
  }

  button:active {
    transform: translateY(2px) scale(0.94);
    box-shadow: inset 0 1px 0 #ffffff1a;
  }

  @media (prefers-reduced-motion: reduce) {
    button {
      transition: none;
    }
  }
</style>

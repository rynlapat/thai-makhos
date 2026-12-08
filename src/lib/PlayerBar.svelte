<script lang="ts">
  import { type Emote, EMOTES } from '../../shared/emotes'

  let {
    avatar,
    name,
    status = '',
    detail = '',
    bubble,
    bubbleId,
    active = false,
  }: {
    avatar: string
    name: string
    status?: string
    detail?: string
    bubble: Emote | null
    bubbleId: number
    active?: boolean
  } = $props()

  const shown = $derived(EMOTES.find(e => e.id === bubble))
</script>

<div class="bar" class:active>
  {#key bubbleId}
    <span class="avatar g-{bubble ?? 'none'}" aria-hidden="true">{avatar}</span>
  {/key}
  <div class="who">
    <b>{name}</b>
    <span class="status"><span aria-live="polite">{status}</span>{#if detail}&nbsp;<span>{detail}</span>{/if}</span>
  </div>
  <span class="slot" aria-live="polite">
    {#if shown}
      {#key bubbleId}
        <span class="bubble" role="img" aria-label="{name} {shown.label}">{shown.emoji}</span>
      {/key}
    {/if}
  </span>
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    padding: 6px 12px 6px 8px;
    border-radius: 16px;
    background: #00000014;
    box-shadow: inset 0 0 0 1px #ffffff0f;
    transition: background 0.25s;
  }

  .active {
    background: #00000033;
    box-shadow:
      inset 0 0 0 1px #ffffff1f,
      inset 3px 0 0 var(--glow);
  }

  .avatar {
    display: grid;
    place-items: center;
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 40%, #fff3df33, #fff3df12);
    font-size: 26px;
    line-height: 1;
    transform-origin: 50% 90%;
  }

  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }

  b {
    font-size: 1.02rem;
    font-weight: 700;
  }

  .status {
    min-height: 1.25em;
    font-size: 0.8rem;
    opacity: 0.72;
  }

  .slot {
    display: flex;
    padding-left: 4px;
  }

  .bubble {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 34px;
    height: 34px;
    padding: 0 6px;
    border-radius: 14px;
    background: var(--text);
    box-shadow: 0 3px 8px #0000004d;
    font-size: 21px;
    line-height: 1;
    animation: pop 0.32s cubic-bezier(0.3, 1.6, 0.5, 1) both;
  }

  .bubble::before {
    content: '';
    position: absolute;
    left: -5px;
    top: 50%;
    width: 10px;
    height: 10px;
    background: var(--text);
    transform: translateY(-50%) rotate(45deg);
    border-radius: 2px;
  }

  @keyframes pop {
    from {
      transform: scale(0.3);
      opacity: 0;
    }
  }

  .g-laugh {
    animation: shake 0.5s ease-in-out 2;
  }

  .g-shock {
    animation: jump 0.55s ease-out;
  }

  .g-think {
    animation: tilt 1.2s ease-in-out;
  }

  .g-wai {
    animation: bow 1s ease-in-out;
  }

  .g-slam {
    animation: bump 0.45s ease-in 2;
  }

  .g-thumbs {
    animation: nod 0.6s ease-in-out;
  }

  @keyframes shake {
    25% {
      transform: rotate(-12deg);
    }
    75% {
      transform: rotate(12deg);
    }
  }

  @keyframes jump {
    35% {
      transform: translateY(-14px) scale(1.08);
    }
    60% {
      transform: translateY(0) scale(1.1, 0.9);
    }
  }

  @keyframes tilt {
    20%,
    80% {
      transform: rotate(-16deg);
    }
  }

  @keyframes bow {
    30%,
    65% {
      transform: perspective(90px) rotateX(34deg) translateY(4px) scale(0.94);
    }
  }

  @keyframes bump {
    40% {
      transform: translateY(-6px);
    }
    60% {
      transform: translateY(3px) scale(1.12, 0.86);
    }
  }

  @keyframes nod {
    40% {
      transform: scale(1.18) rotate(-6deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .avatar,
    .bubble {
      animation: none;
    }
  }
</style>

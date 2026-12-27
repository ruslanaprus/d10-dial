<script module lang="ts">
  const paths = {
    sun: 'M12 3v1m0 16v1M3 12h1m16 0h1M5.6 5.6l.7.7m11.4 11.4.7.7M5.6 18.4l.7-.7M17.7 6.3l.7-.7M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    moon: 'M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z',
    monitor: 'M4 4h16a1 1 0 0 1 1 1v11H3V5a1 1 0 0 1 1-1Zm4 17h8m-4-5v5',
    download: 'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',
    arrow: 'M5 12h14m-5-5 5 5-5 5',
    expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
    close: 'm6 6 12 12M6 18 18 6',
    globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
    check: 'm5 12 4 4L19 6',
    clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 8',
    settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
    palette: 'M12 2a10 10 0 1 0 0 20c2 0 2-2.4 1-3.9-1.8-2.5 0-4.2 2-4.2h3Q22 14 22 10C22 5.5 17.5 2 12 2ZM6.4 12H6m3-4-.2.1m4-1h.3M17 10h.2',
    down: 'M6 9l6 6 6-6',
    both: 'M4 3H20Q22 3 22 5V19Q22 21 20 21H4Q2 21 2 19V5Q2 3 4 3ZM12 3V21',
    digits: 'M3 8l2-2v12m4-10a3 3 0 0 1 6 0c0 4-6 5-6 10h6m3-12h3v4h-2m2 0v7h-3',
    terminal: 'M4 5l7 7-7 7M13 19h7',
    layout: 'M3 4h18v16H3z M12 4v16 M12 12h9',
    pin: 'M12 22C8 18 4 13 4 10a8 8 0 1 1 16 0C20 13 16 18 12 22ZM9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    play: 'M7 4l13 8-13 8z',
    exit: 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6'
  };
</script>

<script lang="ts">
  let { name, size = 20 }: { name: keyof typeof paths; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={paths[name]} />
</svg>

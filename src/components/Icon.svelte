<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number } = $props();
  const paths: Record<string, string> = {
    sun: 'M12 3v1m0 16v1M3 12h1m16 0h1M5.6 5.6l.7.7m11.4 11.4.7.7M5.6 18.4l.7-.7M17.7 6.3l.7-.7M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    moon: 'M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z',
    monitor: 'M4 4h16a1 1 0 0 1 1 1v11H3V5a1 1 0 0 1 1-1Zm4 17h8m-4-5v5',
    download: 'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',
    arrow: 'M5 12h14m-5-5 5 5-5 5',
    expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
    close: 'm6 6 12 12M6 18 18 6',
    globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
    chevron: 'm9 5 7 7-7 7',
    check: 'm5 12 4 4L19 6',
    sound: 'M11 4 6 8H3v8h3l5 4V4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    motion: 'M3 7h9a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 17h5',
    cat: 'M5 12 4 3l6 4h4l6-4-1 9c3 8-17 8-14 0Zm3 0h.01M16 12h.01m-5 3 1 1 1-1',
    clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 8',
    offline: 'm4 4 16 16M2 8a17 17 0 0 1 4-2m4-1a17 17 0 0 1 12 3M5 12a11 11 0 0 1 5-2m4 0a11 11 0 0 1 5 2m-11 4a6 6 0 0 1 8 0m-4 4h.01',
    settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
    leaf: 'M20 3C8 3 2 8 5 15c5 9 15 1 15-12ZM4 21l11-12'
  };
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={paths[name] ?? paths.clock} />
</svg>

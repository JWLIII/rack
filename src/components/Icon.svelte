<script lang="ts">
  // Simple line icons in the spirit of SF Symbols.
  let { name, size = 22, stroke = 2 }: { name: string; size?: number; stroke?: number } = $props();
  const paths: Record<string, string> = {
    plus: 'M12 5v14M5 12h14',
    back: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    close: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.5l4.5 4.5L19 7',
    search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.5v.5',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-2.1 1.2L14.7 21h-4l-.4-2.4a7 7 0 0 1-2-1.2l-2 .7-2-3.4 1.6-1.2a7 7 0 0 1 0-2.6L4.4 9.6l2-3.4 1.9.7a7 7 0 0 1 2.1-1.2L10.7 3h4l.4 2.4a7 7 0 0 1 2 1.2l2-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 2.6z',
    more: 'M6 12h.01M12 12h.01M18 12h.01',
    minus: 'M5 12h14',
    dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
    chart: 'M5 20V11M12 20V4M19 20v-6',
    grip: 'M5 8h14M5 12h14M5 16h14',
    up: 'M6 15l6-6 6 6',
    down: 'M6 9l6 6 6-6'
  };
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke}
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={paths[name] ?? ''} />
</svg>

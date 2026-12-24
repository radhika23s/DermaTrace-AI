const shapes={
  plus:'M5 12h14M12 5v14',
  journal:'M12 6C8 3 5 4 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3 0-6-1-10 2v15',
  compare:'M9 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M12 2v20',
  reports:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6v6h6M8 12h8M8 16h6',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
  globe:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M2 12h20M12 2C6 8 6 16 12 22 18 16 18 8 12 2Z',
  shield:'M12 2 3.5 5.5V12c0 5 6 9 8.5 10 2.5-1 8.5-5 8.5-10V5.5ZM8 12l3 3 5-6',
  lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  down:'M6 9l6 6 6-6',close:'M6 6l12 12M6 18 18 6',
  camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  images:'M6 3h15v14H6zM3 7v14h14M6 14l5-5 4 4 2-2 4 4M16 7h.2',
  calendar:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  info:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 11v5M12 7.5v.3',
  sun:'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  focus:'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  print:'M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v8H6z',
  sort:'M3 6h13M3 11h9M3 16h6M18 9v11m-3-3 3 3 3-3',
  expand:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'
}
export function icon(name,size=19) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[name]+'"/></svg>'
}

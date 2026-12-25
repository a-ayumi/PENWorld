declare module 'virtual:packs' {
  const packs: (import('./packs').Pack | import('./packs').WidgetPack)[]
  export default packs
}

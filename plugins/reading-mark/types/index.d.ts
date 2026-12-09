export type Marks = { byId: Record<string, string>; byText: Record<string, string> }
export type MenuState = { open: string | null; palette: boolean }

declare module 'claude-code' {
  interface PluginState {
    'reading-mark': {
      marks: Shaped<Marks>
      recent: Shaped<string[]>
      menu: MenuState
    }
  }
}

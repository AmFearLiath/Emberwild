// Ältere Module (Klassen in ./modules mit mount(el), unmount() oder destroy()) als Seiten der neuen Verwaltung.
// openWith: Methode, die eine Angabe aus go('seite', angabe) entgegennimmt.
export async function legacy(loading, name, openWith = null) {
  const Cls = (await loading)[name];
  let inst = null;
  return { default: {
    mount(el, ctx) {
      inst ||= new Cls(ctx.shell);
      el.classList.add('adm-legacy');
      inst.mount(el);
      if (ctx.param && openWith) inst[openWith]?.(ctx.param);
    },
    open(param) { if (openWith) inst?.[openWith]?.(param); },
    unmount() { (inst?.unmount || inst?.destroy)?.call(inst); },
  } };
}

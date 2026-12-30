// Primeiro da fila do teclado: com uma janelinha da extensão aberta, as letras digitadas não viram atalhos do X (L curte, T reposta).
var xidgKey = null;
for (const n of ['keydown', 'keypress', 'keyup']) addEventListener(n, e => { if (xidgKey) xidgKey(e); }, true);

// The card for a building, tree, drain or place.
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function records({ D, S, T, U, st, key }) {
  const row = (k, v) => (v || v === 0 ? `<span>${k}</span><b>${esc(v)}</b>` : '');
  function card(sel) {
    const C = $('card'),
      x = '<button id="x" aria-label="Close">×</button>';
    let h = '';
    if (sel.b) {
      const b = sel.b,
        j = b.j,
        i = b.i,
        built = String(b.cr || b.cy || j.hist?.y || j.parcel?.y || '').replace(/ ?\(.*/, ''),
        fl = b.card && b.id !== 'whit400' ? b.fl : j.hist?.s || b.fl,
        k = key(),
        dr = k && S[k].door[i],
        now = dr ? dr[Math.max(0, Math.min(9, Math.floor((st.min / 3 - 1) / 3)))] : 0;
      h = `<h2>${esc(b.name)}</h2>${b.card && b.photo !== 0 ? `<img src="img/c${b.card}.jpg" alt="${esc(b.name)} in the 1960s"><p class="cap">In the 1960s</p>` : ''}${b.note ? `<p>${esc(b.note)}</p>` : ''}${b.by ? `<p><b>${esc(b.by)}</b></p>` : ''}
    <div class="f">${row('Built', built)}${row('Stories', fl)}${row('Height', j.laser.h ? j.laser.h + ' m' : '')}${row('Address', j.addr.join(', '))}${row('Here now', j.place.join(', '))}${j.tree.length ? row('Nearest tree', j.tree[0]) : ''}${dr ? row('Water at the door', now + ' cm') : ''}</div>`;
      U.uSel.value = i;
    } else {
      U.uSel.value = sel.id ?? -1;
      h = sel.html;
    }
    C.innerHTML = x + h;
    C.hidden = false;
    $('x').onclick = close;
    if (st.sel !== sel) C.scrollTop = 0;
    st.sel = sel;
  }
  const treeCard = (t) => ({
    html: `<h2>${esc(t[8].startsWith('Not') ? 'Garden tree' : t[8])}</h2><div class="f">${row('Height', t[6] || t[5] ? (t[6] || t[5]) + ' m' : '')}${row('Trunk', t[4] ? t[4] + ' inches' : '')}${row('Crown', t[7] ? Math.round(t[7] * 2) + ' m across' : '')}</div>`,
  });
  const pipeCard = (p) => ({
    html: `<h2>Storm drain</h2><div class="f">${row('Size', p.p.d ? p.p.d + ' inches' : '')}${row('Material', { VCP: 'Clay', RCP: 'Reinforced concrete', CP: 'Concrete', BRICK: 'Brick', PVC: 'Plastic', CMP: 'Corrugated metal', CIPP: 'Relined' }[p.p.m] || p.p.m)}${row('Depth', [p.p.i, p.p.o].some((x) => x > 1 && x < 20) ? p.d.toFixed(1) + ' m' : '')}</div>`,
  });
  const monCard = {
    id: 253,
    html: `<h2>Pulaski Monument</h2><img src="img/pulaski.jpg" alt="The Pulaski Monument in an old stereo photograph"><div class="f">${row('Height', '55 feet')}</div><p>It honors Casimir Pulaski, who fell at the 1779 siege.</p>`,
  };
  const ghostCard = () => {
    const g = D.ghost;
    return {
      html: `<h2>${esc(g.name)}, lost</h2>${D.public ? '' : '<img src="img/c133.jpg" alt="20 East Gaston Street in 1962">'}<p>${esc(g.note)}</p>`,
    };
  };

  function close() {
    $('card').hidden = true;
    U.uSel.value = -1;
    st.sel = null;
  }
  const markCard = (t, h) => ({ html: `<h2>${esc(t)}</h2><p>${esc(h)}</p>` });
  return { card, close, treeCard, pipeCard, monCard, ghostCard, markCard };
}

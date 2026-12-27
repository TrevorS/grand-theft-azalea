// What every source says about one thing.
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function records({ D, S, T, U, st, key }) {
  const row = (k, v) => (v || v === 0 ? `<span>${k}</span><b>${esc(v)}</b>` : '');
  const yr = (s) => {
    const m = String(s || '').match(/1[789]\d\d|20\d\d/g);
    return m ? m.map(Number) : [];
  };
  function card(sel) {
    const C = $('card'),
      x = '<button id="x" aria-label="Close">×</button>';
    let h = '';
    if (sel.b) {
      const b = sel.b,
        j = b.j,
        i = b.i,
        dates = [
          [D.public ? 'Histories' : 'Survey card', b.cr && b.cy ? `${b.cr} (typed: ${b.cy})` : b.cr || b.cy],
          ['City historic map', j.hist?.y],
          ['Tax digest', j.parcel?.y],
        ],
        ys = [...yr(b.cr || b.cy), ...(j.hist?.y ? [j.hist.y] : []), ...(j.parcel?.y ? [j.parcel.y] : [])],
        gap = ys.length > 1 ? Math.max(...ys) - Math.min(...ys) : 0;
      const fl = b.card && b.id !== 'whit400' ? `${b.fl}${b.base ? ' over a basement' : ''}` : '',
        k = key(),
        dr = k && S[k].door[i],
        dd = dr ? Math.max(...dr) : 0,
        now = dr ? dr[Math.max(0, Math.min(9, Math.floor((st.min / 3 - 1) / 3)))] : 0,
        wide = i >= D.nw;
      h = `<h2>${esc(b.name)}</h2>${b.card && b.photo !== 0 ? `<img src="img/c${b.card}.jpg" alt="${esc(b.name)} in the 1960s survey">` : ''}${b.card && b.photo !== 0 ? '<p class="cap">Photo from the 1960s survey card. City of Savannah Municipal Archives.</p>' : ''}${b.note ? `<p>${esc(b.note)}</p>` : ''}${b.by ? `<p><b>${esc(b.by)}</b></p>` : ''}
    ${D.public && !dates.some((d) => d[1]) ? '' : `<div class="f"><h3>When was it built?</h3>${dates.map((d) => row(...d)).join('') || '<b>No source gives a date</b>'}${gap > 8 ? `<p class="no">The sources disagree by ${gap} years.</p>` : ''}</div>`}
    <div class="f"><h3>How tall is it?</h3>${row('Laser, 2019', j.laser.h ? j.laser.h + ' m at the highest part' : 'Roof hidden by a tree')}${row('Survey card', fl ? fl + (b.fl === 1 ? ' story' : b.base ? '' : ' stories') : '')}${row('Modelled as', wide ? b.fl + (b.fl === 1 ? ' story' : ' stories') : '')}${row('City map', j.hist?.s ? j.hist.s + ' stories' : '')}${b.id === 'j11e' ? '<p class="no">The laser file calls this roof a tree. The aerial photo and the card both show a house, so it stays.</p>' : ''}</div>
    ${j.addr.length + j.place.length || !D.public ? '<div class="f"><h3>What is it today?</h3>' : '<div class="f">'}${row('Address', j.addr.join(', '))}${row('Tax class', j.parcel?.u)}${row('Places listed', j.place.join(', '))}${row('Parcel', j.parcel?.pin)}${row('Historic status', j.hist ? (j.hist.c === 'Y' ? 'Contributes to the district' : 'Does not contribute') : '')}</div>
    <div class="f"><h3>What is around it?</h3>${j.tree.length ? row('Nearest tree', `${j.tree[0]}, ${j.tree[1]} m from the front`) : ''}${j.inlet ? row('Nearest drain', j.inlet + ' m away') : ''}${!j.tree.length ? '<b style="grid-column:1/-1">Not measured for this one</b>' : ''}${dr ? row('Water at front', `${now} cm now, ${dd} cm at worst`) : ''}${k && b.base && dd ? row('Main door', `About ${Math.round((b.st === 'low' ? 1.25 : b.st === 'none' ? 0 : 2.3) * 100)} cm above the street`) : ''}</div>
    <div class="f"><h3>What did I have to assume?</h3><p style="grid-column:1/-1">${b.card && b.photo !== 0 ? 'Colors, since the photos are black and white. Rear windows follow the front.' : D.public ? 'Most of the look. Its outline, height and roof shape are data. The wall material, color, windows and doors are guesses.' : b.id === 't10e' ? 'Windows and colors. This survey card has no photo.' : b.id === 'whit400' ? 'Doors, windows and colors. The survey card shows an earlier building.' : wide ? 'Most of the look. Its outline, height, roof shape and year are data. The wall material, color, windows and porch are guesses from its age and district.' : 'Doors, windows and colors. No survey card covers this building.'}</p></div>`;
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
    html: `<h2>${esc(t[8])}</h2><div class="f"><h3>What the city says</h3>${t[3] === 5 && t[5] === 0 && t[8].startsWith('Not') ? '<b style="grid-column:1/-1">Nothing. The laser sees a tree here that is not on the city list, probably in a private garden.</b>' : row('Trunk', t[4] + ' inches across') + row('Height', t[5] ? t[5] + ' m' : 'Not given')}</div><div class="f"><h3>What the laser says</h3>${row('Height', t[6] ? t[6] + ' m' : 'Too small to tell')}${row('Crown', t[7] ? Math.round(t[7] * 2) + ' m across' : '')}</div>${t[5] && t[6] && Math.abs(t[5] - t[6]) > 4 ? `<p class="no">They differ by ${Math.abs(t[5] - t[6]).toFixed(1)} m. The model uses the laser.</p>` : ''}<p>Each clump of leaves sits on a real laser return.${t[3] === 0 ? ' Spanish moss is added to large live oaks as decoration.' : ''}</p>`,
  });
  const pipeCard = (p) => ({
    html: `<h2>Storm drain</h2><div class="f"><h3>What the city says</h3>${row('Size', p.p.d ? p.p.d + ' inches' : 'Not listed')}${row('Material', { VCP: 'Clay', RCP: 'Reinforced concrete', CP: 'Concrete', BRICK: 'Brick', PVC: 'Plastic', CMP: 'Corrugated metal', CIPP: 'Relined' }[p.p.m] || p.p.m || 'Not listed')}${row('Depth', [p.p.i, p.p.o].some((x) => x > 1 && x < 20) ? 'About ' + p.d.toFixed(1) + ' m' : 'Not usable, drawn at 1.5 m')}</div>`,
  });
  const monCard = {
    id: 253,
    html: `<h2>Pulaski Monument</h2><img src="img/pulaski.jpg" alt="The Pulaski Monument in an old stereo photograph"><p class="cap">Stereo photograph, 19th century. From The New York Public Library.</p><div class="f"><h3>How tall is it?</h3>${row('Published height', '55 feet (16.8 m)')}${row('Laser, 2019', '13.8 m')}<p class="no">The laser missed the statue, so the model uses the published height.</p></div><p>It honors Casimir Pulaski, who fell at the 1779 siege. The old photograph gives the stages of the base.</p>`,
  };
  const ghostCard = () => {
    const g = D.ghost;
    return {
      html: `<h2>${esc(g.name)}, lost</h2>${D.public ? '' : '<img src="img/c133.jpg" alt="20 East Gaston Street in 1962"><p class="cap">Photo from the 1960s survey card. City of Savannah Municipal Archives.</p>'}<p>${esc(g.note)}</p><div class="f"><h3>How we know</h3>${D.public ? '' : row('Survey card', 'Standing, dated 1852 in pencil')}${row('Laser, 2019', 'No roof')}${row('Aerial, 2025', 'Parking lot')}${D.public ? '' : row('Address list', 'Still there')}</div>`,
    };
  };

  function close() {
    $('card').hidden = true;
    U.uSel.value = -1;
    st.sel = null;
  }
  const markCard = (t, h, src) => ({ html: `<h2>${esc(t)}</h2><p>${esc(h)}</p><p class="cap" style="margin:0">${esc(src)}</p>` });
  return { card, close, treeCard, pipeCard, monCard, ghostCard, markCard };
}

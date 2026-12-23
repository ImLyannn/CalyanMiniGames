"""Regression tests: catalogue, physics, original features, grid, interaction, alerts, language, memory, accessibility, WebGL fallback.

Usage:  python tests/test_regression.py [group ...] [--url URL]
Groups: catalog sizes physics features grid language memory a11y webgl   (default: all, about 3-4 minutes)
"""
import sys, json
from common import *


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    url = DEFAULT_URL
    if '--url' in sys.argv:
        url = sys.argv[sys.argv.index('--url') + 1]
        args = [a for a in args if a != url]
    groups = args or ['catalog', 'sizes', 'physics', 'features', 'grid', 'language', 'memory', 'a11y', 'webgl']
    R = Report()
    with sync_playwright() as p:
        br = launch(p)
        pg, errs = open_app(br, url)
        ev = pg.evaluate

        if 'catalog' in groups:
            bodies = ev(f'{SIM}.physics.bodies.map(b=>({{id:b.id,parent:b.parentId,label:b.config.classLabel||b.type}}))')
            ids = [b['id'] for b in bodies]
            R.check('catalogue: unique ids', len(ids) == len(set(ids)), f'{len(ids)} bodies')
            R.check('catalogue: Sun and 8 planets', all(x in ids for x in ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']))
            R.check('catalogue: Pluto, Ceres, Haumea, Makemake, Eris', all(x in ids for x in ['pluto', 'ceres', 'haumea', 'makemake', 'eris']))
            lab = {b['id']: b['label'] for b in bodies}
            R.check('catalogue: Pluto is a dwarf planet, Neptune a planet', lab['pluto'] == 'Dwarf planet' and lab['neptune'] == 'Planet')
            par = {b['id']: b['parent'] for b in bodies}
            moons = {'moon': 'earth', 'phobos': 'mars', 'deimos': 'mars', 'io': 'jupiter', 'europa': 'jupiter', 'ganymede': 'jupiter', 'callisto': 'jupiter',
                     'titan': 'saturn', 'enceladus': 'saturn', 'rhea': 'saturn', 'iapetus': 'saturn', 'dione': 'saturn', 'tethys': 'saturn', 'mimas': 'saturn',
                     'titania': 'uranus', 'oberon': 'uranus', 'umbriel': 'uranus', 'ariel': 'uranus', 'miranda': 'uranus', 'triton': 'neptune', 'charon': 'pluto'}
            ok = sum(par.get(k) == v for k, v in moons.items())
            R.check('catalogue: 21 moons orbit the correct parent', ok == len(moons), f'{ok}/{len(moons)}')
            R.check('catalogue: Venus and Mercury have no moons', not any(par[i] in ('venus', 'mercury') for i in ids))
            act = ev(f'{SIM}.physics.activeBodies.map(b=>b.id)')
            R.check('start-up: Sun, Earth, Moon and all planets are active without any action', len(act) == 15, ','.join(act))

        if 'sizes' in groups:
            tr = lambda i: ev(f'{SIM}.sizes.trueRadius("{i}")')
            real = {i: ev(f'{SIM}.physics.getBody("{i}").radius') for i in ['sun', 'jupiter', 'saturn', 'earth', 'moon']}
            r_sun_j, r_j_e = tr('sun') / tr('jupiter'), tr('jupiter') / tr('earth')
            R.check('sizes: drawn Sun/Jupiter ratio equals the real ratio', abs(r_sun_j / (real['sun'] / real['jupiter']) - 1) < 0.01, f'{r_sun_j:.2f} (real {real["sun"] / real["jupiter"]:.2f})')
            R.check('sizes: drawn Jupiter/Earth ratio equals the real ratio', abs(r_j_e / (real['jupiter'] / real['earth']) - 1) < 0.01, f'{r_j_e:.2f} (real {real["jupiter"] / real["earth"]:.2f})')
            order = ['sun', 'jupiter', 'saturn', 'earth', 'moon']
            R.check('sizes: Sun > Jupiter > Saturn > Earth > Moon', all(tr(a) > tr(b) for a, b in zip(order, order[1:])))
            R.check('sizes: Sun is drawn larger than Jupiter and Saturn at the default camera', ev(f'{SIM}.physics.getBody("sun").visualRadius') > 3 * ev(f'{SIM}.physics.getBody("jupiter").visualRadius'))
            ring = ev(f'(()=>{{const s={SIM},b=s.physics.getBody("saturn"),g=s.rings.ring.geometry.attributes.position.array;let m=0;for(let i=0;i<g.length;i+=3)m=Math.max(m,Math.hypot(g[i],g[i+2]));return m*b.group.scale.x/b.visualRadius}})()')
            R.check('sizes: Saturn rings keep their size relative to the planet (outer edge about 2.4 radii)', 2.3 < ring < 2.5, f'{ring:.2f}')
            ev('(()=>{const e=document.getElementById("s-mode");e.value="legacy";e.dispatchEvent(new Event("change"))})()'); pg.wait_for_timeout(300)
            leg = ev(f'{SIM}.physics.getBody("jupiter").visualRadius') > ev(f'{SIM}.physics.getBody("sun").visualRadius')
            ev('(()=>{const e=document.getElementById("s-mode");e.value="proportional";e.dispatchEvent(new Event("change"))})()'); pg.wait_for_timeout(300)
            R.check('sizes: the previous look can be restored and switched back', leg and tr('sun') > tr('jupiter'))

        if 'physics' in groups:
            for mode in ('educational', 'physics'):
                ev(f'{SIM}.setPhysicsMode("{mode}")'); ev(f'{SIM}.applyPreset("solar-system")'); pg.wait_for_timeout(300)
                for _ in range(15): ev(f'{SIM}.stepSimulation(200)')
                r = ev(f'(()=>{{const ph={SIM}.physics;return {{fin:ph.activeBodies.every(b=>Number.isFinite(b.position.x+b.position.y+b.position.z+b.velocity.x+b.velocity.y+b.velocity.z)),ok:ph.healthy,n:ph.activeBodies.length}}}})()')
                R.check(f'physics [{mode}]: no NaN/Infinity and healthy after 3000 steps', r['fin'] and r['ok'], f'{r["n"]} bodies')
            ev(f'{SIM}.setPhysicsMode("educational")')

        if 'features' in groups:
            bad = []
            for n in ['Normal Earth System', 'Frozen Earth', 'Hot Earth', 'Two Moons', 'Heavy Sun', 'Weak Gravity', 'Fast Rotation', 'Chaotic System']:
                res = ev(f'(()=>{{const b=document.querySelector(\'[aria-label="Apply preset {n}"]\');if(!b)return "missing";b.click();return "ok"}})()')
                pg.wait_for_timeout(200); ev(f'{SIM}.stepSimulation(100)')
                if res != 'ok' or not ev(f'{SIM}.physics.activeBodies.every(b=>Number.isFinite(b.position.x))'): bad.append(n)
            R.check('the 8 original presets apply and run', not bad, bad)
            ev(f'{SIM}.resetSimulation()'); ev(f'{SIM}.stepSimulation(50)')
            R.check('reset and step work', ev(f'{SIM}.physics.clock.simulationTime>0'))
            ev('document.getElementById("btn-graphs").click()'); pg.wait_for_timeout(300)
            R.check('graphs panel opens with its tabs', ev('document.querySelectorAll("[role=tab]").length') >= 5)
            downloads = []
            pg.on('download', lambda d: downloads.append(d.suggested_filename))
            ev('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="CSV")?.click()')
            ev('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="JSON")?.click()'); pg.wait_for_timeout(500)
            R.check('graph data export (CSV and JSON)', len(downloads) >= 2, downloads)
            pg.keyboard.press('Escape')
            ev('document.getElementById("btn-debug").click()'); pg.wait_for_timeout(300)
            R.check('debug panel shows', ev('!document.getElementById("debug").hidden')); ev('document.getElementById("btn-debug").click()')
            # exact undo (compared in the same tick, because the simulation keeps running)
            ev(f'{SIM}.interact.hist.push({{type:"move",id:"earth",pos:{SIM}.physics.getBody("earth").position.toArray(),vel:{SIM}.physics.getBody("earth").velocity.toArray()}})'); pg.wait_for_timeout(300)
            d = ev(f'(()=>{{const b={SIM}.physics.getBody("earth"),h={SIM}.interact.hist.at(-1);b.position.x+=1e6;document.getElementById("d-undo").click();return Math.max(...b.position.toArray().map((v,i)=>Math.abs(v-h.pos[i])))}})()')
            R.check('undo restores a moved body exactly', d < 1e-3, d)
            # alerts replace the pop-ups
            R.check('pop-up toasts are hidden', ev('getComputedStyle(document.getElementById("toasts")).display') == 'none')
            ev(f'{SIM}.applyPreset("two-moons")'); pg.wait_for_timeout(300)
            R.check('alerts log records events', ev(f'{SIM}.alertLog.length') >= 1 and ev('document.querySelectorAll("#alert-log li").length') >= 1)

        if 'grid' in groups:
            ev(f'{SIM}.resetSimulation()'); pg.wait_for_timeout(300)
            ev('(()=>{const e=document.getElementById("g-ruler");e.checked=true;e.dispatchEvent(new Event("change"));for(const [i,v] of [["g-a","sun"],["g-b","pluto"]]){const el=document.getElementById(i);el.value=v;el.dispatchEvent(new Event("change"))}})()'); pg.wait_for_timeout(400)
            txt = ev('document.getElementById("g-ruler-out").textContent')
            R.check('ruler: Sun to Pluto is about 29.7 AU', ' 29.' in txt, txt[:60])
            ev(f'{SIM}.cameraManager.transition=null;{SIM}.cameraManager.camera.position.set(0,6000,9000);{SIM}.cameraManager.controls.target.set(0,0,0);{SIM}.cameraManager.controls.update()'); pg.wait_for_timeout(500)
            span = ev(f'{SIM}.measure.st.step*{SIM}.measure.st.N')
            R.check('grid rings extend past Neptune and Pluto at wide zoom', span >= 50, f'{span} AU')

        if 'language' in groups:
            a = ev('document.getElementById("btn-graphs").textContent')
            pg.select_option('#lang-select', 'id'); pg.wait_for_timeout(400)
            b = ev('document.getElementById("btn-graphs").textContent'); t0 = ev(f'{SIM}.physics.clock.simulationTime')
            ev(f'{SIM}.stepSimulation(10)'); pg.select_option('#lang-select', 'en'); pg.wait_for_timeout(400)
            R.check('language switch keeps the simulation and restores English',
                    a == 'Graphs' and b == 'Grafik' and ev('document.getElementById("btn-graphs").textContent') == 'Graphs' and ev(f'{SIM}.physics.clock.simulationTime') >= t0)
            key = ev('window.cosmic.i18n.t("controls.gravity")')
            R.check('key based translator with fallback', key == 'Gravity strength' and ev('window.cosmic.i18n.t("no.such.key")') == 'no.such.key')

        if 'memory' in groups:
            ev(f'{SIM}.resetSimulation()'); pg.wait_for_timeout(300)
            snap = lambda: ev(f'(()=>{{const s={SIM};return {{scene:s.sceneManager.scene.children.length,orb:s.orbitRenderer.orbits.length,tr:s.trailRenderer.trails.length,lab:s.labels.items.length,bodies:s.physics.bodies.length}}}})()')
            base = snap()
            for i in range(20):
                ev(f'(()=>{{const I={SIM}.interact,b=I.create({{name:"T"+{i},kind:"Asteroid",type:"planet",mass:1e15,radius:5,parentId:"sun",color:11579568,pos:[2.2e8+{i}*1e5,0,0],vel:[0,0,-20],noHistory:true}});I.remove(b)}})()')
            R.check('20 create/delete cycles leave nothing behind', snap() == base, f'{base} -> {snap()}')

        if 'a11y' in groups:
            miss = ev('''(()=>{const bad=[];for(const el of document.querySelectorAll("#sidebar-body input, #sidebar-body select, #sidebar-body button")){if(el.hidden||el.type==="hidden")continue;const has=el.getAttribute("aria-label")||el.getAttribute("aria-labelledby")||(el.labels&&el.labels.length)||el.closest("label")||el.textContent.trim();if(!has)bad.push(el.id||el.className)}return bad})()''')
            R.check('accessibility: every sidebar control has a name', not miss, miss[:5])
            R.check('accessibility: live regions for status and logs', ev('document.querySelectorAll("[aria-live]").length') >= 2)

        R.check('no JavaScript errors', not errs, errs[:3])
        br.close()
        if 'webgl' in groups:
            br2 = p.chromium.launch(args=['--disable-gpu', '--disable-3d-apis', '--disable-webgl', '--disable-software-rasterizer'])
            pg2 = br2.new_page(); pg2.goto(url); pg2.wait_for_timeout(2500)
            msg = pg2.evaluate('(()=>{const f=document.getElementById("fatal");return f&&!f.hidden?f.textContent.trim().slice(0,100):null})()')
            R.check('WebGL unavailable shows a clear message', msg is not None, msg); br2.close()
    R.finish()


if __name__ == '__main__':
    main()
